/**
 * Addresses of the public and log in pages. Links, the sitemap and tests read them from here.
 * Never change `privacy`, `terms` or `dataDeletion`: Meta's app settings point to them.
 * Emails already sent hold `resetPassword`, `setPassword` and `verifyEmail`.
 */
export const routes = {
  home: "/",
  about: "/about",
  contact: "/contact",
  privacy: "/privacy",
  terms: "/terms",
  dataDeletion: "/data-deletion",
  login: "/login",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
  setPassword: "/set-password",
  changePassword: "/change-password",
  verifyEmail: "/verify-email",
} as const;

/** Parts of the home page that the header links to. The home page gives the same ids to its sections. */
export const homeSections = { sale: "/#sale", staff: "/#staff", questions: "/#ask" } as const;
