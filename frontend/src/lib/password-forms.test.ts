import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const SRC = join(process.cwd(), "src");
const files = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith(".tsx"))
  .map((f) => ({ name: f, code: readFileSync(join(SRC, f), "utf8") }));

describe("forms with a password", () => {
  const withPassword = files.filter((f) => f.code.includes("<PasswordInput") && /<form\b/.test(f.code));

  // Without `method`, a browser that runs the form itself writes the password into the page address.
  it.each(withPassword.map((f) => [f.name, f.code]))("%s never sends it in the page address", (_, code) => {
    for (const [tag] of code.matchAll(/<form\b[^>]*/g)) expect(tag).toContain('method="post"');
  });

  it("finds the log in forms", () => {
    expect(withPassword.map((f) => f.name)).toContain(join("components", "password-forms.tsx"));
  });
});
