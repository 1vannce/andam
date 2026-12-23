import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgPolicy,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { authUid, authUsers, authenticatedRole } from "drizzle-orm/supabase";
import { LANGUAGES, MODES, TASK_STATUSES, THEMES } from "../lib/choices";
import { SUBJECT_COLORS } from "../lib/subject-colors";
import type { Meeting } from "../lib/study-load";
import type { StoredSection, TemplateSection } from "../lib/template-sections";

// Client files import these from src/lib/choices.ts, without Drizzle.
export { LANGUAGES, MODES, TASK_STATUSES, THEMES };
// "work" is finished text the user saved. "file" is an upload in Storage, or a link to a
// file in the user's own Google Drive.
export const ITEM_KINDS = ["work", "file"] as const;

// Template parts may still be in the old shape. Read them with `readSections`.
export type { StoredSection, TemplateSection } from "../lib/template-sections";

const ownerId = () =>
  uuid("owner_id")
    .notNull()
    .references(() => authUsers.id, { onDelete: "cascade" });

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

// Anyone with a Google account can sign in to Supabase Auth and call the database's API
// directly, past the app and its allowlist. Only the app adds a profile, after that check, so
// saving anything needs one, as the uploads bucket does.
const letIn = sql`exists (select 1 from "public"."profiles" where "profiles"."owner_id" = ${authUid})`;

// Row level security: a signed-in user reaches only rows they own, for every operation, and
// adds or changes them only with a profile.
const ownerPolicies = (table: string, owner: AnyPgColumn) => {
  const owns = sql`${owner} = ${authUid}`;
  // The rules of `profiles` cannot read `profiles`. Nobody has the grant to add one.
  const saves = table === "profiles" ? owns : sql`${owns} and ${letIn}`;
  const to = authenticatedRole;
  return [
    pgPolicy(`${table}_select_own`, { for: "select", to, using: owns }),
    pgPolicy(`${table}_insert_own`, { for: "insert", to, withCheck: saves }),
    pgPolicy(`${table}_update_own`, {
      for: "update",
      to,
      using: owns,
      withCheck: saves,
    }),
    pgPolicy(`${table}_delete_own`, { for: "delete", to, using: owns }),
  ];
};

// The `enum` option on a text column only exists in TypeScript. This makes the database check it too.
const oneOf = (name: string, column: AnyPgColumn, values: readonly string[]) =>
  check(name, sql`${column} in (${sql.raw(values.map((v) => `'${v}'`).join(", "))})`);

// Saved details, such as a name or a course: label to value. See src/lib/saved-details.ts.
const details = () => jsonb("details").$type<Record<string, string>>().notNull().default({});
const detailsAreAnObject = (table: string, column: AnyPgColumn) =>
  check(`${table}_details_object`, sql`jsonb_typeof(${column}) = 'object'`);

export const profiles = pgTable(
  "profiles",
  {
    ownerId: ownerId().primaryKey(),
    name: text("name"),
    theme: text("theme", { enum: THEMES }).notNull().default("black-and-white"),
    mode: text("mode", { enum: MODES }).notNull().default("system"),
    // App text shows in `language`. The AI also mixes in `languageMix` when it is set.
    language: text("language", { enum: LANGUAGES }).notNull().default("en"),
    languageMix: text("language_mix", { enum: LANGUAGES }),
    // On: a few friendly lines stay in Bisaya, as in "Andam na!". Off: plain text in `language`.
    bisayaTouches: boolean("bisaya_touches").notNull().default(true),
    welcomeMessage: text("welcome_message"),
    // The course the user picked: the ID of a course pack, or "other" with the name they
    // typed. Empty until they pick, and for accounts from before there was a picker.
    course: text("course"),
    courseName: text("course_name"),
    // When they asked for a pack for the course they typed. Counted with `npm run courses`.
    packRequestedAt: timestamp("pack_requested_at", { withTimezone: true }),
    // Used in every Space, unless the Space has its own.
    details: details(),
    ...timestamps,
  },
  (t) => [
    oneOf("profiles_theme_allowed", t.theme, THEMES),
    oneOf("profiles_mode_allowed", t.mode, MODES),
    oneOf("profiles_language_allowed", t.language, LANGUAGES),
    // Null passes a check, so no mix is allowed.
    oneOf("profiles_language_mix_allowed", t.languageMix, LANGUAGES),
    check(
      "profiles_language_mix_differs",
      sql`${t.languageMix} is distinct from ${t.language}`,
    ),
    detailsAreAnObject("profiles", t.details),
    ...ownerPolicies("profiles", t.ownerId),
  ],
);

export const spaces = pgTable(
  "spaces",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: ownerId(),
    name: text("name").notNull(),
    // A subject now. Can be a class or a client later.
    kind: text("kind").notNull().default("subject"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    // Takes the place of the same label in the profile, for work in this Space.
    details: details(),
    // One of SUBJECT_COLORS (src/lib/subject-colors.ts), or none.
    color: text("color", { enum: SUBJECT_COLORS }),
    // When the class meets, as read from the study load: see src/lib/study-load.ts.
    schedule: jsonb("schedule").$type<Meeting[]>(),
    ...timestamps,
  },
  (t) => [
    index("spaces_owner_id_idx").on(t.ownerId),
    oneOf("spaces_color_allowed", t.color, SUBJECT_COLORS),
    check(
      "spaces_schedule_array",
      sql`${t.schedule} is null or (jsonb_typeof(${t.schedule}) = 'array' and jsonb_array_length(${t.schedule}) <= 4)`,
    ),
    detailsAreAnObject("spaces", t.details),
    // Lets tasks point at a space and its owner together.
    unique("spaces_id_owner_id_key").on(t.id, t.ownerId),
    ...ownerPolicies("spaces", t.ownerId),
  ],
);

export const templates = pgTable(
  "templates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: ownerId(),
    name: text("name").notNull(),
    kind: text("kind").notNull(),
    sections: jsonb("sections").$type<StoredSection[]>().notNull(),
    rules: jsonb("rules").$type<string[]>().notNull(),
    ...timestamps,
  },
  (t) => [
    index("templates_owner_id_idx").on(t.ownerId),
    ...ownerPolicies("templates", t.ownerId),
  ],
);

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: ownerId(),
    spaceId: uuid("space_id"),
    title: text("title").notNull(),
    dueDate: date("due_date"),
    status: text("status", { enum: TASK_STATUSES }).notNull().default("todo"),
    ...timestamps,
  },
  (t) => [
    index("tasks_owner_id_idx").on(t.ownerId),
    index("tasks_space_id_idx").on(t.spaceId),
    oneOf("tasks_status_allowed", t.status, TASK_STATUSES),
    // Foreign keys skip row level security, so the owner is part of the key:
    // a task can never point at another user's space.
    foreignKey({
      name: "tasks_space_owner_fk",
      columns: [t.spaceId, t.ownerId],
      foreignColumns: [spaces.id, spaces.ownerId],
    }).onDelete("cascade"),
    ...ownerPolicies("tasks", t.ownerId),
  ],
);

export const items = pgTable(
  "items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: ownerId(),
    spaceId: uuid("space_id"),
    kind: text("kind", { enum: ITEM_KINDS }).notNull(),
    title: text("title").notNull(),
    content: jsonb("content").$type<Record<string, unknown>>().notNull().default({}),
    // Where the file is in the "uploads" bucket. See drizzle/0004_uploads.sql.
    filePath: text("file_path").unique("items_file_path_key"),
    // Or the ID of a file in the user's Google Drive, which stays there. Its type is in
    // `content`, as `readDriveType` in src/lib/drive-types.ts reads it.
    driveId: text("drive_id"),
    // For the Exam review page: the exam topics this work helps with, by their IDs in
    // seed/packs/, and whether it is one of the user's best.
    reviewTopics: text("review_topics").array().notNull().default(sql`'{}'::text[]`),
    inPortfolio: boolean("in_portfolio").notNull().default(false),
    ...timestamps,
  },
  (t) => [
    index("items_owner_id_idx").on(t.ownerId),
    index("items_space_id_idx").on(t.spaceId),
    oneOf("items_kind_allowed", t.kind, ITEM_KINDS),
    // One of the two for a file, never both, and none for other items.
    check(
      "items_file_has_one_place",
      sql`num_nonnulls(${t.filePath}, ${t.driveId}) = (case when ${t.kind} = 'file' then 1 else 0 end)`,
    ),
    // It goes into an address, so only what Google's IDs are made of.
    check("items_drive_id_allowed", sql`${t.driveId} ~ '^[A-Za-z0-9_-]{1,200}$'`),
    // Lets a study set point at an item and its owner together.
    unique("items_id_owner_id_key").on(t.id, t.ownerId),
    // The same Drive file is in a Space once.
    unique("items_space_id_drive_id_key").on(t.spaceId, t.driveId),
    check(
      "items_file_path_own_folder",
      sql`starts_with(${t.filePath}, ${t.ownerId}::text || '/')`,
    ),
    // The owner is part of the key for the same reason as in `tasks`. Unlike tasks,
    // items stop their space from being deleted: a cascade would remove the rows and
    // leave their files in Storage, where nothing points at them.
    foreignKey({
      name: "items_space_owner_fk",
      columns: [t.spaceId, t.ownerId],
      foreignColumns: [spaces.id, spaces.ownerId],
    }),
    ...ownerPolicies("items", t.ownerId),
  ],
);

// What the user studies together, such as for one exam: notes, files, flashcards and quizzes
// from any subject. A set only points at them.
export const studySets = pgTable(
  "study_sets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: ownerId(),
    spaceId: uuid("space_id"),
    title: text("title").notNull(),
    examDate: date("exam_date"),
    ...timestamps,
  },
  (t) => [
    index("study_sets_owner_id_idx").on(t.ownerId),
    index("study_sets_space_id_idx").on(t.spaceId),
    // Lets its items point at a set and its owner together.
    unique("study_sets_id_owner_id_key").on(t.id, t.ownerId),
    foreignKey({
      name: "study_sets_space_owner_fk",
      columns: [t.spaceId, t.ownerId],
      foreignColumns: [spaces.id, spaces.ownerId],
    }).onDelete("cascade"),
    ...ownerPolicies("study_sets", t.ownerId),
  ],
);

// One thing in a set. Deleting the set or the thing takes away only this link. The owner is
// part of both keys, as in `tasks`, so a set can never hold another person's item.
export const studySetItems = pgTable(
  "study_set_items",
  {
    ownerId: ownerId(),
    setId: uuid("set_id").notNull(),
    itemId: uuid("item_id").notNull(),
    position: integer("position").notNull(),
    ...timestamps,
  },
  (t) => [
    primaryKey({ name: "study_set_items_pk", columns: [t.setId, t.itemId] }),
    index("study_set_items_owner_id_idx").on(t.ownerId),
    index("study_set_items_item_id_idx").on(t.itemId),
    foreignKey({
      name: "study_set_items_set_owner_fk",
      columns: [t.setId, t.ownerId],
      foreignColumns: [studySets.id, studySets.ownerId],
    }).onDelete("cascade"),
    foreignKey({
      name: "study_set_items_item_owner_fk",
      columns: [t.itemId, t.ownerId],
      foreignColumns: [items.id, items.ownerId],
    }).onDelete("cascade"),
    ...ownerPolicies("study_set_items", t.ownerId),
  ],
);

// What an answer of the built-in AI was for. Counted with `npm run ai-use`.
export const AI_ACTIONS = ["draft", "format", "flashcards", "quiz"] as const;
export type AiAction = (typeof AI_ACTIONS)[number];
// Empty for answers from before it was kept.
const aiAction = () => text("action", { enum: AI_ACTIONS });

// One row for each answer the built-in AI gave, to keep to the daily limit in
// ./ai-turns.ts. Users may only read their own rows. The app adds and gives back a turn as
// the database owner, so nobody can add turns past it, or take back a used one.
export const aiRequests = pgTable(
  "ai_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: ownerId(),
    action: aiAction(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("ai_requests_owner_id_created_at_idx").on(t.ownerId, t.createdAt),
    oneOf("ai_requests_action_allowed", t.action, AI_ACTIONS),
    pgPolicy("ai_requests_select_own", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.ownerId} = ${authUid}`,
    }),
  ],
);

// The times of answers given to accounts that are deleted now, and what each was for, with nothing about whose they
// were, so deleting an account does not give the app's daily total back. No policies and no
// grants.
export const aiPastRequests = pgTable(
  "ai_past_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    action: aiAction(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (t) => [oneOf("ai_past_requests_action_allowed", t.action, AI_ACTIONS)],
).enableRLS();

// Data waiting for someone who has not signed in yet, found by email.
// No policies and no grants: only the server's own connection can reach it.
export const starterData = pgTable(
  "starter_data",
  {
    email: text("email").primaryKey(),
    data: jsonb("data").notNull(),
    claimedBy: uuid("claimed_by").references(() => authUsers.id, {
      onDelete: "set null",
    }),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    check("starter_data_email_normalized", sql`${t.email} = lower(btrim(${t.email}))`),
  ],
).enableRLS();

// Lets people in who are not in ALLOWED_EMAILS, one seat each. Made with `npm run invite`.
// Like `starter_data`: no policies and no grants, so only the server's own connection
// can reach either table, and nobody can read a code or give themselves a seat.
export const inviteCodes = pgTable(
  "invite_codes",
  {
    // In the form that `normalizeCode` in ./invites.ts gives.
    code: text("code").primaryKey(),
    // 0 closes the code. People who already joined stay in.
    seats: integer("seats").notNull(),
    // The ID of the course pack its people start with. Without one, they pick.
    course: text("course"),
    ...timestamps,
  },
  (t) => [
    check("invite_codes_code_normalized", sql`${t.code} ~ '^[A-Z0-9]+$'`),
    check("invite_codes_seats_allowed", sql`${t.seats} >= 0`),
  ],
).enableRLS();

// Who joined with a code. A row here lets its user in, so deleting it shuts them out.
export const inviteUses = pgTable(
  "invite_uses",
  {
    ownerId: ownerId().primaryKey(),
    code: text("code")
      .notNull()
      .references(() => inviteCodes.code),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("invite_uses_code_idx").on(t.code)],
).enableRLS();

// People who signed in with no email on the list and no invite code, while open sign-up is on.
// `letInAt` is empty for someone still waiting. Like `invite_codes`: no policies and no
// grants. See src/db/open-places.ts.
export const openPlaces = pgTable(
  "open_places",
  {
    ownerId: ownerId().primaryKey(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    letInAt: timestamp("let_in_at", { withTimezone: true }),
    // Set by hand for someone the owner removed (docs/setup.md), so they cannot join again.
    blocked: boolean("blocked").notNull().default(false),
  },
  (t) => [index("open_places_waiting_idx").on(t.createdAt).where(sql`${t.letInAt} is null and not ${t.blocked}`)],
).enableRLS();

// How much space a person's uploads may take, when it is not the usual 30 MB. Set with
// `npm run limit`. Like `invite_codes`: no policies and no grants. A user gets only their own
// limit, from the function `upload_limit` in drizzle/0015_upload_limits.sql.
export const uploadLimits = pgTable(
  "upload_limits",
  {
    ownerId: ownerId().primaryKey(),
    maxBytes: bigint("max_bytes", { mode: "number" }).notNull(),
    ...timestamps,
  },
  (t) => [check("upload_limits_max_bytes_allowed", sql`${t.maxBytes} >= 0`)],
).enableRLS();

// Formats a user shares with classmates by a code, as they were when shared. Only what a
// format is: never saved details, files, work, or who shared it. Others get them only
// through ./class-packs.ts, by the whole code. A pack never changes, only its count of
// people who joined, so there is no update policy.
export const classPacks = pgTable(
  "class_packs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: ownerId(),
    // In the form that `normalizeCode` in ./invites.ts gives.
    code: text("code").notNull().unique("class_packs_code_key"),
    name: text("name").notNull(),
    formats: jsonb("formats").$type<SharedFormat[]>().notNull(),
    joined: integer("joined").notNull().default(0),
    ...timestamps,
  },
  (t) => {
    const owns = sql`${t.ownerId} = ${authUid}`;
    const to = authenticatedRole;
    return [
      index("class_packs_owner_id_idx").on(t.ownerId),
      check("class_packs_code_normalized", sql`${t.code} ~ '^[A-Z0-9]{10}$'`),
      check(
        "class_packs_formats_array",
        sql`jsonb_typeof(${t.formats}) = 'array' and jsonb_array_length(${t.formats}) between 1 and 20`,
      ),
      pgPolicy("class_packs_select_own", { for: "select", to, using: owns }),
      pgPolicy("class_packs_insert_own", {
        for: "insert",
        to,
        withCheck: sql`${owns} and ${letIn}`,
      }),
      pgPolicy("class_packs_delete_own", { for: "delete", to, using: owns }),
    ];
  },
);
export type SharedFormat = { name: string; sections: TemplateSection[]; rules: string[] };
