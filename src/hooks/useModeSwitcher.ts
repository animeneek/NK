"use client";
import { usePathname, useRouter } from "next/navigation";
import { useCallback } from "react";
import { useStore } from "@/lib/store";
import type { Mode } from "@/types";

/**
 * Mode changes made by the user. If the current page is a single title (movie / series /
 * anime / watch) it belongs to the old mode, so we go home instead of leaving it on screen.
 */
export function useModeSwitcher() {
  const { mode, setMode } = useStore();
  const path = usePathname();
  const router = useRouter();
  const set = useCallback(
    (m: Mode) => {
      if (m === mode) return;
      setMode(m);
      if (/^\/(movie|tv|anime|title|watch)(\/|$)/.test(path)) router.push("/");
    },
    [mode, setMode, path, router],
  );
  const toggle = useCallback(() => set(mode === "movies" ? "anime" : "movies"), [mode, set]);
  return { mode, set, toggle };
}
