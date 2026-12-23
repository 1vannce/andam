-- Three rules of the lab worksheet that an AI cannot use, taken out of the starting format in
-- PR 95. Accounts from before still have a copy of them, and the seed never changes a format
-- a user already has. Only a rule that is the same word for word goes. The rest stay, in
-- their order. A format the user made from a copy is theirs, so it is not changed.
UPDATE "templates" SET "rules" = (
  SELECT coalesce(jsonb_agg("rule" ORDER BY "place"), '[]'::jsonb)
  FROM jsonb_array_elements("templates"."rules") WITH ORDINALITY AS "r" ("rule", "place")
  WHERE "rule" NOT IN (
    to_jsonb('Word file (.docx), A4 or short bond paper.'::text),
    to_jsonb('It is printed, the activity is done at home, and it is turned in with documentation.'::text),
    to_jsonb('Run "unslop" on the text (an editing pass that removes AI-sounding writing).'::text)
  )
)
WHERE "kind" = 'lab-worksheet' AND jsonb_typeof("rules") = 'array' AND "rules" ?| array[
  'Word file (.docx), A4 or short bond paper.',
  'It is printed, the activity is done at home, and it is turned in with documentation.',
  'Run "unslop" on the text (an editing pass that removes AI-sounding writing).'
];
