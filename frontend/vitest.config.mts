import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

/** Unit tests sit beside the file they test: `src/lib/api.ts` has `src/lib/api.test.ts`. */
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["src/**/*.test.ts"], environment: "node", unstubGlobals: true },
});
