import type { TreeEntry } from "@/core/ipc";

export type FileFilter = "all" | "shared" | "notShared";

export type FileRow =
  | { kind: "entry"; key: string; depth: number; entry: TreeEntry; parentIgnored: boolean }
  | { kind: "loading" | "empty"; key: string; depth: number };

const visible = (e: TreeEntry, filter: FileFilter) =>
  filter === "all" || e.dir || (filter === "shared" ? !e.ignored : e.ignored);

export function fileRows(
  folders: ReadonlyMap<string, TreeEntry[] | undefined>,
  opened: ReadonlySet<string>,
  filter: FileFilter,
): FileRow[] {
  const out: FileRow[] = [];
  const walk = (dir: string, depth: number, parentIgnored: boolean) => {
    const entries = folders.get(dir);
    if (!entries) {
      out.push({ kind: "loading", key: `${dir}/…`, depth });
      return;
    }
    const before = out.length;
    for (const entry of entries) {
      if (!visible(entry, filter)) continue;
      out.push({ kind: "entry", key: entry.path, depth, entry, parentIgnored });
      if (entry.dir && opened.has(entry.path)) walk(entry.path, depth + 1, parentIgnored || entry.ignored);
    }
    if (out.length === before) out.push({ kind: "empty", key: `${dir}/-`, depth });
  };
  walk("", 0, false);
  return out;
}
