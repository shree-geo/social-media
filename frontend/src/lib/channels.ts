"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api";

export type ChannelCard = {
  id: string;
  provider: string;
  name: string | null;
  display_phone: string | null;
  picture: string | null;
  status: "connected" | "disconnected" | "error";
  health_status: "healthy" | "pending" | "action_needed" | "disconnected";
  health_reason: string | null;
  last_webhook_at: string | null;
  messages_today: number;
  name_status: string | null;
  coexistence: boolean;
};

export type ChannelsResponse = {
  items: ChannelCard[];
  messenger_available: boolean;
  messenger_limit: number | null;
  messenger_used: number;
  whatsapp_available: boolean;
  whatsapp_limit: number | null;
  whatsapp_used: number;
  /** Every supported channel (backend catalog): whether it can be connected, and package use. */
  providers: { key: string; label: string; available: boolean; limit: number | null; used: number; reply_window_hours: number; provides_phone: boolean }[];
};

export type WhatsAppConnected = {
  channel_account_id: string;
  display_phone: string | null;
  display_name: string | null;
  name_status: string | null;
  coexistence: boolean;
};

export type SetupStarted = {
  id: string;
  state: string;
  expires_at: string;
  app_id: string;
  login_config_id: string;
  graph_api_version: string;
};

export type PageOption = {
  id: string;
  name: string;
  picture: string | null;
  status: "connectable" | "connected_here" | "connected_elsewhere" | "needs_full_control" | "no_instagram";
  /** Instagram: the Facebook Page the account is linked to. */
  page_id?: string | null;
  page_name?: string | null;
};

export type Authorized = { pages: PageOption[]; limit: number | null; used: number };

export type PageResult = {
  page_id: string;
  name: string;
  ok: boolean;
  channel_account_id: string | null;
  error_code: string | null;
  message: string | null;
};

/* Facebook JavaScript SDK ------------------------------------------------------------- */

type FBLoginResponse = { status: string; authResponse?: { accessToken?: string; code?: string } | null };

declare global {
  interface Window {
    FB?: {
      init: (options: { appId: string; version: string; xfbml?: boolean; cookie?: boolean }) => void;
      login: (callback: (response: FBLoginResponse) => void, options: Record<string, unknown> & { config_id: string }) => void;
    };
    fbAsyncInit?: () => void;
  }
}

let sdkPromise: Promise<void> | null = null;

/** Load and initialise Meta's SDK once. Must finish before the user clicks, or pop-up blockers stop the login window. */
export function loadFacebookSdk(appId: string, version: string): Promise<void> {
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise((resolve, reject) => {
    window.fbAsyncInit = () => {
      window.FB?.init({ appId, version, xfbml: false, cookie: false });
      resolve();
    };
    const script = document.createElement("script");
    script.src = "https://connect.facebook.net/en_US/sdk.js";
    script.async = true;
    script.crossOrigin = "anonymous";
    script.onerror = () => {
      sdkPromise = null;
      reject(new Error("sdk_failed"));
    };
    document.body.appendChild(script);
  });
  return sdkPromise;
}

/** Opens Facebook Login for Business. Call directly from a click handler. */
export function facebookLogin(configId: string): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!window.FB) {
      reject(new Error("sdk_failed"));
      return;
    }
    window.FB.login(
      (response) => {
        const token = response.authResponse?.accessToken;
        if (token) resolve(token);
        else reject(new Error("cancelled"));
      },
      { config_id: configId },
    );
  });
}

export type SignupResult = { code: string; wabaId: string; phoneNumberId: string };

export class SignupStopped extends Error {
  constructor(
    public reason: "cancelled" | "wa_error",
    public step: string | null,
    public detail: string | null,
  ) {
    super(reason);
  }
}

/**
 * WhatsApp Embedded Signup. Meta returns the one-time ``code`` through the login callback and
 * the WhatsApp Business Account + phone number ids through a ``message`` event from facebook.com,
 * in either order. Call directly from a click handler.
 */
export function whatsappSignup(configId: string, mode: "new_number" | "coexistence"): Promise<SignupResult> {
  return new Promise((resolve, reject) => {
    let code: string | null = null;
    let ids: { wabaId: string; phoneNumberId: string } | null = null;
    const finish = () => {
      if (code && ids) {
        window.removeEventListener("message", onMessage);
        resolve({ code, ...ids });
      }
    };
    const stop = (error: SignupStopped) => {
      window.removeEventListener("message", onMessage);
      reject(error);
    };
    function onMessage(event: MessageEvent) {
      // Only trust messages from Facebook's own window.
      let host: string;
      try {
        host = new URL(event.origin).hostname;
      } catch {
        return; // e.g. "null" origin from a sandboxed frame
      }
      if (!/(^|\.)facebook\.com$/.test(host)) return;
      let data: { type?: string; event?: string; data?: Record<string, string> };
      try {
        data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }
      if (data?.type !== "WA_EMBEDDED_SIGNUP") return;
      const info = data.data ?? {};
      if (data.event === "CANCEL") stop(new SignupStopped("cancelled", info.current_step ?? null, null));
      else if (data.event === "ERROR") stop(new SignupStopped("wa_error", null, info.error_message ?? null));
      else if (info.waba_id && info.phone_number_id) {
        ids = { wabaId: info.waba_id, phoneNumberId: info.phone_number_id };
        finish();
      }
    }
    if (!window.FB) {
      reject(new Error("sdk_failed"));
      return;
    }
    window.addEventListener("message", onMessage);
    window.FB.login(
      (response) => {
        const value = response.authResponse?.code;
        if (value) {
          code = value;
          finish();
        } else if (!ids) {
          stop(new SignupStopped("cancelled", null, null));
        }
      },
      {
        config_id: configId,
        response_type: "code",
        override_default_response_type: true,
        extras: {
          setup: {},
          sessionInfoVersion: "3",
          ...(mode === "coexistence" ? { featureType: "whatsapp_business_app_onboarding" } : {}),
        },
      },
    );
  });
}

/** Re-check one channel now instead of waiting for the daily check. */
export function useCheckChannel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<ChannelCard>("tenant", "POST", `/api/v1/channels/${id}/check`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["channels"] }),
  });
}
