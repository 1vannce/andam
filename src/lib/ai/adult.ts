import { z } from "zod";

// Every action that asks the built-in AI needs this in its input, checked before it takes a
// turn. The yes comes from the tick in src/components/ai-age-check.tsx.
export const NOT_ADULT = "Tick the box that says you are 18 or older first.";
export const adultSchema = z.literal(true, NOT_ADULT);
