import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api";
import { checkDeletionRequest, sendContactRequest, sendDeletionRequest } from "@/lib/site-requests";

vi.mock("@/lib/api", () => ({ api: vi.fn() }));
const server = vi.mocked(api);
const contact = { name: "Sita", phone: "+9779812345678", shop: "Shoes", email: "", channels: [], message: "Price?", website: "" };
const keys = () => server.mock.calls.map((call) => call[4]?.["Idempotency-Key"]);

beforeEach(() => server.mockReset());

describe("sending the website's forms", () => {
  it("uses the server's names for the fields", async () => {
    server.mockResolvedValueOnce(undefined).mockResolvedValueOnce({ code: "MLT-1" }).mockResolvedValueOnce({ status: "working" });
    await sendContactRequest(contact, "ne");
    expect(await sendDeletionRequest({ who: null, which: "sita.p", contact: "+9779812345678", shop: "", website: "" }, "en")).toBe("MLT-1");
    expect(await checkDeletionRequest("MLT-1")).toBe("working");
    expect(server.mock.calls.map((call) => [call[2], call[3]])).toEqual([
      ["/api/v1/public/contact-requests", { name: "Sita", phone: "+9779812345678", shop_name: "Shoes", email: "", channels: [], message: "Price?", website: "", locale: "ne" }],
      ["/api/v1/public/deletion-requests", { who: null, identifier: "sita.p", contact: "+9779812345678", shop_name: "", website: "", locale: "en" }],
      ["/api/v1/public/deletion-requests/status", { code: "MLT-1" }],
    ]);
  });

  it("keeps the key when the same text is sent again after a failure, and only then", async () => {
    server.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValue(undefined);
    await expect(sendContactRequest(contact, "en")).rejects.toThrow();
    await sendContactRequest(contact, "en"); // pressed again
    await sendContactRequest(contact, "en"); // a new message with the same words
    const [first, again, next] = keys();
    expect(again).toBe(first);
    expect(next).not.toBe(first);
  });

  it("takes a new key when the text was changed after a failure", async () => {
    server.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValue(undefined);
    await expect(sendContactRequest(contact, "en")).rejects.toThrow();
    await sendContactRequest({ ...contact, message: "Another question" }, "en");
    expect(keys()[1]).not.toBe(keys()[0]);
  });
});
