import { ApiError } from "@/lib/api";
import { type PageOption, SETUP_ERRORS } from "@/lib/channels";

export type Step = "intro" | "choose" | "connecting" | "test";

/** Channels connected through a Facebook login and a Page: Messenger, and Instagram via its linked Page. */
export type PageChannel = "messenger" | "instagram";

export type Copy = {
  thing: string; // "Page" / "account"
  limitThing: string; // in "Your package allows 2 …"
  intro: { title: string; body: string; steps: string[]; before: string[] };
  chooseTitle: string;
  status: Record<PageOption["status"], string | null>;
  checks: string[];
  testHint: (names: string) => string;
};

export const COPY: Record<PageChannel, Copy> = {
  messenger: {
    thing: "Page",
    limitThing: "Facebook Page",
    intro: {
      title: "Connect your Facebook Page",
      body: "Messages people send to your Page will arrive in your inbox, and you can reply from here.",
      steps: ["Log in to Facebook in a pop-up window.", "Choose your business Page.", "Allow us to read and reply to your Page's messages."],
      before: [
        "Use the Facebook account that has full control of your Page.",
        "Allow pop-ups for this site.",
        "A computer is easiest, but a phone works too.",
      ],
    },
    chooseTitle: "Choose your Page",
    status: {
      connectable: null,
      connected_here: "Already connected. Connect again to refresh access.",
      connected_elsewhere: "Connected to another business on our platform. Contact us if this is your Page.",
      needs_full_control: "You need full control of this Page. Check Page settings → Page access.",
      no_instagram: null,
    },
    checks: ["Saving secure access to your Page", "Subscribing to new messages", "Checking everything works"],
    testHint: () => "From your personal Facebook or Messenger, send \u201cHello\u201d to your Page.",
  },
  instagram: {
    thing: "account",
    limitThing: "Instagram account",
    intro: {
      title: "Connect your Instagram account",
      body: "Direct messages sent to your Instagram business account will arrive in your inbox, and you can reply from here.",
      steps: [
        "Log in to Facebook in a pop-up window. Instagram business accounts connect through the Facebook Page they're linked to.",
        "Choose the Instagram account linked to your Page.",
        "Allow us to read and reply to its direct messages.",
      ],
      before: [
        "Your Instagram account must be a Professional account (Business or Creator) linked to your Facebook Page.",
        "In the Instagram app, open Settings → Messages and story replies → Message controls, and turn on Allow access to messages under Connected tools.",
        "Use the Facebook account that has full control of that Page, and allow pop-ups for this site.",
      ],
    },
    chooseTitle: "Choose your Instagram account",
    status: {
      connectable: null,
      connected_here: "Already connected. Connect again to refresh access.",
      connected_elsewhere: "Connected to another business on our platform. Contact us if this is your account.",
      needs_full_control: "You need full control of the linked Facebook Page. Check Page settings → Page access.",
      no_instagram:
        "No Instagram account is linked to this Page. Link your Instagram professional account to the Page in Meta Business Suite, then log in again.",
    },
    checks: ["Saving secure access to your account", "Subscribing to new direct messages", "Checking everything works"],
    testHint: (names) => `From a personal Instagram account, send a direct message saying \u201cHello\u201d to ${names}.`,
  },
};

export function stepsFor(copy: Copy): { key: Step; label: string }[] {
  return [
    { key: "intro", label: "Log in" },
    { key: "choose", label: `Choose ${copy.thing}` },
    { key: "connecting", label: "Connect" },
    { key: "test", label: "Test" },
  ];
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return SETUP_ERRORS[err.code] ?? err.message;
  if (err instanceof Error && SETUP_ERRORS[err.message]) return SETUP_ERRORS[err.message];
  return "Something went wrong talking to Facebook. Try again.";
}
