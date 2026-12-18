import { definePlugin, defineRule } from "vite-plus/lint/plugins";
import { builtinRules } from "eslint/use-at-your-own-risk";

// Oxlint 1.91 does not ship ESLint's no-restricted-syntax yet.
// Reuse the ESLint core rule through the JS plugin API so the repository
// config keeps standard selector semantics. Remove this adapter once Oxlint
// provides the rule natively.
const rule = builtinRules.get("no-restricted-syntax");
if (rule === undefined) {
  throw new Error("ESLint built-in rule no-restricted-syntax is unavailable");
}

export default definePlugin({
  meta: { name: "project" },
  rules: {
    "no-restricted-syntax": defineRule({
      meta: { ...rule.meta },
      create(context) {
        return rule.create(context);
      },
    }),
  },
});
