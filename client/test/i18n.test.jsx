import { render, screen, act } from "@testing-library/react";
import { useTranslation } from "react-i18next";
import { describe, expect, it } from "vitest";
import i18n, { code, t } from "../src/lib/i18n.js";

function Label() {
  useTranslation();
  return <p>{t("Log in")} · {code("per_1000_stitches")}</p>;
}

describe("languages", () => {
  it("redraws in the chosen language without a reload", async () => {
    render(<Label />);
    expect(screen.getByText("Log in · Per 1000 stitches")).toBeTruthy();
    await act(() => i18n.changeLanguage("gu"));
    expect(screen.getByText("લૉગ ઇન · 1000 ટાંકા દીઠ")).toBeTruthy();
    await act(() => i18n.changeLanguage("hi"));
    expect(screen.getByText("लॉग इन · प्रति 1000 टाँके")).toBeTruthy();
    expect(document.documentElement.lang).toBe("hi");
    expect(localStorage.getItem("language")).toBe("hi");
    await act(() => i18n.changeLanguage("en"));
  });
  it("fills placeholders and falls back to English", () => {
    expect(t("{{count}} selected", { count: 3 })).toBe("3 selected");
    expect(t("A sentence nobody translated")).toBe("A sentence nobody translated");
  });
});
