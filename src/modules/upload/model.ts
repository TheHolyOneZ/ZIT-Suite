import type { FileState, PlanFile } from "@/core/ipc";

export interface UNode {
  name: string;
  path: string;
  dir: boolean;
  size: number;
  state: FileState | null;
  files: string[];
  children: UNode[];
}

const byName = new Intl.Collator();

function parents(path: string): string[] {
  const out = [""];
  for (let i = path.indexOf("/"); i >= 0; i = path.indexOf("/", i + 1)) out.push(path.slice(0, i));
  return out;
}

export function buildTree(files: PlanFile[]): UNode {
  const root: UNode = { name: "", path: "", dir: true, size: 0, state: null, files: [], children: [] };
  const dirs = new Map<string, UNode>([["", root]]);
  const folder = (path: string): UNode => {
    const known = dirs.get(path);
    if (known) return known;
    const cut = path.lastIndexOf("/");
    const node: UNode = {
      name: path.slice(cut + 1),
      path,
      dir: true,
      size: 0,
      state: null,
      files: [],
      children: [],
    };
    dirs.set(path, node);
    folder(cut < 0 ? "" : path.slice(0, cut)).children.push(node);
    return node;
  };
  for (const f of files) {
    const cut = f.rel.lastIndexOf("/");
    folder(cut < 0 ? "" : f.rel.slice(0, cut)).children.push({
      name: f.rel.slice(cut + 1),
      path: f.rel,
      dir: false,
      size: f.size,
      state: f.state,
      files: [f.rel],
      children: [],
    });
    for (const dir of parents(f.rel)) {
      const node = dirs.get(dir)!;
      node.files.push(f.rel);
      node.size += f.size;
    }
  }
  const sort = (n: UNode) => {
    n.children.sort((a, b) => Number(b.dir) - Number(a.dir) || byName.compare(a.name, b.name));
    n.children.forEach(sort);
  };
  sort(root);
  return root;
}

export const defaultPicks = (files: PlanFile[]) =>
  new Set(files.filter((f) => f.state !== "same").map((f) => f.rel));

export function countPicked(picked: Iterable<string>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const rel of picked) {
    counts.set(rel, 1);
    for (const dir of parents(rel)) counts.set(dir, (counts.get(dir) ?? 0) + 1);
  }
  return counts;
}

export function tickState(node: UNode, counts: Map<string, number>): "all" | "some" | "none" {
  const n = counts.get(node.path) ?? 0;
  return n === 0 ? "none" : n >= node.files.length ? "all" : "some";
}

export interface URow {
  node: UNode;
  depth: number;
}

export function visibleRows(root: UNode, isOpen: (node: UNode, depth: number) => boolean): URow[] {
  const out: URow[] = [];
  const walk = (n: UNode, depth: number) => {
    for (const c of n.children) {
      out.push({ node: c, depth });
      if (c.dir && isOpen(c, depth)) walk(c, depth + 1);
    }
  };
  walk(root, 0);
  return out;
}

export function toggle(picked: Set<string>, node: UNode, on: boolean): Set<string> {
  const next = new Set(picked);
  for (const f of node.files) {
    if (on) next.add(f);
    else next.delete(f);
  }
  return next;
}

export function suggestMessage(files: PlanFile[], picked: Set<string>): string {
  const chosen = files.filter((f) => picked.has(f.rel));
  if (!chosen.length) return "";
  const name = (p: string) => p.split("/").pop() ?? p;
  const allNew = chosen.every((f) => f.state === "new");
  const verb = allNew ? "Add" : "Update";
  if (chosen.length === 1) return `${verb} ${name(chosen[0].rel)}`;
  if (chosen.length === 2) return `${verb} ${name(chosen[0].rel)} and ${name(chosen[1].rel)}`;
  return `${verb} ${chosen.length} files: ${name(chosen[0].rel)}, ${name(chosen[1].rel)} and ${chosen.length - 2} more`;
}
