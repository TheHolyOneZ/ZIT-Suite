import { describe, expect, it } from "vitest";
import type { TreeEntry } from "@/core/ipc";
import { fileRows } from "./fileRows";

const e = (path: string, p: Partial<TreeEntry> = {}): TreeEntry => ({
  name: path.split("/").pop()!,
  path,
  dir: false,
  ignored: false,
  tracked: true,
  size: 1,
  ...p,
});
const folders = new Map([
  [
    "",
    [
      e("node_modules", { dir: true, ignored: true }),
      e("src", { dir: true }),
      e(".env", { ignored: true }),
      e("a.ts"),
    ],
  ],
  ["node_modules", [e("node_modules/x.js")]],
  ["src", []],
]);
const keys = (opened: string[], filter: "all" | "shared" | "notShared" = "all") =>
  fileRows(folders, new Set(opened), filter).map((r) => `${r.depth}:${r.key}`);

describe("flat file list", () => {
  it("shows only what is unfolded", () => {
    expect(keys([])).toEqual(["0:node_modules", "0:src", "0:.env", "0:a.ts"]);
    expect(keys(["node_modules", "src"])).toEqual([
      "0:node_modules",
      "1:node_modules/x.js",
      "0:src",
      "1:src/-",
      "0:.env",
      "0:a.ts",
    ]);
  });

  it("passes the ignored state down and marks folders that still load", () => {
    const rows = fileRows(
      new Map(folders).set("src", undefined as never),
      new Set(["node_modules", "src"]),
      "all",
    );
    expect(rows[1]).toMatchObject({ kind: "entry", parentIgnored: true });
    expect(rows[3]).toMatchObject({ kind: "loading", depth: 1 });
  });

  it("filters files but keeps folders", () => {
    expect(keys([], "shared")).toEqual(["0:node_modules", "0:src", "0:a.ts"]);
    expect(keys([], "notShared")).toEqual(["0:node_modules", "0:src", "0:.env"]);
  });
});
