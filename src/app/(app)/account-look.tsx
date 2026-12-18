"use client";

import { useEffect, useRef } from "react";
import { showLanguage, showTouches, type Language } from "@/lib/language";
import { showLook, type Look } from "@/lib/look";

// This device may hold an older look, language or Bisaya touches than the account,
// after a change on another device. Catches up once per page load. Settings shows
// every later change itself.
export function AccountLook({
  look,
  language,
  bisayaTouches,
}: {
  look: Look;
  language: Language;
  bisayaTouches: boolean;
}) {
  const atLoad = useRef({ look, language, bisayaTouches });
  useEffect(() => {
    showLook(atLoad.current.look);
    showLanguage(atLoad.current.language);
    showTouches(atLoad.current.bisayaTouches);
  }, []);
  return null;
}
