import "server-only";
import { cache } from "react";
import { queryAsUser } from "@/db";

// How Home greets: "Ana" from "Ana Maria Cruz". Null when there is no name.
export const firstName = (name: string | null | undefined): string | null =>
  name?.trim().split(/\s+/)[0] || null;

// The signed-in user's own profile, read once per request.
export const getProfile = cache(() =>
  queryAsUser((tx) =>
    tx.query.profiles.findFirst({
      columns: {
        name: true,
        course: true,
        courseName: true,
        packRequestedAt: true,
        theme: true,
        mode: true,
        language: true,
        languageMix: true,
        bisayaTouches: true,
        welcomeMessage: true,
      },
    }),
  ),
);
