import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("cloudProgressDb SQL integrity", () => {
  it("matches INSERT INTO users columns, placeholders, and bind argument count", () => {
    const source = readFileSync(resolve("server/utils/cloudProgressDb.ts"), "utf-8");
    const insertMatch =
      /INSERT INTO users \(([\s\S]*?)\)\s*VALUES \(([\s\S]*?)\)`\s*,\s*\)\s*\.bind\(([\s\S]*?)\);/.exec(
        source,
      );
    expect(insertMatch).not.toBeNull();

    const columns = insertMatch![1]!
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const placeholders = insertMatch![2]!
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s === "?");
    const bindArgs = insertMatch![3]!
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    expect(placeholders.length).toBe(columns.length);
    expect(bindArgs.length).toBe(columns.length);
  });
});
