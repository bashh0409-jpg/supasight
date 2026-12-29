export const PROFILE_TABS = [
  "Account",
  "Billing & Usage",
  "Help Center",
] as const;
export type ProfileTab = (typeof PROFILE_TABS)[number];
