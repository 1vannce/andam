"use client";

import { useEffect } from "react";
import { clearDrafts } from "@/lib/device-store";

// The server signed this account out, so its drafts must go too.
export function ClearDrafts() {
  useEffect(() => clearDrafts(), []);
  return null;
}
