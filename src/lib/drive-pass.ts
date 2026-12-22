// Google's pass to the Drive files the user picked. It lasts about an hour and stays in this
// page's memory: it is never saved, and never sent to Andam's server. Apart from ./drive.ts,
// so sign-out can drop it without loading the rest.
let otherAccount = false;
let pass: { token: string; until: number } | undefined;

export const drivePass = () => (pass && pass.until > Date.now() ? pass.token : undefined);
export function keepDrivePass(token: string, seconds: number) {
  // A minute early, so it does not end halfway.
  otherAccount = false;
  pass = { token, until: Date.now() + (seconds - 60) * 1000 };
}
export function dropDrivePass() {
  pass = undefined;
}
// After a file was not found, which can mean that the wrong Google account was picked: the
// next tap lets the user pick another.
export function askForAccount() {
  pass = undefined;
  otherAccount = true;
}
export const drivePrompt = () => (otherAccount ? "select_account" : "");
