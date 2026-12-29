import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/** Layers: atoms > molecules > organisms > templates > pages. A file imports only from the layers before its own. */
const LAYERS = ["atoms", "molecules", "organisms", "templates"];
const FROM_APP = { group: ["@/app/**"], message: "components/ never imports from app/." };

const layerRules = LAYERS.map((layer, i) => ({
  files: [`src/components/${layer}/**/*.{ts,tsx}`],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          FROM_APP,
          { group: ["../*"], message: "Use the @/ path, so the layer is visible." },
          { group: ["@/lib/api"], allowTypeImports: true, message: "Shared parts do not call the API. Pass data or an onSubmit." },
          ...(i < LAYERS.length - 1
            ? [{ group: LAYERS.slice(i + 1).map((later) => `@/components/${later}/**`), message: `${layer} cannot import from a later layer.` }]
            : []),
          // Atoms and molecules also stay clear of the older files that sit directly in components/.
          ...(i < 2 ? [{ regex: "^@/components/[^/]+$", message: `${layer} import only from smaller layers.` }] : []),
        ],
      },
    ],
  },
}));

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  { files: ["src/components/*.{ts,tsx}"], rules: { "no-restricted-imports": ["error", { patterns: [FROM_APP] }] } },
  ...layerRules,
  {
    files: ["src/app/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["@/app/**/_components/**", "../**/_components/**"], message: "A page's _components belong to that page. Move a shared part to components/." }] },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
