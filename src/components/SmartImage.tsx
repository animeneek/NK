"use client";
import { useEffect, useState } from "react";
import { Film } from "lucide-react";

/**
 * Lazy image that never breaks layout: if `src` is missing or fails to load it
 * renders the NK-themed fallback instead.
 */
export function SmartImage({
  src,
  alt,
  label,
  className,
  eager,
}: {
  src: string | null | undefined;
  alt: string;
  label?: string;
  className?: string;
  eager?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) {
    return (
      <div className="fallback-art" role="img" aria-label={alt}>
        <Film size={26} aria-hidden />
        {label ? <span>{label}</span> : null}
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={className}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={eager ? "high" : "auto"}
      onError={() => setFailed(true)}
    />
  );
}
