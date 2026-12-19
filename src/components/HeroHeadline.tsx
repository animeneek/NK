"use client";
import { motion } from "framer-motion";
import type { ReactNode } from "react";

/**
 * Renders the giant headline. In the source copy, a "^" before a letter makes
 * that letter's stem run UP into the top bar, "_" runs it DOWN — recreating the
 * reference's white cut-out lines.
 */
function renderLine(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let buf = "";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "^" || c === "_") {
      if (buf) out.push(buf), (buf = "");
      out.push(
        <span key={i} className={`cut ${c === "^" ? "up" : "down"}`}>
          {text[++i]}
        </span>,
      );
    } else buf += c;
  }
  if (buf) out.push(buf);
  return out;
}

export function HeroHeadline({ lines }: { lines: [string, string] }) {
  const label = lines.join(" ").replace(/[\^_]/g, "");
  return (
    <h1 className="headline display" aria-label={label}>
      {lines.map((l, i) => (
        <span key={l} className="line" aria-hidden style={{ overflow: i === 0 ? "visible" : "visible" }}>
          <motion.span
            style={{ display: "inline-block" }}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.08 * i, ease: [0.2, 0.8, 0.2, 1] }}
          >
            {renderLine(l)}
          </motion.span>
        </span>
      ))}
    </h1>
  );
}
