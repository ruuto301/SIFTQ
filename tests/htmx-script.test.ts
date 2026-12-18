import { describe, expect, it } from "vite-plus/test";
import { HTMX_SCRIPT } from "../src/client/htmx-script";

describe("self-hosted HTMX", () => {
  it("bundles the htmx runtime without relying on a CDN", () => {
    expect(HTMX_SCRIPT).toContain("var htmx=function()");
    expect(HTMX_SCRIPT).toContain("htmx:afterSettle");
    expect(HTMX_SCRIPT.length).toBeGreaterThan(40_000);
  });
});
