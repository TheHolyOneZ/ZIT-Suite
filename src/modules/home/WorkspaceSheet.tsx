import { useState } from "react";
import { useTranslation } from "react-i18next";
import { openUrl, revealItemInDir } from "@tauri-apps/plugin-opener";
import {
  CloudOff,
  Code2,
  Download,
  ExternalLink,
  FileDiff,
  FolderOpen,
  GitCompareArrows,
  History,
  Info,
  ListTree,
  PlayCircle,
  RefreshCw,
  Rocket,
  Settings2,
  SquareTerminal,
  Upload,
} from "lucide-react";
import type { SheetParams } from "@/core/sheets/store";
import { cn } from "@/core/cn";
import { formatNumber, formatRelative } from "@/core/i18n/format";
import { commands, unwrap } from "@/core/ipc";
import { toastError } from "@/core/errors";
import { useRepo } from "@/core/data/repos";
import { Button, EmptyState, IconButton, Plotter, TabBar, useNow } from "@/ui";
import { useWorkspaceActions } from "./actions";
import { useStatus, useSync, useWorkspaces } from "./api";
import { BranchMenu } from "./BranchMenu";
import { AboutTab } from "./AboutTab";
import { ActionsTab } from "./ActionsTab";
import { ChangesTab } from "./ChangesTab";
import { CompareTab } from "./CompareTab";
import { FilesTab } from "./FilesTab";
import { HistoryTab } from "./HistoryTab";
import { ReleasesTab } from "./ReleasesTab";
import { headline, shortPath } from "./model";
import { AheadBehind, AutomationLine, GitTerm, HeadlineText } from "./parts";
import { SettingsTab } from "./SettingsTab";
import { RepoGone } from "./RepoGone";
import { SyncTrack } from "./SyncTrack";
import { VisibilityButton, VisibilityLabel } from "./VisibilityButton";

type Tab = "changes" | "files" | "history" | "compare" | "settings" | "about" | "releases" | "actions";
const GH_TABS: Tab[] = ["about", "releases", "actions"];

export function WorkspaceSheet({ params }: { params: SheetParams }) {
  const { t } = useTranslation(["home", "common", "errors"]);
  useNow();
  const id = String(params.id);
  const ws = useWorkspaces().data?.find((w) => w.id === id);
  const status = useStatus(id);
  const sync = useSync(id, !!(ws?.push_repo || ws?.reference_repo));
  const [tab, setTab] = useState<Tab>((params.tab as Tab) ?? "changes");
  const repo = useRepo(ws?.push_repo ?? null);
  const act = useWorkspaceActions(ws ?? ({ id, name: "", path: "" } as never));

  if (!ws) return <EmptyState title={t("errors:workspace.unknown")} />;
  if (status.isLoading) return <Plotter />;
  const s = status.data;
  const push = sync.data?.push;
  const ref = sync.data?.reference;
  const h = headline(s, sync.data, !!ws.push_repo);

  return (
    <div className="flex h-full flex-col">
      <header className="border-b border-line px-5 pt-4 pb-4">
        <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
          <div className="min-w-[220px] flex-1">
            <div className="flex items-center gap-2.5">
              <h2 className="truncate text-[21px] leading-tight font-semibold tracking-[-0.015em]">
                {ws.name}
              </h2>
              {s?.ok && <BranchMenu ws={ws} current={s.branch} />}
            </div>
            <button
              onClick={() => void revealItemInDir(ws.path)}
              className="mt-0.5 block max-w-full cursor-default truncate text-left text-[12.5px] text-faint hover:text-text"
              title={ws.path}
            >
              {shortPath(ws.path)}
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <IconButton
              icon={FolderOpen}
              label={t("actions.openFolder")}
              onClick={() => void revealItemInDir(ws.path)}
            />
            <IconButton
              icon={Code2}
              label={t("actions.openEditor")}
              onClick={() =>
                void unwrap(commands.wsOpenEditor(ws.id)).catch((e) =>
                  (e as { appError?: { code?: string } }).appError?.code === "workspace.no_editor"
                    ? void revealItemInDir(ws.path)
                    : toastError(e),
                )
              }
            />
            <IconButton
              icon={SquareTerminal}
              label={t("actions.openTerminal")}
              onClick={() => void unwrap(commands.wsOpenTerminal(ws.id)).catch(toastError)}
            />
            {ws.push_repo && (
              <IconButton
                icon={ExternalLink}
                label={t("actions.openGitHub")}
                onClick={() => void openUrl(`https://github.com/${ws.push_repo}`)}
              />
            )}
            {repo && <VisibilityButton repo={repo} />}
            {(ws.push_repo || ws.reference_repo) && (
              <Button
                size="sm"
                icon={RefreshCw}
                loading={sync.isFetching}
                onClick={() => void sync.refetch()}
              >
                {t("actions.check")}
                <GitTerm term="fetch" />
              </Button>
            )}
          </div>
        </div>
        <div className="mt-3 empty:hidden">
          <RepoGone ws={ws} push={push} reference={ref} />
        </div>
        <div className="mt-4">
          <SyncTrack
            ws={ws}
            status={s}
            sync={sync.data}
            moving={act.busy === "check" ? null : act.busy}
            folder={
              !s?.ok ? (
                <HeadlineText h={h} />
              ) : s.total ? (
                <span className="text-warn">
                  {t("strip.unsaved", { count: s.total, n: formatNumber(s.total) })}
                </span>
              ) : (
                <span className="text-ok">{t("strip.allSaved")}</span>
              )
            }
            saved={
              s?.last_commit ? (
                <span className="block truncate" title={s.last_commit.summary}>
                  {t("strip.savedAgo", { when: formatRelative(s.last_commit.time) })}
                </span>
              ) : (
                <span className="text-faint">{t("track.none")}</span>
              )
            }
            github={
              !ws.push_repo ? (
                <button
                  className="cursor-default text-dim underline decoration-line-strong underline-offset-4 hover:text-text"
                  onClick={() => setTab("settings")}
                >
                  {t("strip.notSet")}
                </button>
              ) : (
                <div className="flex flex-col items-start gap-1">
                  <span className="max-w-full truncate">{ws.push_repo}</span>
                  <div className="flex flex-wrap items-center gap-2">
                    {sync.isFetching && !push ? (
                      <span className="text-[12px] text-faint">{t("strip.checking")}</span>
                    ) : (
                      push && <AheadBehind c={push} />
                    )}
                    {repo && (
                      <span className="text-[12px] text-faint">
                        <VisibilityLabel repo={repo} />
                      </span>
                    )}
                    {push && push.behind > 0 && push.related && (
                      <Button
                        size="sm"
                        icon={Download}
                        loading={act.busy === "latest"}
                        onClick={() => void act.getLatest("push", push.branch)}
                      >
                        {t("actions.getLatest")}
                      </Button>
                    )}
                    {push && !push.missing && (push.ahead > 0 || (!push.exists && s?.has_commits)) && (
                      <Button
                        size="sm"
                        variant="primary"
                        icon={Upload}
                        loading={act.busy === "upload"}
                        onClick={() => void act.upload()}
                      >
                        {t("actions.upload")}
                      </Button>
                    )}
                  </div>
                </div>
              )
            }
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[12px] text-faint">
          <button className="cursor-default text-left hover:text-text" onClick={() => setTab("settings")}>
            <AutomationLine ws={ws} />
          </button>
          {ref && (
            <button
              className="flex min-w-0 cursor-default items-center gap-2 hover:text-text"
              onClick={() => setTab("compare")}
            >
              <span className="truncate">
                {t("strip.reference")}: {ref.slug}
              </span>
              {ref.related ? (
                <AheadBehind c={ref} reference />
              ) : (
                <span className="text-warn">{t("strip.unrelated")}</span>
              )}
            </button>
          )}
          {sync.data && (
            <span className="ml-auto">
              {t("strip.checked", { when: formatRelative(sync.data.checked_at) })}
            </span>
          )}
        </div>
      </header>

      <TabBar
        tabs={[
          { id: "changes", icon: FileDiff, label: t("tabs.changes"), count: s?.total || undefined },
          { id: "files", icon: ListTree, label: t("tabs.files") },
          { id: "history", icon: History, label: t("tabs.history") },
          {
            id: "compare",
            icon: GitCompareArrows,
            label: t("tabs.reference"),
            count: (push?.behind ?? 0) + (ref?.behind ?? 0) || undefined,
          },
          { id: "settings", icon: Settings2, label: t("tabs.settings") },
          { id: "about", icon: Info, label: t("tabs.about"), group: t("tabs.onGitHub") },
          { id: "releases", icon: Rocket, label: t("tabs.releases") },
          { id: "actions", icon: PlayCircle, label: t("tabs.actions") },
        ]}
        value={tab}
        onChange={setTab}
      />
      <div className={cn("min-h-0 flex-1", tab === "changes" ? "flex flex-col" : "overflow-y-auto")}>
        {GH_TABS.includes(tab) ? (
          !ws.push_repo ? (
            <EmptyState
              icon={<CloudOff size={20} />}
              title={t("ghTabs.noRepo")}
              body={t("ghTabs.noRepoBody")}
              action={<Button onClick={() => setTab("settings")}>{t("tabs.settings")}</Button>}
            />
          ) : tab === "about" ? (
            <AboutTab ws={ws} repo={ws.push_repo} />
          ) : tab === "releases" ? (
            <ReleasesTab ws={ws} repo={ws.push_repo} />
          ) : (
            <ActionsTab ws={ws} repo={ws.push_repo} onAdded={() => setTab("changes")} />
          )
        ) : !s?.ok && tab !== "settings" ? (
          <EmptyState
            title={t(s?.error?.code === "workspace.no_folder" ? "state.missing" : "state.error")}
            body={ws.path}
          />
        ) : tab === "changes" ? (
          <ChangesTab ws={ws} status={s!} act={act} canUpload={!!ws.push_repo && !push?.missing} />
        ) : tab === "files" ? (
          <FilesTab ws={ws} status={s!} />
        ) : tab === "history" ? (
          <HistoryTab ws={ws} />
        ) : tab === "compare" ? (
          <CompareTab ws={ws} sync={sync.data} loading={sync.isFetching} />
        ) : (
          <SettingsTab ws={ws} />
        )}
      </div>
    </div>
  );
}
