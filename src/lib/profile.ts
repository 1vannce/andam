import "server-only";
import { cache } from "react";
import { queryAsUser } from "@/db";

// The signed-in user's own profile, read once per request.
export const getProfile = cache(() =>
  queryAsUser((tx) =>
    tx.query.profiles.findFirst({
      columns: { name: true, theme: true, mode: true, welcomeMessage: true },
    }),
  ),
);
