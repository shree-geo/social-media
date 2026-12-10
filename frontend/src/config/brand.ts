/** Product name and wording shown on brand surfaces. Colors and fonts live in src/styles/theme.css.
 * Support phone and email are platform settings (admin console → Settings), read with useSiteContact.
 * The operator and privacy email are fixed here so the legal pages show them in their server-rendered HTML,
 * which is what Meta's app-review crawler reads. */
export const brand = {
  name: "MyLeadToday",
  statement: "Every chat, every order, in one place.",
  statementNe: "हरेक च्याट, हरेक अर्डर, एकै ठाउँमा।",
  website: "https://myleadtoday.cloud",
  operator: "Young Mind Creation Pvt. Ltd.",
  country: "Nepal",
  privacyEmail: "info@youngminds.com.np",
} as const;
