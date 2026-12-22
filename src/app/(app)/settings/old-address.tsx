"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Saved details were a part of this page, at /settings#saved-details. Only the browser
// sees what is after the #, so an old link is sent on from here.
export function OldAddress() {
  const router = useRouter();
  useEffect(() => {
    if (window.location.hash === "#saved-details") router.replace("/settings/details");
  }, [router]);
  return null;
}
