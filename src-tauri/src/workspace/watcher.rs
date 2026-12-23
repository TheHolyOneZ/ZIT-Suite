use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use specta::Type;
use tauri::{AppHandle, Manager};
use tauri_specta::Event;

use super::git::{self, CommitInfo, FileChange};
use super::store::{render_template, AutoMode, Workspace};
use crate::error::AppError;
use crate::state::AppState;

#[derive(Debug, Clone, Serialize, Deserialize, Type, Event)]
pub struct WorkspaceChanged {
    pub id: String,
    pub changes: u32,
    pub head_moved: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type, Event)]
pub struct WorkspaceAutoCommit {
    pub id: String,
    pub commit: Option<CommitInfo>,
    pub pushed: bool,
    pub error: Option<AppError>,
}

#[derive(Default)]
struct Known {
    version: u64,
    changes: Option<Arc<Vec<FileChange>>>,
}

pub struct Watchers {
    tasks: Mutex<HashMap<String, tauri::async_runtime::JoinHandle<()>>>,
    known: Mutex<HashMap<String, Known>>,
    scans: Arc<tokio::sync::Semaphore>,
}

const SCANS_AT_ONCE: usize = 2;

impl Default for Watchers {
    fn default() -> Self {
        Self { tasks: Mutex::default(), known: Mutex::default(), scans: Arc::new(tokio::sync::Semaphore::new(SCANS_AT_ONCE)) }
    }
}

impl Watchers {
    pub fn restart(&self, app: &AppHandle, ws: &Workspace) {
        self.stop(&ws.id);
        if !ws.watch {
            return;
        }
        let task = tauri::async_runtime::spawn(run(app.clone(), ws.clone()));
        self.tasks.lock().unwrap().insert(ws.id.clone(), task);
    }

    pub fn stop(&self, id: &str) {
        if let Some(t) = self.tasks.lock().unwrap().remove(id) {
            t.abort();
        }
        self.forget(id);
    }

    pub async fn scan_slot(&self) -> Option<tokio::sync::OwnedSemaphorePermit> {
        self.scans.clone().acquire_owned().await.ok()
    }

    pub fn known(&self, id: &str) -> (u64, Option<Arc<Vec<FileChange>>>) {
        self.known.lock().unwrap().get(id).map(|k| (k.version, k.changes.clone())).unwrap_or_default()
    }

    pub fn remember(&self, id: &str, version: u64, changes: Arc<Vec<FileChange>>) {
        let mut all = self.known.lock().unwrap();
        let k = all.entry(id.to_string()).or_default();
        if k.version == version {
            k.changes = Some(changes);
        }
    }

    pub fn forget(&self, id: &str) {
        let mut all = self.known.lock().unwrap();
        let k = all.entry(id.to_string()).or_default();
        k.version += 1;
        k.changes = None;
    }

    pub fn is_running(&self, id: &str) -> bool {
        self.tasks.lock().unwrap().contains_key(id)
    }
}

pub fn due(mode: AutoMode, minutes: u32, changes: usize, since_commit: Duration, since_change: Duration) -> bool {
    let wait = Duration::from_secs(u64::from(minutes) * 60);
    changes > 0
        && match mode {
            AutoMode::Manual => false,
            AutoMode::Interval => since_commit >= wait,
            AutoMode::Idle => since_change >= wait,
        }
}

const REST_FACTOR: u32 = 20;
const LONGEST_REST: Duration = Duration::from_secs(60);

pub fn rest_after(tick: Duration, scan: Duration) -> Duration {
    tick.max((scan * REST_FACTOR).min(LONGEST_REST))
}

async fn run(app: AppHandle, ws: Workspace) {
    let state = app.state::<AppState>();
    let mut last: Option<git::Fingerprint> = None;
    let mut count = 0;
    let mut last_change = Instant::now();
    let mut last_commit = Instant::now();
    let tick = Duration::from_secs(u64::from(ws.interval_secs.clamp(1, 300)));
    let mut rest = tick;
    loop {
        tokio::time::sleep(rest).await;
        let slot = state.watchers.scan_slot().await;
        let (version, _) = state.watchers.known(&ws.id);
        let path = ws.path.clone();
        let started = Instant::now();
        let scan = tauri::async_runtime::spawn_blocking(move || {
            let _slot = slot;
            git::open(&path).and_then(|r| git::snapshot_if_changed(&r, last))
        })
        .await;
        rest = rest_after(tick, started.elapsed());
        let Ok(Ok(scan)) = scan else { continue };
        if let Some(s) = scan {
            let head_moved = last.is_some_and(|l| l.head != s.fingerprint.head);
            if last.is_some() {
                last_change = Instant::now();
            }
            last = Some(s.fingerprint);
            count = s.changes.len();
            state.watchers.remember(&ws.id, version, Arc::new(s.changes));
            let _ = WorkspaceChanged { id: ws.id.clone(), changes: count as u32, head_moved }.emit(&app);
        }
        if due(ws.auto, ws.auto_minutes, count, last_commit.elapsed(), last_change.elapsed()) {
            last_commit = Instant::now();
            let event = auto_commit(&app, &ws).await;
            state.watchers.forget(&ws.id);
            let _ = event.emit(&app);
        }
    }
}

async fn auto_commit(app: &AppHandle, ws: &Workspace) -> WorkspaceAutoCommit {
    let state = app.state::<AppState>();
    let (name, email) = state.git_identity();
    let token = state.active_client().ok().map(|c| c.token().to_string());
    let ws2 = ws.clone();
    let result = tauri::async_runtime::spawn_blocking(move || -> Result<(CommitInfo, bool, Option<AppError>), AppError> {
        let repo = git::open(&ws2.path)?;
        let changes = git::changes(&repo)?;
        let message = render_template(&ws2.message_template, &git::suggest_message(&changes), changes.len());
        let sig = git::signature(&repo, &name, &email)?;
        let commit = git::commit(&repo, git::Which::All, &message, &sig)?;
        if ws2.auto_push && ws2.push_repo.is_some() {
            return Ok(match git::push(&repo, "origin", token.as_deref()) {
                Ok(()) => (commit, true, None),
                Err(e) => (commit, false, Some(e)),
            });
        }
        Ok((commit, false, None))
    })
    .await;
    match result {
        Ok(Ok((commit, pushed, error))) => WorkspaceAutoCommit { id: ws.id.clone(), commit: Some(commit), pushed, error },
        Ok(Err(e)) => WorkspaceAutoCommit { id: ws.id.clone(), commit: None, pushed: false, error: Some(e) },
        Err(e) => WorkspaceAutoCommit { id: ws.id.clone(), commit: None, pushed: false, error: Some(AppError::new("internal.unknown").detail(e.to_string())) },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slow_scans_get_longer_rests() {
        let s = Duration::from_secs;
        let ms = Duration::from_millis;
        assert_eq!(rest_after(s(2), ms(10)), s(2), "small projects keep their interval");
        assert_eq!(rest_after(s(2), ms(500)), s(10));
        assert_eq!(rest_after(s(2), s(9)), s(60), "never rests longer than a minute");
        assert_eq!(rest_after(s(300), s(9)), s(300), "a longer chosen interval wins");
    }

    #[test]
    fn stale_scans_are_not_remembered() {
        let w = Watchers::default();
        let list = |n: usize| Arc::new((0..n).map(|i| FileChange { path: i.to_string(), kind: git::ChangeKind::New, old_path: None, size: 0 }).collect::<Vec<_>>());
        let (v, none) = w.known("a");
        assert!(none.is_none());
        w.remember("a", v, list(2));
        assert_eq!(w.known("a").1.unwrap().len(), 2);
        w.forget("a");
        w.remember("a", v, list(5));
        assert!(w.known("a").1.is_none(), "a scan that started before a save must not come back");
        let (v, _) = w.known("a");
        w.remember("a", v, list(1));
        assert_eq!(w.known("a").1.unwrap().len(), 1);
    }

    #[test]
    fn auto_commit_timing() {
        let m = |s: u64| Duration::from_secs(s * 60);
        assert!(!due(AutoMode::Manual, 1, 5, m(99), m(99)));
        assert!(!due(AutoMode::Interval, 10, 0, m(99), m(99)), "nothing to commit");
        assert!(due(AutoMode::Interval, 10, 3, m(10), m(0)));
        assert!(!due(AutoMode::Interval, 10, 3, m(9), m(99)));
        assert!(due(AutoMode::Idle, 5, 1, m(0), m(5)), "quiet for 5 min");
        assert!(!due(AutoMode::Idle, 5, 1, m(99), m(4)), "still editing");
    }
}
