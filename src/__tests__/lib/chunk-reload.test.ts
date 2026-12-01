import { beforeEach, describe, expect, it, vi } from "vitest";

import { CHUNK_RELOAD_SCRIPT } from "@/lib/chunk-reload";

describe("CHUNK_RELOAD_SCRIPT", () => {
  const reload = vi.fn();
  let nav: { onLine: boolean };
  let target: EventTarget;

  beforeEach(() => {
    sessionStorage.clear();
    reload.mockClear();
    nav = { onLine: true };
    // A fresh target per test, so listeners from an earlier test never fire again.
    target = new EventTarget();
    new Function("window", "location", "navigator", CHUNK_RELOAD_SCRIPT)(target, { reload }, nav);
  });

  function failScript(src: string) {
    const s = document.createElement("script");
    s.src = src;
    const ev = new Event("error");
    Object.defineProperty(ev, "target", { value: s });
    target.dispatchEvent(ev);
  }

  it("reloads once when a Next chunk fails to load, never twice within 30 seconds", () => {
    failScript(
      "https://ordering.codevertexafrica.com/_next/static/chunks/app/layout-7eb71bf1a633af40.js",
    );
    failScript("https://ordering.codevertexafrica.com/_next/static/chunks/28-9e684816a8b5faa1.js");
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("ignores scripts that are not the app's own chunks", () => {
    failScript("https://static.cloudflareinsights.com/beacon.min.js");
    expect(reload).not.toHaveBeenCalled();
  });

  it("reloads on a ChunkLoadError promise rejection", () => {
    const ev = new Event("unhandledrejection") as Event & { reason?: unknown };
    ev.reason = { name: "ChunkLoadError", message: "Loading chunk 7177 failed." };
    target.dispatchEvent(ev);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("does not reload while offline", () => {
    nav.onLine = false;
    failScript("https://ordering.codevertexafrica.com/_next/static/chunks/28-9e684816a8b5faa1.js");
    expect(reload).not.toHaveBeenCalled();
  });
});
