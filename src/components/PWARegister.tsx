"use client";

import { useEffect } from "react";

export function PWARegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    const basePath =
      process.env.NEXT_PUBLIC_NK_DESKTOP === "1" ? "/" : "/NK/";

    navigator.serviceWorker.register(`${basePath}sw.js`, {
      scope: basePath,
    }).catch((error) => {
      console.error("NK service worker registration failed:", error);
    });
  }, []);

  return null;
}
