import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { humanise, parseStrings } from "../../shared/i18n/index.js";
import * as enums from "../../client/src/config/enums.js";
import { ACTIONS, MODULES } from "../src/config/permissions.js";

const root = fileURLToPath(new URL("../../", import.meta.url));
const lines = readFileSync(join(root, "shared/i18n/strings.txt"), "utf8").split(/\r?\n/).filter((l) => l && !l.startsWith("#"));
const { gu, hi } = parseStrings(lines.join("\n"));
const has = (s) => Boolean(gu[s] && hi[s]);
const sources = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  if (statSync(path).isDirectory()) return sources(path);
  return /\.jsx?$/.test(name) ? [readFileSync(path, "utf8")] : [];
});
const placeholders = (s) => (s.match(/\{\{\w+\}\}/g) || []).sort().join();

describe("translations", () => {
  it("has exactly three columns and no repeated key", () => {
    expect(lines.filter((l) => l.split("|").length !== 3)).toEqual([]);
    const keys = lines.map((l) => l.split("|")[0]);
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
  });
  it("keeps the same placeholders in every language", () => {
    expect(Object.keys(gu).filter((k) => placeholders(k) !== placeholders(gu[k]) || placeholders(k) !== placeholders(hi[k]))).toEqual([]);
  });
  it('covers every literal passed to t("…")', () => {
    const found = new Set();
    for (const code of [...sources(join(root, "client/src")), ...sources(join(root, "server/src/pdf"))])
      for (const m of code.matchAll(/(?<![\w$])(?:pdf\.)?t\(\s*"((?:[^"\\\n]|\\.)+)"/g)) found.add(JSON.parse(`"${m[1]}"`));
    expect(found.size).toBeGreaterThan(300);
    expect([...found].filter((s) => !has(s))).toEqual([]);
  });
  it("covers every code shown on screen", () => {
    const codes = [...ACTIONS, ...MODULES, ...Object.values(enums).flat().filter((v) => typeof v === "string")];
    expect(codes.map(humanise).filter((s) => !has(s))).toEqual([]);
  });
});
