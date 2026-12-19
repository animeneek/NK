"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Compass, Heart, History, Home, X } from "lucide-react";
import { LogoImg } from "./Logo";
import { TopBar } from "./TopBar";
import { useStore } from "@/lib/store";

const NAV = [
  { href: "/", label: "Home", Icon: Home },
  { href: "/browse", label: "Browse", Icon: Compass },
  { href: "/my-list", label: "My List", Icon: Heart },
  { href: "/history", label: "History", Icon: History },
] as const;

function Sidebar() {
  const path = usePathname();
  const { profile } = useStore();
  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <nav className="sidebar" aria-label="Primary">
      <Link href="/" className="side-logo" aria-label="NK home">
        <LogoImg />
      </Link>
      <div className="side-nav">
        {NAV.map(({ href, label, Icon }) => (
          <Link key={href} href={href} className={`side-link${isActive(href) ? " active" : ""}`} aria-label={label} aria-current={isActive(href) ? "page" : undefined}>
            <Icon size={22} aria-hidden />
            <span className="tip">{label}</span>
          </Link>
        ))}
      </div>
      <Link
        href="/profile"
        className={`side-avatar${path.startsWith("/profile") ? " active" : ""}`}
        style={{ background: profile.avatarColor }}
        aria-label="Profile"
        aria-current={path.startsWith("/profile") ? "page" : undefined}
      >
        {(profile.name.trim()[0] ?? "G").toUpperCase()}
        <span className="tip">Profile</span>
      </Link>
    </nav>
  );
}

/** Full-screen accent wipe played whenever the mode changes. */
function ModeWipe() {
  const { mode, ready, profile } = useStore();
  const first = useRef(true);
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (!ready) return;
    if (first.current) {
      first.current = false;
      return;
    }
    if (!profile.reducedMotion) setRun((n) => n + 1);
  }, [mode, ready, profile.reducedMotion]);
  return (
    <AnimatePresence>
      {run > 0 && (
        <motion.div
          key={run}
          className="wipe"
          initial={{ clipPath: "circle(0% at 90% 8%)", opacity: 0.9 }}
          animate={{ clipPath: "circle(150% at 90% 8%)", opacity: 0 }}
          transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1], opacity: { delay: 0.35, duration: 0.45 } }}
          aria-hidden
        />
      )}
    </AnimatePresence>
  );
}

function Toasts() {
  const { toasts, dismissToast } = useStore();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          <span style={{ flex: 1 }}>{t.message}</span>
          <button className="icon-btn" aria-label="Dismiss" onClick={() => dismissToast(t.id)}>
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

/**
 * Shared application frame. Every page renders inside it, so the sidebar,
 * top bar, theme and rounded-canvas language are identical everywhere.
 */
export function AppFrame({ children }: { children: ReactNode }) {
  const path = usePathname();
  const home = path === "/";
  return (
    <Shell home={home}>
      {children}
    </Shell>
  );
}

function Shell({
  children,
  railExtra,
  home = false,
  topBar = true,
}: {
  children: ReactNode;
  railExtra?: ReactNode;
  home?: boolean;
  topBar?: boolean;
}) {
  return (
    <div className="app">
      <div className="canvas canvas--page">
        <aside className="rail">
          <Sidebar />
          {railExtra}
        </aside>
        <main className="main" id="main">
          {!home && topBar && <TopBar />}
          {children}
        </main>
      </div>
      <ModeWipe />
      <Toasts />
    </div>
  );
}

/** Standard page header panel: giant display title in the theme colour. */
export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <motion.header
      className="panel"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
    >
      <h1 className="page-title display">{title}</h1>
      {sub && <p className="page-sub">{sub}</p>}
      {children}
    </motion.header>
  );
}
