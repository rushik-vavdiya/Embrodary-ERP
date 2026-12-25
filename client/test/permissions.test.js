import { describe, expect, it } from "vitest";
import { NAV } from "../src/config/nav.js";
import { TOPICS } from "../src/site/content.js";
import { ROLES, ROLE_INFO, STAFF_ROLES } from "../src/config/roles.js";
import { ROLES as SERVER_ROLES } from "../../server/src/config/roles.js";
import { MODULES } from "../../server/src/config/permissions.js";

describe("roles and menu", () => {
  it("uses the same role names on both sides", () => expect(ROLES).toEqual(SERVER_ROLES));
  it("gives every role a label and a home page", () => {
    for (const role of Object.values(ROLES)) expect(ROLE_INFO[role]?.home).toMatch(/^\//);
    expect(STAFF_ROLES).not.toContain(ROLES.OWNER);
  });
  it("only links to permission modules the server knows", () => {
    expect(NAV.flatMap((g) => g.items).filter((i) => !MODULES.includes(i.module))).toEqual([]);
  });
  it("has a website page in English and Gujarati for every screen in the menu", () => {
    for (const { to } of NAV.flatMap((g) => g.items)) {
      expect(TOPICS[to]?.en.steps.length, to).toBeGreaterThan(0);
      expect(TOPICS[to].gu.steps.length, to).toBe(TOPICS[to].en.steps.length);
    }
  });
});
