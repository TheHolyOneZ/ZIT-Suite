import { useTranslation } from "react-i18next";
import { Download, RefreshCw, Save, Upload } from "lucide-react";
import type { Workspace } from "@/core/ipc";
import { cn } from "@/core/cn";
import { sheets, useTopSheet } from "@/core/sheets/store";
import { formatRelative } from "@/core/i18n/format";
import { useSheetRole } from "@/core/sheets/role";
import { useRepo } from "@/core/data/repos";
import { Button, IconButton } from "@/ui";
import { useWorkspaceActions } from "./actions";
import { useStatus, useSync } from "./api";
import { headline, shortPath } from "./model";
import { RepoGone } from "./RepoGone";
import { AheadBehind, BranchChip, HeadlineText } from "./parts";
import { SyncTrackMini } from "./SyncTrack";
import { VisibilityButton, VisibilityLabel } from "./VisibilityButton";

export const openWorkspace = (ws: Workspace, tab?: string) =>
  sheets.push("home", "workspace", { id: ws.id, title: ws.name, ...(tab ? { tab } : {}) });

export function WorkspaceCard({ ws }: { ws: Workspace }) {
  const { t } = useTranslation(["home", "common"]);
  const status = useStatus(ws.id).data;
  const sync = useSync(ws.id, !!(ws.push_repo || ws.reference_repo)).data;
  const act = useWorkspaceActions(ws);
  const repo = useRepo(ws.push_repo);
  const peek = useSheetRole() === "peek";
  const open = useTopSheet("home", "workspace")?.id === ws.id;
  const h = headline(status, sync, !!ws.push_repo);
  const push = sync?.push;
  const ref = sync?.reference;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => openWorkspace(ws)}
      onKeyDown={(e) =>
        (e.key === "Enter" || e.key === " ") &&
        e.target === e.currentTarget &&
        (e.preventDefault(), openWorkspace(ws))
      }
      className={cn(
        "relative cursor-default px-5 py-4 transition-colors duration-100 -outline-offset-2 hover:bg-surface-2/60",
        open && "bg-surface-2",
      )}
    >
      <div className={cn("flex gap-x-6 gap-y-3", peek ? "flex-col" : "items-center")}>
        <div className={cn("min-w-0", !peek && "w-[30%] shrink-0")}>
          <div className="flex items-center gap-2">
            <span className="truncate text-[15px] font-semibold">{ws.name}</span>
            <BranchChip name={status?.branch ?? null} />
          </div>
          <div className="truncate text-[12.5px] text-faint" title={ws.path}>
            {shortPath(ws.path)}
          </div>
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-4">
          {!peek && (
            <SyncTrackMini
              ws={ws}
              status={status}
              sync={sync}
              moving={act.busy === "check" ? null : act.busy}
            />
          )}
          <div className="min-w-0">
            <HeadlineText h={h} className="text-[13.5px] font-medium" />
            <div className="mt-0.5 flex min-w-0 items-center gap-2 text-[12.5px] text-faint">
              <span className="truncate">{ws.push_repo ?? t("strip.notSet")}</span>
              {repo && <VisibilityLabel repo={repo} />}
              {ref && !ref.related && <span className="shrink-0 text-warn">{t("strip.unrelated")}</span>}
              {ref?.related && ref.behind > 0 && (
                <span className="flex min-w-0 shrink-0 items-center gap-1.5">
                  {t("strip.reference")} <AheadBehind c={ref} reference />
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2 empty:hidden" onClick={(e) => e.stopPropagation()}>
          {status && status.total > 0 && (
            <Button
              size="sm"
              icon={Save}
              loading={act.busy === "save"}
              onClick={() => void act.save(status.suggested_message, { paths: null, except: [] }, false)}
              title={status.suggested_message}
            >
              {t("actions.save")}
            </Button>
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
          {ws.push_repo &&
            !push?.missing &&
            ((push?.ahead ?? 0) > 0 || (push && !push.exists && status?.has_commits)) && (
              <Button
                size="sm"
                icon={Upload}
                loading={act.busy === "upload"}
                onClick={() => void act.upload()}
              >
                {t("actions.upload")}
              </Button>
            )}
          {repo && <VisibilityButton repo={repo} />}
          {(ws.push_repo || ws.reference_repo) && (
            <IconButton
              icon={RefreshCw}
              label={
                sync
                  ? `${t("actions.check")} (${t("strip.checked", { when: formatRelative(sync.checked_at) })})`
                  : t("actions.check")
              }
              size={14}
              className={cn(peek && "absolute top-3.5 right-4", act.busy === "check" && "animate-spin")}
              onClick={() => void act.check()}
            />
          )}
        </div>
      </div>
      <div className="mt-3 empty:hidden" onClick={(e) => e.stopPropagation()}>
        <RepoGone ws={ws} push={push} reference={ref} compact />
      </div>
    </div>
  );
}
