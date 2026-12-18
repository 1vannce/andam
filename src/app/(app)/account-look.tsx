"use client";

import { useEffect, useRef } from "react";
import { showLanguage, type Language } from "@/lib/language";
import { showLook, type Look } from "@/lib/look";

// This device may hold an older look or language than the account, after a change
// on another device. Catches up once per page load. Settings shows every later change itself.
export function AccountLook({ look, language }: { look: Look; language: Language }) {
  const atLoad = useRef({ look, language });
  useEffect(() => {
    showLook(atLoad.current.look);
    showLanguage(atLoad.current.language);
  }, []);
  return null;
}
