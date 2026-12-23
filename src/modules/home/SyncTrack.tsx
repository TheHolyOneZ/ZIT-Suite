import type { CSSProperties, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Cloud, Folder, Save } from "lucide-react";
import type { SyncState, Workspace, WorkspaceStatus } from "@/core/ipc";
import { cn } from "@/core/cn";
import { legs, type Leg } from "./model";

export type Moving = "save" | "upload" | "latest" | null;

const color = (tone: Leg["tone"]) => (tone === "idle" ? "var(--line-strong)" : `var(--${tone})`);

function Line({ leg, moving, back }: { leg: Leg; moving: boolean; back?: boolean }) {
  return (
    <span
      className="sync-leg"
      data-state={moving ? "moving" : leg.waiting ? "waiting" : "clear"}
      data-back={back || undefined}
      style={{ "--leg": color(moving ? "accent" : leg.tone) } as CSSProperties}
    />
  );
}

export function SyncTrackMini({
  ws,
  status,
  sync,
  moving,
}: {
  ws: Workspace;
  status?: WorkspaceStatus;
  sync?: SyncState;
  moving: Moving;
}) {
  const { save, upload } = legs(status, sync, !!ws.push_repo);
  const icon = "size-3.5 shrink-0 text-faint";
  return (
    <span className="flex w-[132px] shrink-0 items-center gap-1.5" aria-hidden>
      <Folder className={icon} />
      <Line leg={save} moving={moving === "save"} />
      <Save className={icon} />
      <Line
        leg={upload}
        moving={moving === "upload" || moving === "latest"}
        back={moving === "latest" || upload.back}
      />
      <Cloud className={icon} />
    </span>
  );
}

function Stop({
  icon: Icon,
  label,
  line,
  children,
}: {
  icon: typeof Folder;
  label: string;
  line?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={cn("min-w-0", line ? "flex-1" : "max-w-[42%] shrink-0")}>
      <div className="flex items-center gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface-2 text-dim">
          <Icon size={15} strokeWidth={1.8} />
        </span>
        {line}
        {line && <span className="w-0" />}
      </div>
      <div className="mt-2 pr-4">
        <div className="text-[12px] text-faint">{label}</div>
        <div className="mt-0.5 text-[13px]">{children}</div>
      </div>
    </div>
  );
}

export function SyncTrack({
  ws,
  status,
  sync,
  moving,
  folder,
  saved,
  github,
}: {
  ws: Workspace;
  status?: WorkspaceStatus;
  sync?: SyncState;
  moving: Moving;
  folder: ReactNode;
  saved: ReactNode;
  github: ReactNode;
}) {
  const { t } = useTranslation("home");
  const { save, upload } = legs(status, sync, !!ws.push_repo);
  return (
    <div className="flex items-start gap-2.5">
      <Stop icon={Folder} label={t("track.folder")} line={<Line leg={save} moving={moving === "save"} />}>
        {folder}
      </Stop>
      <Stop
        icon={Save}
        label={t("track.saved")}
        line={
          <Line
            leg={upload}
            moving={moving === "upload" || moving === "latest"}
            back={moving === "latest" || upload.back}
          />
        }
      >
        {saved}
      </Stop>
      <Stop icon={Cloud} label={t("track.github")}>
        {github}
      </Stop>
    </div>
  );
}
