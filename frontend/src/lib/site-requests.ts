import type { ContactRequest, DeletionRequest, DeletionStatus } from "@/lib/site-forms";

/**
 * Where the website's forms send what a person wrote. The backend cannot receive it yet: that is Part B of the
 * website plan. Until then each one fails, so a form that is switched on too early says "something went wrong"
 * and never looks sent.
 */
const notYet = () => Promise.reject(new Error("The backend cannot receive this form yet."));

export const sendContactRequest: (request: ContactRequest) => Promise<void> = notYet;
/** Gives the code to keep. */
export const sendDeletionRequest: (request: DeletionRequest) => Promise<string> = notYet;
export const checkDeletionRequest: (code: string) => Promise<DeletionStatus> = notYet;
