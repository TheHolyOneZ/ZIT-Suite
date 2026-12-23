import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { commands } from "@/core/ipc";
import { cn } from "@/core/cn";
import { languages, tDynamic } from "@/core/i18n";
import { formatNumber } from "@/core/i18n/format";
import { useEnabledModules, useNavModules } from "@/core/modules/registry";
import type { ModuleManifest, Pillar } from "@/core/modules/types";
import { combo } from "@/core/platform";
import { useSheets } from "@/core/sheets/store";
import { useSession } from "@/core/store/session";
import { IconButton } from "@/ui";
import { useSetLanguage } from "./LanguageThemeControls";
import { Logo } from "./Logo";
import { StatusSegment } from "./StatusSegment";
import { useSidebar } from "./useSidebar";

const GROUPS: Pillar[] = ["build", "manage", "ship"];

export function Sidebar() {
  const { t, i18n } = useTranslation();
  const setLanguage = useSetLanguage();
  const nextLanguage = languages[(languages.indexOf(i18n.language) + 1) % languages.length];
  const modules = useNavModules();
  const enabled = useEnabledModules();
  const active = useSheets((s) => s.active);
  const open = useSheets((s) => s.open);
  const { collapsed, width, toggle } = useSidebar();

  const item = (m: ModuleManifest) => (
    <NavItem
      key={m.id}
      m={m}
      index={modules.indexOf(m) + 1}
      active={active === m.id}
      collapsed={collapsed}
      onClick={() => open(m.id)}
    />
  );

  return (
    <aside className="flex shrink-0 flex-col border-r border-line bg-rail" style={{ width }}>
      <div
        data-tauri-drag-region
        className={cn(
          "flex h-[var(--title-h)] shrink-0 items-center gap-2.5",
          collapsed ? "justify-center" : "px-4",
        )}
      >
        <Logo size={22} />
        {!collapsed && (
          <span data-tauri-drag-region className="text-[14px] font-semibold tracking-[-0.01em]">
            ZIT-Suite
          </span>
        )}
      </div>
      <nav className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {GROUPS.map((p) => {
          const items = modules.filter((m) => m.pillar === p);
          if (!items.length) return null;
          return (
            <div key={p} className="mb-2">
              {collapsed ? (
                <div className="mx-2 mb-2 border-t border-line" />
              ) : (
                <div className="px-2 pt-1 pb-1 text-[11.5px] font-medium text-faint">{t(`pillars.${p}`)}</div>
              )}
              {items.map(item)}
            </div>
          );
        })}
      </nav>
      <div className="shrink-0 border-t border-line p-2">
        {modules.filter((m) => m.pillar === "system").map(item)}
        {!collapsed && (
          <div className="num text-[12px] text-dim">
            {enabled.flatMap((m) => (m.statusItems ?? []).map((Item, i) => <Item key={`${m.id}-${i}`} />))}
          </div>
        )}
        <div className={cn("mt-1 flex items-center", collapsed ? "justify-center" : "gap-1")}>
          <IconButton
            icon={collapsed ? PanelLeftOpen : PanelLeftClose}
            label={t(collapsed ? "shell.expandSidebar" : "shell.collapseSidebar")}
            onClick={toggle}
          />
          {!collapsed && (
            <div className="num min-w-0 flex-1 text-[12px] text-dim">
              <RateLimit />
            </div>
          )}
          {!collapsed && (
            <button
              title={t("palette.language", { name: nextLanguage.toUpperCase() })}
              onClick={() => setLanguage(nextLanguage)}
              className="h-7 cursor-default rounded-[var(--radius)] px-2 text-[12px] text-faint hover:bg-surface-2 hover:text-text"
            >
              {i18n.language.toUpperCase()}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}

function NavItem({
  m,
  index,
  active,
  collapsed,
  onClick,
}: {
  m: ModuleManifest;
  index: number;
  active: boolean;
  collapsed: boolean;
  onClick: () => void;
}) {
  const title = tDynamic(m.navKey ?? m.titleKey);
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: "nearest" });
  }, [active]);
  return (
    <button
      ref={ref}
      onClick={onClick}
      title={index <= 9 ? `${title} (${combo(String(index))})` : title}
      aria-label={title}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-[28px] w-full cursor-default items-center gap-2.5 rounded-[var(--radius)] text-[13px] transition-colors duration-100",
        collapsed ? "justify-center" : "px-2",
        active ? "bg-surface-3 font-medium text-text" : "text-dim hover:bg-surface-2 hover:text-text",
      )}
    >
      <m.icon size={16} strokeWidth={1.8} className={cn("shrink-0", active && "text-accent")} />
      {!collapsed && <span className="truncate">{title}</span>}
    </button>
  );
}

function RateLimit() {
  const { t } = useTranslation();
  const active = useSession((s) => s.session?.active);
  const { data } = useQuery({
    queryKey: ["rate", active],
    queryFn: () => commands.githubRateLimit(),
    refetchInterval: 30_000,
    enabled: !!active,
  });
  const core = data?.find((r) => r.resource === "core");
  if (!core) return null;
  const ratio = core.remaining / Math.max(1, core.limit);
  const tone = ratio < 0.1 ? "danger" : ratio < 0.3 ? "warn" : "ok";
  const time = (unix: number) =>
    new Date(unix * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const title = (data ?? [])
    .map((r) =>
      t("status.rateLine", {
        resource: r.resource,
        remaining: formatNumber(r.remaining),
        limit: formatNumber(r.limit),
        reset: time(r.reset),
      }),
    )
    .join("\n");
  return (
    <StatusSegment title={title}>
      <span className="text-faint">{t("status.api")}</span>
      <span className="relative mx-1 h-1 flex-1 overflow-hidden rounded-full bg-surface-3">
        <span
          className="absolute inset-y-0 left-0 rounded-full"
          style={{ width: `${ratio * 100}%`, background: `var(--${tone})` }}
        />
      </span>
      <span>{formatNumber(core.remaining)}</span>
    </StatusSegment>
  );
}
