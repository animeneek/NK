/**
 * NK social links. Leave `url` empty until real URLs exist — the Social page
 * shows these as "coming soon" instead of linking to dead pages.
 */
export interface SocialLink {
  id: string;
  label: string;
  handle: string;
  url: string;
}

export const SOCIAL_LINKS: SocialLink[] = [
  { id: "instagram", label: "Instagram", handle: "@nk", url: "" },
  { id: "x", label: "X", handle: "@nk", url: "" },
  { id: "discord", label: "Discord", handle: "NK Community", url: "" },
  { id: "youtube", label: "YouTube", handle: "NK", url: "" },
  { id: "tiktok", label: "TikTok", handle: "@nk", url: "" },
  { id: "reddit", label: "Reddit", handle: "r/nk", url: "" },
];
