import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import { Bell, ChevronRight, Keyboard, Search } from "lucide-react";
import { cn } from "@/core/cn";
import { combo } from "@/core/platform";
import { useActiveStack, useSheets } from "@/core/sheets/store";
import { useToasts } from "@/core/store/toasts";
import { useUi } from "@/core/store/ui";
import { IconButton } from "@/ui";
import { AccountMenu } from "./AccountMenu";
import { NotificationCenter } from "./NotificationCenter";
import { WindowControls } from "./WindowControls";
import { sheetTitle } from "./SheetStack";

export function TitleBlock() {
  const { t } = useTranslation();
  const stack = useActiveStack();
  const popTo = useSheets((s) => s.popTo);
  const setUi = useUi((s) => s.set);
  const notificationsOpen = useUi((s) => s.notificationsOpen);
  const unread = useToasts((s) => s.unread);

  return (
    <header
      data-tauri-drag-region
      className="relative z-20 flex h-[var(--title-h)] shrink-0 items-center gap-3 border-b border-line bg-bg pr-2 pl-4"
    >
      <nav
        data-tauri-drag-region
        className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden text-[12.5px]"
        aria-label={t("shell.breadcrumb")}
      >
        {stack.length > 1 &&
          stack.map((ref, i) => {
            const last = i === stack.length - 1;
            return (
              <Fragment key={ref.key}>
                {i > 0 && <ChevronRight size={12} className="shrink-0 text-faint" />}
                <button
                  disabled={last}
                  onClick={() => popTo(i)}
                  className={cn(
                    "min-w-0 truncate rounded-[var(--radius-sm)] px-1.5 py-0.5 cursor-default",
                    last ? "font-medium text-text" : "text-dim hover:bg-surface-2 hover:text-text",
                  )}
                >
                  {sheetTitle(ref)}
                </button>
              </Fragment>
            );
          })}
      </nav>

      <button
        onClick={() => setUi({ paletteOpen: true })}
        className="flex h-7 w-[280px] items-center gap-2 rounded-[var(--radius)] border border-line bg-surface px-2.5 text-left text-[12.5px] text-faint hover:border-line-strong cursor-default"
      >
        <Search size={13} />
        <span className="flex-1">{t("shell.searchOrRun")}</span>
        <span className="num text-[11px]">{combo("K")}</span>
      </button>
      <IconButton
        icon={Keyboard}
        label={t("shell.shortcuts")}
        onClick={() => setUi({ shortcutsOpen: true })}
      />
      <div className="relative">
        <IconButton
          icon={Bell}
          label={t("shell.notifications")}
          onClick={() => setUi({ notificationsOpen: !notificationsOpen })}
        />
        {unread > 0 && (
          <span className="num pointer-events-none absolute -top-0.5 -right-0.5 rounded-[2px] bg-accent px-1 text-[11px] text-accent-fg">
            {unread}
          </span>
        )}
        {notificationsOpen && <NotificationCenter onClose={() => setUi({ notificationsOpen: false })} />}
      </div>
      <AccountMenu />
      <WindowControls />
    </header>
  );
}
