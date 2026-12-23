import { useSyncExternalStore } from "react";
import { useSettings } from "@/core/store/settings";

const FULL = 212;
const RAIL = 56;
const AUTO_COLLAPSE = 1240;

function subscribe(cb: () => void) {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
}

export const sidebarWidth = (collapsed: boolean) => (collapsed ? RAIL : FULL);

export function isCollapsed(chosen: boolean | null, windowWidth: number) {
  return chosen ?? windowWidth < AUTO_COLLAPSE;
}

export function useSidebar() {
  const chosen = useSettings((s) => s.sidebarCollapsed);
  const collapsed = useSyncExternalStore(subscribe, () => isCollapsed(chosen, window.innerWidth));
  return {
    collapsed,
    width: sidebarWidth(collapsed),
    toggle: () => useSettings.getState().set({ sidebarCollapsed: !collapsed }),
  };
}

export function useRoomFor(contentWidth: number) {
  const chosen = useSettings((s) => s.sidebarCollapsed);
  return useSyncExternalStore(
    subscribe,
    () => window.innerWidth - sidebarWidth(isCollapsed(chosen, window.innerWidth)) >= contentWidth,
  );
}
