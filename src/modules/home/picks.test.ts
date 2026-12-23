import { describe, expect, it } from "vitest";
import type { FileChange } from "@/core/ipc";
import { EVERYTHING, isPicked, NOTHING, pick, pickedCount, toCommit } from "./picks";

const list: FileChange[] = ["a", "b", "c"].map((path) => ({ path, kind: "new", old_path: null, size: 1 }));

describe("picking files to save", () => {
  it("starts with everything and unticks single files", () => {
    const p = pick(EVERYTHING, "b", false);
    expect(list.map((c) => isPicked(p, c.path))).toEqual([true, false, true]);
    expect(pickedCount(p, list, 3)).toBe(2);
    expect(toCommit(p, list, 3)).toEqual({ paths: ["a", "c"], except: [] });
    expect(toCommit(pick(p, "b", true), list, 3)).toEqual({ paths: null, except: [] });
  });

  it("starts from nothing after unticking all", () => {
    const p = pick(NOTHING, "c", true);
    expect(pickedCount(NOTHING, list, 3)).toBe(0);
    expect(pickedCount(p, list, 90_000)).toBe(1);
    expect(toCommit(p, list, 90_000)).toEqual({ paths: ["c"], except: [] });
  });

  it("covers files that are too many to list", () => {
    const p = pick(EVERYTHING, "a", false);
    expect(pickedCount(EVERYTHING, list, 90_000)).toBe(90_000);
    expect(pickedCount(p, list, 90_000)).toBe(89_999);
    expect(toCommit(p, list, 90_000)).toEqual({ paths: null, except: ["a"] });
  });

  it("forgets unticked files that are no longer changed", () => {
    const p = pick(EVERYTHING, "gone", false);
    expect(pickedCount(p, list, 3)).toBe(3);
    expect(toCommit(p, list, 3)).toEqual({ paths: null, except: [] });
  });
});
