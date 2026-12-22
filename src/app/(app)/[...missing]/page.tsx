// An address with no page shows the 404 inside the app shell, so the menu stays. It does
// not call notFound(): while the page is built ahead, that drops the whole shell, and the
// scripts that set the look and language with it.
export { NotHere as default } from "@/components/not-here";
