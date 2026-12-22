-- As in 0001_grants.sql: start from nothing. Here nothing is added back, so only the
-- database owner can reach these tables. A user who could read a code or add a row to
-- invite_uses could let people in.
REVOKE ALL ON TABLE "invite_codes", "invite_uses" FROM "anon", "authenticated", "service_role";
