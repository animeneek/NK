import Link from "next/link";
import { Home } from "lucide-react";

export default function NotFound() {
  return (
    <section className="panel" style={{ textAlign: "center", minHeight: "60vh", display: "grid", placeItems: "center", alignContent: "center" }}>
      <h1 className="notfound-code display" aria-label="404">
        4<span style={{ color: "var(--nk-accent)" }}>0</span>4
      </h1>
      <p className="page-sub">This scene was cut from the final edit</p>
      <p style={{ opacity: 0.85, maxWidth: "46ch", margin: "12px auto 22px", lineHeight: 1.6 }}>The page you’re looking for doesn’t exist, or the title ID isn’t valid.</p>
      <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
        <Link href="/" className="btn btn-light">
          <Home size={16} aria-hidden /> Back home
        </Link>
        <Link href="/browse" className="btn btn-ghost">
          Browse
        </Link>
      </div>
    </section>
  );
}
