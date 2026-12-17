// The postgres driver connects without encryption unless the URL asks for it, so ask.
// A local database with no SSL can opt out with sslmode=disable in its URL.
export function requireSsl(url: string): string {
  if (/[?&]sslmode=/.test(url)) return url;
  return `${url}${url.includes("?") ? "&" : "?"}sslmode=require`;
}
