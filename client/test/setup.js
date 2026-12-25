import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Charts and drawers ask for these; jsdom has neither
globalThis.ResizeObserver ||= class { observe() {} unobserve() {} disconnect() {} };
window.matchMedia ||= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
afterEach(() => { cleanup(); localStorage.clear(); });
