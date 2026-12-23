import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  CheckCheck,
  ChevronDown,
  ChevronRight,
  EyeOff,
  FolderMinus,
  Save,
  ShieldAlert,
  Undo2,
  Upload,
} from "lucide-react";
import { commands, unwrap, type FileChange, type Workspace, type WorkspaceStatus } from "@/core/ipc";
import { toastError } from "@/core/errors";
import { cn } from "@/core/cn";
import { formatNumber, formatRelative } from "@/core/i18n/format";
import { combo } from "@/core/platform";
import { toast } from "@/core/store/toasts";
import { Badge, Button, Checkbox, Kbd, VirtualRows, useConfirmClick } from "@/ui";
import type { WorkspaceActions } from "./actions";
import { refreshLocal, useStatus } from "./api";
import { ParkButton, ParkedList, UndoLastButton, WorkDiffView } from "./WorkTools";
import { formatBytes, isSensitive, KIND_MARK, suggestMessage } from "./model";
import { GitTerm } from "./parts";
import { EVERYTHING, isPicked, NOTHING, pick, pickedCount, toCommit, type Picks } from "./picks";

async function stopSharing(ws: Workspace, path: string, dir: boolean, untracked: (path: string) => string) {
  try {
    const r = await unwrap(commands.wsSetShared(ws.id, path, dir, false));
    if (r.untracked) toast({ kind: "info", title: untracked(path) });
    refreshLocal(ws.id);
  } catch (e) {
    toastError(e);
  }
}

export function ChangesTab({
  ws,
  status,
  act,
  canUpload,
}: {
  ws: Workspace;
  status: WorkspaceStatus;
  act: WorkspaceActions;
  canUpload: boolean;
}) {
  const { t } = useTranslation(["home", "common"]);
  const stamp = useStatus(ws.id).dataUpdatedAt;
  const [picks, setPicks] = useState<Picks>(EVERYTHING);
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const [message, setMessage] = useState("");
  const [touched, setTouched] = useState(false);
  const { changes, total } = status;
  const count = useMemo(() => pickedCount(picks, changes, total), [picks, changes, total]);
  const suggested = useMemo(
    () =>
      suggestMessage(picks === EVERYTHING ? changes : changes.filter((c) => isPicked(picks, c.path)), count),
    [changes, picks, count],
  );
  const secrets = useMemo(
    () => new Set(changes.filter((c) => c.kind !== "deleted" && isSensitive(c.path)).map((c) => c.path)),
    [changes],
  );
  const risky = [...secrets].some((p) => isPicked(picks, p));

  useEffect(() => {
    if (!touched) setMessage(suggested);
  }, [suggested, touched]);

  const onToggle = useCallback((path: string, on: boolean) => setPicks((p) => pick(p, path, on)), []);
  const onOpen = useCallback(
    (path: string) =>
      setOpened((s) => {
        const n = new Set(s);
        if (!n.delete(path)) n.add(path);
        return n;
      }),
    [],
  );

  const commit = async (upload: boolean) => {
    if (!message.trim() || !count) return;
    if (await act.save(message, toCommit(picks, changes, total), upload)) {
      setTouched(false);
      setPicks(EVERYTHING);
      setOpened(new Set());
    }
  };

  if (!total)
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 overflow-y-auto p-10 text-center">
        <CheckCheck size={28} className="text-ok" />
        <div className="text-[15px] font-medium">{t("changes.empty")}</div>
        <p className="max-w-[420px] text-[13px] text-dim">{t("changes.emptyHint")}</p>
        {status.last_commit && (
          <>
            <p className="mt-2 text-[12px] text-faint">
              {t("changes.lastSaved", {
                summary: status.last_commit.summary,
                when: formatRelative(status.last_commit.time),
              })}
            </p>
            <UndoLastButton
              ws={ws}
              onUndone={(m) => {
                setMessage(m);
                setTouched(true);
              }}
            />
          </>
        )}
        <div className="mt-4 w-full max-w-[640px] text-left">
          <ParkedList ws={ws} />
        </div>
      </div>
    );

  return (
    <>
      <div className="flex items-center gap-3 border-b border-line px-5 py-2">
        <Checkbox
          checked={count === total}
          indeterminate={count > 0 && count < total}
          onChange={(on) => setPicks(on ? EVERYTHING : NOTHING)}
          label={
            <span className="num text-[12.5px]">
              {t("changes.selected", { count, picked: formatNumber(count), total: formatNumber(total) })}
            </span>
          }
        />
        <span className="flex-1" />
        <ParkButton ws={ws} message={message} />
      </div>
      <ParkedList ws={ws} />
      {status.bulky.map((b) => (
        <div
          key={b.path}
          className="flex items-center gap-3 border-b border-line bg-[color-mix(in_srgb,var(--warn)_9%,transparent)] px-5 py-2 text-[12.5px]"
        >
          <FolderMinus size={15} className="shrink-0 text-warn" />
          <span className="min-w-0 flex-1">
            {t("changes.bulky", { count: b.files, files: formatNumber(b.files), folder: b.path })}
          </span>
          <Button
            size="sm"
            onClick={() => void stopSharing(ws, b.path, true, (path) => t("files.untracked", { path }))}
          >
            {t("changes.bulkyAction")}
          </Button>
        </div>
      ))}
      {risky && (
        <div className="flex items-start gap-2.5 border-b border-line bg-[color-mix(in_srgb,var(--danger)_9%,transparent)] px-5 py-2 text-[12.5px] text-danger">
          <ShieldAlert size={15} className="mt-0.5 shrink-0" />
          {t("changes.secretsWarn")}
        </div>
      )}
      <VirtualRows
        count={changes.length}
        rowHeight={33}
        rowKey={(i) => changes[i].path}
        footer={
          total > changes.length && (
            <p className="px-5 py-3 text-[12.5px] text-dim">
              {t("changes.more", {
                listed: formatNumber(changes.length),
                total: formatNumber(total),
              })}
            </p>
          )
        }
      >
        {(i) => {
          const c = changes[i];
          const open = opened.has(c.path);
          return (
            <ChangeRow
              ws={ws}
              c={c}
              on={isPicked(picks, c.path)}
              open={open}
              secret={secrets.has(c.path)}
              onToggle={onToggle}
              onOpen={onOpen}
              stamp={open ? stamp : 0}
            />
          );
        }}
      </VirtualRows>
      <div className="border-t border-line bg-surface px-5 py-3">
        <textarea
          value={message}
          aria-label={t("changes.message")}
          onChange={(e) => {
            setMessage(e.target.value);
            setTouched(true);
          }}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault();
              void commit(false);
            }
          }}
          rows={2}
          placeholder={t("changes.messagePlaceholder")}
          className="block w-full resize-y rounded-[var(--radius)] border border-line-strong bg-bg px-3 py-2 text-[13px] outline-none focus:border-accent"
        />
        <div className="mt-2.5 flex items-center justify-end gap-2">
          <span className="mr-auto flex items-center gap-1.5 text-[12px] text-faint">
            <Kbd>{combo("Enter")}</Kbd>
            {t("changes.shortcut")}
          </span>
          <Button
            icon={Save}
            loading={act.busy === "save"}
            disabled={!message.trim() || !count}
            onClick={() => void commit(false)}
          >
            {t("actions.save")}
            <GitTerm term="commit" />
          </Button>
          {canUpload && (
            <Button
              variant="primary"
              icon={Upload}
              loading={act.busy === "save"}
              disabled={!message.trim() || !count}
              onClick={() => void commit(true)}
            >
              {t("actions.saveUpload")}
              <GitTerm term="push" />
            </Button>
          )}
        </div>
      </div>
    </>
  );
}

const ChangeRow = memo(function ChangeRow({
  ws,
  c,
  on,
  open,
  secret,
  onToggle,
  onOpen,
  stamp,
}: {
  ws: Workspace;
  c: FileChange;
  on: boolean;
  open: boolean;
  secret: boolean;
  onToggle: (path: string, on: boolean) => void;
  onOpen: (path: string) => void;
  stamp: number;
}) {
  const { t } = useTranslation("home");
  const mark = KIND_MARK[c.kind];
  const slash = c.path.lastIndexOf("/");
  const undo = useConfirmClick(async () => {
    try {
      await unwrap(commands.wsDiscard(ws.id, [c.path]));
      toast({ kind: "success", title: t("changes.discarded") });
      refreshLocal(ws.id);
    } catch (e) {
      toastError(e);
    }
  });

  return (
    <>
      <div
        className={cn(
          "group flex h-[33px] items-center gap-2.5 border-b border-line px-5 hover:bg-surface",
          open && "bg-surface",
        )}
      >
        <Checkbox checked={on} onChange={(v) => onToggle(c.path, v)} />
        <span
          className="w-3 text-center font-mono text-[13px] font-semibold"
          style={{ color: `var(--${mark.tone})` }}
          title={t(`changes.kinds.${c.kind}`)}
        >
          {mark.sign}
        </span>
        <button
          className={cn(
            "flex min-w-0 flex-1 cursor-default items-center gap-1.5 text-left text-[13px]",
            !on && "opacity-50",
          )}
          aria-expanded={open}
          title={c.path}
          onClick={() => onOpen(c.path)}
        >
          {open ? (
            <ChevronDown size={13} className="shrink-0 text-faint" />
          ) : (
            <ChevronRight size={13} className="shrink-0 text-faint" />
          )}
          <span className="truncate">
            {slash > 0 && <span className="text-faint">{c.path.slice(0, slash + 1)}</span>}
            <span>{c.path.slice(slash + 1)}</span>
            {c.old_path && <span className="text-faint"> ← {c.old_path}</span>}
          </span>
        </button>
        {secret && (
          <>
            <Badge tone="danger">{t("changes.sensitive")}</Badge>
            <Button
              size="sm"
              variant="ghost"
              icon={EyeOff}
              className="!h-6 px-1.5"
              onClick={() => void stopSharing(ws, c.path, false, (path) => t("files.untracked", { path }))}
            >
              {t("changes.dontShare")}
            </Button>
          </>
        )}
        <button
          onClick={undo.onClick}
          title={t("changes.discard")}
          className={cn(
            "flex h-6 cursor-default items-center gap-1 px-1 text-faint opacity-0 group-hover:opacity-100 hover:text-danger focus-visible:opacity-100",
            undo.armed && "text-danger opacity-100",
          )}
        >
          <Undo2 size={14} />
          {undo.armed && <span className="text-[12px]">?</span>}
        </button>
        <span className="num w-[64px] shrink-0 text-right text-[12px] text-faint">
          {c.kind === "deleted" ? "" : formatBytes(c.size)}
        </span>
        <span className="w-[58px] shrink-0 text-right text-[12px] text-faint">
          {t(`changes.kinds.${c.kind}`)}
        </span>
      </div>
      {open && <WorkDiffView ws={ws} path={c.path} stamp={`${c.kind}:${c.size}:${stamp}`} />}
    </>
  );
});
