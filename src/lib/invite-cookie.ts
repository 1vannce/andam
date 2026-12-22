// Holds a typed invite code while the user is on Google's page. Only the server reads it.
export const INVITE_COOKIE = "andam-invite";

export const INVITE_COOKIE_OPTIONS = {
  path: "/auth/callback",
  maxAge: 10 * 60,
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
} as const;
