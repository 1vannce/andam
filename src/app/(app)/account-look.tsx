"use client";

import { useEffect, useRef } from "react";
import { showLook, type Look } from "@/lib/look";

// This device may hold an older look than the account, after a change on another
// device. Catches up once per page load. Settings shows every later change itself.
export function AccountLook({ look }: { look: Look }) {
  const atLoad = useRef(look);
  useEffect(() => showLook(atLoad.current), []);
  return null;
}
