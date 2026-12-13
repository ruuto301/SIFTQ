import { isDsMemoContentValid, isDsMemoVersionValid } from "../ds-memo";
import { schema } from "./schema";
import { errorContent, jsonContent, type McpTool } from "./types";

const OWNER_ID = "local";

const getDs: McpTool = {
  name: "get_ds",
  description: "Fetch the DS memo. The response includes content and the version required for updates.",
  scope: "read",
  inputSchema: schema({}),
  handler: async (ctx) => {
    const result = await ctx.dsMemos.get(OWNER_ID);
    if (!result.ok) return errorContent(result.error.code, "failed to load DS memo");
    return jsonContent(result.value);
  },
};

const updateDs: McpTool = {
  name: "update_ds",
  description:
    "Update the DS memo. version is required (0 for initial save); a mismatch means the memo changed on the server (fetch it again).",
  scope: "write",
  inputSchema: schema(
    {
      content: { type: "string" },
      version: { type: "integer", minimum: 0 },
    },
    ["content", "version"],
  ),
  handler: async (ctx, args) => {
    const content = args["content"];
    if (typeof content !== "string" || !isDsMemoContentValid(content)) {
      return errorContent("INVALID_CONTENT", "content must be a valid DS memo string");
    }
    const version = args["version"];
    if (!isDsMemoVersionValid(version)) {
      return errorContent("INVALID_VERSION", "version must be an integer >= 0");
    }

    const updated = await ctx.dsMemos.update({
      owner_id: OWNER_ID,
      content,
      version,
      updated_at: new Date().toISOString(),
    });
    if (!updated.ok) {
      if (updated.error.code === "CONFLICT") {
        return errorContent("CONFLICT", "the DS memo changed on the server; fetch it again");
      }
      return errorContent(updated.error.code, "failed to update DS memo");
    }
    return jsonContent(updated.value);
  },
};

export const DS_TOOLS: McpTool[] = [getDs, updateDs];
