import { api } from "@/lib/api";
import type { Locale } from "@/lib/locale";
import type { ContactRequest, DeletionRequest, DeletionStatus } from "@/lib/site-forms";

/** Sends the website's forms to our server (backend/app/api/v1/public.py). */
const PATH = "/api/v1/public";

/**
 * One key for one text. When the answer gets lost on a bad connection and the person presses again, the server
 * sees the same key: it saves once and gives the same code. Another text, or the next one after success, gets a new key.
 */
function sender<Answer>(path: string) {
  let last: { text: string; key: string } | null = null;
  return async (body: Record<string, unknown>) => {
    const text = JSON.stringify(body);
    if (last?.text !== text) last = { text, key: crypto.randomUUID() };
    const answer = await api<Answer>("tenant", "POST", `${PATH}/${path}`, body, { "Idempotency-Key": last.key });
    last = null;
    return answer;
  };
}

const postContact = sender<void>("contact-requests");
const postDeletion = sender<{ code: string }>("deletion-requests");

export function sendContactRequest({ shop, ...rest }: ContactRequest, locale: Locale): Promise<void> {
  return postContact({ ...rest, shop_name: shop, locale });
}

/** Gives the code to keep. */
export async function sendDeletionRequest({ which, shop, ...rest }: DeletionRequest, locale: Locale): Promise<string> {
  return (await postDeletion({ ...rest, identifier: which, shop_name: shop, locale })).code;
}

export async function checkDeletionRequest(code: string): Promise<DeletionStatus> {
  return (await api<{ status: DeletionStatus }>("tenant", "POST", `${PATH}/deletion-requests/status`, { code })).status;
}
