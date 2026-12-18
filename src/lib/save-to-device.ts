// Saves a file made in the browser, as a download.
export function saveToDevice(file: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Not at once, since some phones read the file a little later.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
