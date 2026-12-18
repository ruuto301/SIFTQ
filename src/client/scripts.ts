import { STYLES_CSS } from "../styles";
import {
  ESCAPE_CANCEL_SCRIPT,
  HTMX_CONFLICT_SWAP_SCRIPT,
  POPOVER_DISMISS_SCRIPT,
  TASK_FORM_SHORTCUT_SCRIPT,
} from "./browser-scripts";
import { IDEA_SCRIPT } from "./idea-scripts";
import { DESCRIPTION_EDITOR_SCRIPT } from "./task-form-scripts";
import { TASK_LIST_SELECTION_SCRIPT } from "./task-list-scripts";
import { DSH_CHAT_SCRIPT } from "./dsh-chat-scripts";
import { CONFIRM_DIALOG_SCRIPT } from "./confirm-dialog";
import { DS_SCRIPT } from "./ds-scripts";
import { HTMX_SCRIPT } from "./htmx-script";

export type ClientAsset = {
  path: string;
  hashedPath: string;
  body: string;
  contentType: "text/css" | "application/javascript";
  kind: "style" | "script";
};

type RawClientAsset = Omit<ClientAsset, "hashedPath">;

/** FNV-1a with a second mixed accumulator: enough to bust caches on any content change. */
function contentHash(body: string): string {
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;
  for (let index = 0; index < body.length; index += 1) {
    const code = body.charCodeAt(index);
    first ^= code;
    first = Math.imul(first, 0x01000193);
    second = Math.imul(second ^ code, 0x85ebca6b);
  }
  return `${(first >>> 0).toString(16).padStart(8, "0")}${(second >>> 0).toString(16).padStart(8, "0")}`;
}

function withContentHash(asset: RawClientAsset): ClientAsset {
  const slash = asset.path.lastIndexOf("/");
  const dot = asset.path.lastIndexOf(".");
  const hashedPath =
    dot <= slash
      ? `${asset.path}.${contentHash(asset.body)}`
      : `${asset.path.slice(0, dot)}.${contentHash(asset.body)}${asset.path.slice(dot)}`;
  return { ...asset, hashedPath };
}

const RAW_CLIENT_ASSETS: readonly RawClientAsset[] = [
  { path: "/styles.css", body: STYLES_CSS, contentType: "text/css", kind: "style" },
  {
    path: "/htmx.min.js",
    body: HTMX_SCRIPT,
    contentType: "application/javascript",
    kind: "script",
  },
  {
    path: "/htmx-conflict.js",
    body: HTMX_CONFLICT_SWAP_SCRIPT,
    contentType: "application/javascript",
    kind: "script",
  },
  {
    path: "/popover-dismiss.js",
    body: POPOVER_DISMISS_SCRIPT,
    contentType: "application/javascript",
    kind: "script",
  },
  {
    path: "/confirm-dialog.js",
    body: CONFIRM_DIALOG_SCRIPT,
    contentType: "application/javascript",
    kind: "script",
  },
  {
    path: "/ds.js",
    body: DS_SCRIPT,
    contentType: "application/javascript",
    kind: "script",
  },
  {
    path: "/dsh-chat.js",
    body: DSH_CHAT_SCRIPT,
    contentType: "application/javascript",
    kind: "script",
  },
  {
    path: "/task-form-shortcut.js",
    body: TASK_FORM_SHORTCUT_SCRIPT,
    contentType: "application/javascript",
    kind: "script",
  },
  {
    path: "/escape-cancel.js",
    body: ESCAPE_CANCEL_SCRIPT,
    contentType: "application/javascript",
    kind: "script",
  },
  {
    path: "/description-editor.js",
    body: DESCRIPTION_EDITOR_SCRIPT,
    contentType: "application/javascript",
    kind: "script",
  },
  {
    path: "/idea.js",
    body: IDEA_SCRIPT,
    contentType: "application/javascript",
    kind: "script",
  },
  {
    path: "/task-list-selection.js",
    body: TASK_LIST_SELECTION_SCRIPT,
    contentType: "application/javascript",
    kind: "script",
  },
];
export const CLIENT_ASSETS: readonly ClientAsset[] = RAW_CLIENT_ASSETS.map(withContentHash);
const ASSETS_BY_PATH = new Map(CLIENT_ASSETS.map((asset) => [asset.path, asset]));

/** Returns the immutable, content-hashed URL for a registered asset path. */
export function clientAssetHref(path: string): string {
  const asset = ASSETS_BY_PATH.get(path);
  if (asset === undefined) throw new Error(`unknown client asset: ${path}`);
  return asset.hashedPath;
}

export const CLIENT_ASSET_PATHS: readonly string[] = CLIENT_ASSETS.flatMap((asset) => [
  asset.path,
  asset.hashedPath,
]);
