// Finds a part that sounds like something the student did, measured or was told, such as the
// materials of a lab report or an interview. An AI would have to make it up. It is a guess
// from words, mostly English ones, so it is only for a note: in a lesson plan the AI is right
// to write the materials and the procedure.

// In a heading, "Data" stands alone or names what was recorded, unlike "Data structures".
const OWN_HEADING =
  /\b(materials|apparatus|equipment|procedures?|steps|methods?|methodology|results?|findings|observations?|measurements?|experiences?|reflections?|interviews?(?! (questions?|guide|protocol|tool|instrument))|surveys?(?! (questions?|questionnaire|form|tool|instrument))|panayam|kagamitan|pamamaraan|obserbasyon|resulta|datos|repleksi?yon|data(?= (tables?|sheets?|collected|gathered|collection|for|from|on|of)\b|\W*$|\W+[^\w\s]))\b/i;

// The usual name of a chapter with the student's data, "Presentation, Analysis and
// Interpretation of Data", which the words below would leave to the AI.
const DATA_CHAPTER = /\bpresentation\b.*\bdata\b/i;

// The AI is right to write these from what the student gives it.
const THINKING =
  /\b(objectives?|aims?|purpose|introduction|background|theory|hypothes[ie]s|discussion|analysis|interpretation|explanation|evaluation|conclusions?|recommendations?|summary|abstract|references?|expected|target|intended|next)\b/i;

// In the directions, only words for a thing that really happened.
const HAPPENED = [
  /\binterview(s|ed|ees?)?\b(?! (questions?|guide))/i,
  /\b(survey results|respondents?)\b/i,
  /\b(i|we|you|was|were)( have| had)?( \w+ly)? (did|done|saw|heard|used|asked|observed|measured|recorded|counted|collected|gathered|interviewed)\b/i,
  /\b(observed|measured|recorded|collected|gathered|raw|experimental) (data|values?|results?|readings?|measurements?)\b/i,
  /\b(my|your|own|personal) (experiences?|observations?|measurements?|readings?|reflections?)\b/i,
];

export function soundsLikeOwnWork({ title, instructions }: { title: string; instructions: string }) {
  if (DATA_CHAPTER.test(title)) return true;
  // "Results and Discussion" is two things, and the first is the student's.
  const names = title.split(/\s+and\s+|[&,/]/i);
  if (names.some((name) => OWN_HEADING.test(name) && !THINKING.test(name))) return true;
  return !THINKING.test(title) && HAPPENED.some((words) => words.test(instructions));
}

// The parts of a draft that the AI still writes and that sounded like the student's own work
// when the AI found them. A part keeps its place in `sections` as its key, so its heading can
// change. A new part can get the key of a removed one, but shares none of its text.
export function ownWorkLeft<
  P extends { key: number; title: string; instructions: string; blank: string },
>(sections: { title: string; instructions: string }[], parts: P[]): P[] {
  return parts.filter(({ key, title, instructions, blank }) => {
    const found = sections[key];
    return (
      blank === "ai" &&
      found !== undefined &&
      soundsLikeOwnWork(found) &&
      (title === found.title || instructions === found.instructions)
    );
  });
}
