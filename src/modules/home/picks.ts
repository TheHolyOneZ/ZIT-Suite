import type { FileChange } from "@/core/ipc";

export interface Picks {
  mode: "except" | "only";
  paths: ReadonlySet<string>;
}

export const EVERYTHING: Picks = { mode: "except", paths: new Set() };
export const NOTHING: Picks = { mode: "only", paths: new Set() };

export const isPicked = (p: Picks, path: string) => p.paths.has(path) === (p.mode === "only");

export function pick(p: Picks, path: string, on: boolean): Picks {
  const paths = new Set(p.paths);
  if (on === (p.mode === "only")) paths.add(path);
  else paths.delete(path);
  return { mode: p.mode, paths };
}

export function pickedCount(p: Picks, listed: FileChange[], total: number): number {
  let named = 0;
  if (p.paths.size) for (const c of listed) if (p.paths.has(c.path)) named++;
  return p.mode === "only" ? named : total - named;
}

export function toCommit(
  p: Picks,
  listed: FileChange[],
  total: number,
): { paths: string[] | null; except: string[] } {
  const named = listed.filter((c) => p.paths.has(c.path)).map((c) => c.path);
  if (p.mode === "only") return { paths: named, except: [] };
  if (!named.length) return { paths: null, except: [] };
  if (listed.length < total) return { paths: null, except: named };
  return { paths: listed.filter((c) => !p.paths.has(c.path)).map((c) => c.path), except: [] };
}
