"use client";
import { Globe, Instagram, MessageCircle, Music2, Twitter, Youtube, ArrowUpRight, Clock } from "lucide-react";
import type { ReactNode } from "react";
import { PageHeader } from "./Shell";
import { useStore } from "@/lib/store";
import { SOCIAL_LINKS } from "@/config/social";

const ICONS: Record<string, ReactNode> = {
  instagram: <Instagram size={26} />,
  x: <Twitter size={26} />,
  discord: <MessageCircle size={26} />,
  youtube: <Youtube size={26} />,
  tiktok: <Music2 size={26} />,
};

export function SocialView() {
  const { toast } = useStore();
  return (
    <>
      <PageHeader title="NK Social" sub="Join the community" />
      <section className="section" aria-label="Social links">
        <div className="two-col">
          {SOCIAL_LINKS.map((s) => {
            const body = (
              <>
                <span className="ico">{ICONS[s.id] ?? <Globe size={26} />}</span>
                <span style={{ flex: 1 }}>
                  <b style={{ fontSize: 18 }}>{s.label}</b>
                  <small>{s.url ? s.handle : "Coming soon"}</small>
                </span>
                {s.url ? <ArrowUpRight size={20} aria-hidden /> : <Clock size={18} aria-hidden />}
              </>
            );
            return s.url ? (
              <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer" className="social-card">
                {body}
              </a>
            ) : (
              <button key={s.id} className="social-card" onClick={() => toast(`${s.label} link isn’t set yet — add it in src/config/social.ts`)}>
                {body}
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
}
