import { renderToString } from "hono/jsx/dom/server";
import { describe, expect, it } from "vite-plus/test";
import app from "../src/index";
import { CLIENT_ASSETS, clientAssetHref } from "../src/client/scripts";
import { Layout } from "../src/components/Layout";

async function expectAssetBody(path: string, contentType: string, body: string, cacheControl: string) {
  const response = await app.request(path);
  expect(response.status, path).toBe(200);
  expect(response.headers.get("content-type"), path).toContain(contentType);
  expect(response.headers.get("cache-control"), path).toBe(cacheControl);
  expect(await response.text(), path).toBe(body);
}

describe("client asset registry", () => {
  it("serves every registered asset without authentication", async () => {
    for (const asset of CLIENT_ASSETS) {
      await expectAssetBody(asset.path, asset.contentType, asset.body, "public, max-age=0, must-revalidate");
      await expectAssetBody(
        asset.hashedPath,
        asset.contentType,
        asset.body,
        "public, max-age=31536000, immutable",
      );
    }
  });

  it("keeps the Ideas topbar and content layout in the hashed stylesheet", () => {
    const stylesheet = CLIENT_ASSETS.find((asset) => asset.path === "/styles.css");
    expect(stylesheet?.body).toContain(".topbar-ideas");
    expect(stylesheet?.body).toContain(".idea-content");
    expect(stylesheet?.body).toContain("max-width: none;");
    expect(stylesheet?.body).toContain("max-width: 600px;");
    expect(stylesheet?.body).toContain("grid-template-columns: 220px minmax(0, 1fr);");
  });

  it("puts a content hash in every asset URL", () => {
    for (const asset of CLIENT_ASSETS) {
      expect(asset.hashedPath, asset.path).toMatch(/\.[0-9a-f]{16}\.[^.]+$/);
      expect(asset.hashedPath, asset.path).not.toBe(asset.path);
    }
  });
});

describe("self-hosted client boot", () => {
  it("self-hosts HTMX ahead of the other scripts", () => {
    const html = renderToString(
      <Layout active="tasks">
        <span>content</span>
      </Layout>,
    );
    expect(html).not.toContain("cdn.jsdelivr.net");
    expect(html).toContain(`src="${clientAssetHref("/htmx.min.js")}"`);
    expect(html.indexOf(clientAssetHref("/htmx.min.js"))).toBeLessThan(
      html.indexOf(clientAssetHref("/htmx-conflict.js")),
    );
  });

  it("loads every registered asset from Layout on DS and omits /ds.js on non-DS screens", () => {
    const tasksHtml = renderToString(
      <Layout active="tasks">
        <span>content</span>
      </Layout>,
    );
    const dsHtml = renderToString(
      <Layout active="ds">
        <span>content</span>
      </Layout>,
    );
    for (const asset of CLIENT_ASSETS) {
      if (asset.kind === "style") {
        expect(tasksHtml, asset.hashedPath).toContain(`href="${asset.hashedPath}"`);
        expect(dsHtml, asset.hashedPath).toContain(`href="${asset.hashedPath}"`);
      } else if (asset.path === "/ds.js") {
        expect(tasksHtml, asset.hashedPath).not.toContain(`src="${asset.hashedPath}"`);
        expect(dsHtml, asset.hashedPath).toContain(`src="${asset.hashedPath}"`);
      } else {
        expect(tasksHtml, asset.hashedPath).toContain(`src="${asset.hashedPath}"`);
        expect(dsHtml, asset.hashedPath).toContain(`src="${asset.hashedPath}"`);
      }
    }
  });

  it("keeps the description editor script public", async () => {
    const response = await app.request("/description-editor.js");

    expect(response.status).toBe(200);
  });
});
