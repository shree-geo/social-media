import { describe, expect, it } from "vitest";

import en from "../../locales/en/site.json";
import { ApiError } from "@/lib/api";
import { codeFromMeta, codeSchema, contactSchema, deletionSchema, MAX, sendErrorText } from "@/lib/site-forms";

const contact = { name: "Rajan Shah", phone: "9812345678", shop: "", email: "", channels: [], message: "Price?", website: "" };
/** Field and message of each mistake. */
const mistakes = (result: { error?: { issues: { path: PropertyKey[]; message: string }[] } }) => Object.fromEntries((result.error?.issues ?? []).map((i) => [i.path[0], i.message]));

describe("contact form", () => {
  it("takes a name, a number and a message; the rest is if you like", () => {
    expect(contactSchema.parse(contact)).toEqual({ ...contact, phone: "+9779812345678" });
  });

  it("says what is missing, with texts that exist", () => {
    const found = mistakes(contactSchema.safeParse({ name: " ", phone: "", shop: "", email: "rajan@", channels: [], message: "\n", website: "" }));
    expect(found).toEqual({ name: "contact_nameError", phone: "contact_phoneError", email: "contact_emailError", message: "contact_messageError" });
    for (const text of Object.values(found)) expect(en.Site).toHaveProperty(text);
  });

  it.each([
    ["981-234 5678", "+9779812345678"],
    ["+977 9812345678", "+9779812345678"],
    ["009779812345678", "+9779812345678"],
    ["9779812345678", "+9779812345678"],
    ["९८१२३४५६७८", "+9779812345678"],
    ["01-4412345", "+97714412345"],
    ["14412345", "+97714412345"],
  ])("understands the number %s", (typed, wanted) => {
    expect(contactSchema.parse({ ...contact, phone: typed }).phone).toBe(wanted);
  });

  it.each(["98", "98123456789", "981234567", "call me", "+91 9812345678"])("asks again for %s", (typed) => {
    expect(mistakes(contactSchema.safeParse({ ...contact, phone: typed }))).toEqual({ phone: "contact_phoneError" });
  });

  it("takes only our three channels, and no endless message", () => {
    expect(contactSchema.safeParse({ ...contact, channels: ["Viber"] }).success).toBe(false);
    expect(contactSchema.safeParse({ ...contact, message: "a".repeat(MAX.message + 1) }).success).toBe(false);
  });
});

describe("delete your data", () => {
  const deletion = { who: null, which: "rajan.s", contact: "9812345678", shop: "", website: "" };

  it("needs something to find the data by, and a way to answer", () => {
    expect(deletionSchema.parse({ ...deletion, which: " rajan.s " })).toEqual({ ...deletion, contact: "+9779812345678" });
    const found = mistakes(deletionSchema.safeParse({ ...deletion, which: " ", contact: " " }));
    expect(found).toEqual({ which: "del_whichError", contact: "del_contactError" });
    for (const text of Object.values(found)) expect(en.Site).toHaveProperty(text);
  });

  it.each([
    [" rajan@example.com ", "rajan@example.com"],
    ["०९८१२३४५६७८".slice(1), "+9779812345678"],
    ["01-4412345", "+97714412345"],
    ["+91 98123 45678", "+919812345678"],
  ])("can answer to %s", (typed, wanted) => {
    expect(deletionSchema.parse({ ...deletion, contact: typed }).contact).toBe(wanted);
  });

  it.each(["rajan@", "rajan.s", "98123", "+12"])("asks again for %s", (typed) => {
    expect(mistakes(deletionSchema.safeParse({ ...deletion, contact: typed }))).toEqual({ contact: "del_contactError" });
  });

  it("reads a code in small letters, and asks when it is empty", () => {
    expect(codeSchema.parse({ code: " mlt-7k4f-9q2m-x8td " }).code).toBe("MLT-7K4F-9Q2M-X8TD");
    expect(mistakes(codeSchema.safeParse({ code: "" }))).toEqual({ code: "check_codeError" });
    expect(en.Site).toHaveProperty("check_codeError");
  });
});

it("says why sending failed", () => {
  expect(sendErrorText(new TypeError("Failed to fetch"))).toBe("sendOffline");
  expect(sendErrorText(new ApiError(429, "error", ""))).toBe("sendTooMany");
  expect(sendErrorText(new ApiError(422, "error", ""))).toBe("sendCheck");
  expect(sendErrorText(new ApiError(500, "error", ""))).toBe("sendServer");
  expect(sendErrorText(new Error("anything else"))).toBe("sendServer");
});

it("shows only codes that our server gives to Meta", () => {
  expect(codeFromMeta("MLT7K4F9Q2MX8TD")).toBe("MLT-7K4F-9Q2M-X8TD");
  expect(codeFromMeta("0123456789abcdef")).toBe("0123456789abcdef");
  for (const other of [undefined, ["MLT7K4F9Q2MX8TD"], "", "Call 9800000000 now", "MLT7K4F9Q2MX8T0", "MLT7K4F9Q2MX8TDX"]) {
    expect(codeFromMeta(other)).toBeNull();
  }
});
