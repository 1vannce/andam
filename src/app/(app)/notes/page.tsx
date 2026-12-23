import { redirect } from "next/navigation";

// Notes were a page of their own. They are on Study now, so an old link leads there.
export default function NotesPage() {
  redirect("/study");
}
