"use client";
import { useState } from "react";
import { LOGO_URL } from "@/config/branding";

/** NK mark: a quartered disc with a four-point spark — original, mirrors the reference's badge shape. */
export function Logo({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="NK" fill="none">
      <circle cx="24" cy="24" r="22" fill="currentColor" opacity="0.28" />
      <path d="M24 2a22 22 0 0 1 22 22H34a10 10 0 0 0-10-10V2Z" fill="currentColor" opacity="0.55" />
      <path d="M2 24A22 22 0 0 1 24 2v12A10 10 0 0 0 14 24H2Z" fill="currentColor" opacity="0.4" />
      <path d="M46 24a22 22 0 0 1-22 22V34a10 10 0 0 0 10-10h12Z" fill="currentColor" opacity="0.4" />
      <path d="M24 46A22 22 0 0 1 2 24h12a10 10 0 0 0 10 10v12Z" fill="currentColor" opacity="0.55" />
      <path d="M24 9c1.4 8 3.2 10.6 11 12-7.8 1.4-9.6 4-11 12-1.4-8-3.2-10.6-11-12 7.8-1.4 9.6-4 11-12Z" fill="#fff" />
    </svg>
  );
}


/** Sidebar logo from the NK GitHub repo; falls back to the built-in mark if it can't load. */
export function LogoImg({ size = 46 }: { size?: number }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <Logo size={size} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={LOGO_URL} alt="NK" width={size} height={size} style={{ objectFit: "contain" }} onError={() => setFailed(true)} />;
}
