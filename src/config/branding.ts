/** Branding images are served from the NK GitHub repo so they can be swapped without redeploying. */
const BASE = "https://raw.githubusercontent.com/animeneek/NK/main/assets/branding";

export const LOGO_URL = process.env.NEXT_PUBLIC_LOGO_URL ?? `${BASE}/logo.png`;
export const HERO_BASE = BASE;
