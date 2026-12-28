import { expect, it } from "vitest";

import { WORDS } from "@/hooks/use-error-words";

import en from "../../locales/en/common.json";
import ne from "../../locales/ne/common.json";

it("keeps the error page's own words the same as the message files", () => {
  expect(en.Common).toMatchObject(WORDS.en.common);
  expect(ne.Common).toMatchObject(WORDS.ne.common);
});
