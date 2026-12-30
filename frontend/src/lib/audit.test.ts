import { describe, expect, it } from "vitest";

import { detailLines, valueGroups, type AuditWords } from "@/lib/audit";

const words: AuditWords = {
  none: "none",
  yes: "yes",
  no: "no",
  was: (v) => `was ${v}`,
  field: (key) => ({ conversations: "Chats", customer_notes: "Notes" })[key] ?? null,
  value: (action, key, code) => (valueGroups(action, key)[0] === "Labels.Stage" && code === "WON" ? "Won!" : null),
};
const lines = (action: string, before: Record<string, unknown> | null, after: Record<string, unknown> | null) => detailLines({ action, before, after }, words);

describe("change lines on the Activity page", () => {
  it("says what moved in a merge, without zeros or code", () => {
    const moved = { leads: 0, conversations: 1, customer_notes: 2 };
    expect(lines("CUSTOMER_MERGED", { source_customer_id: "x" }, { merge_id: "y", moved })).toEqual(["Moved: Chats 1, Notes 2"]);
    expect(lines("CUSTOMER_MERGED", null, { moved: { leads: 0 } })).toEqual(["Moved: none"]);
  });

  it("leaves out internal ids, whatever the field is called", () => {
    const id = "01a29c70-77a1-76a9-89a8-3001d1ebf039";
    expect(lines("LEAD_CREATED", null, { owner: id, lead_number: "LD-1" })).toEqual(["Lead number: LD-1"]);
    expect(lines("LEAD_ASSIGNED", { owner: null }, { owner: id })).toEqual([]);
  });

  it("uses the screen's words for a code, and readable text when there are none", () => {
    expect(lines("LEAD_WON", { stage: "NEW" }, { stage: "WON" })).toEqual(["Stage: New → Won!"]);
  });

  it("knows that a status means something else for orders and deliveries", () => {
    expect(valueGroups("ORDER_STATUS_CHANGED", "status")).toEqual(["Labels.Status"]);
    expect(valueGroups("DELIVERY_STATUS_CHANGED", "status")).toEqual(["Labels.DeliveryStatus"]);
    expect(valueGroups("MEMBERSHIP_DISABLED", "status")).toEqual(["Audit.value"]);
  });
});
