"use client";

import { useEffect } from "react";
import { useWording } from "@/lib/use-text";
import { say, type PlainKey } from "@/lib/text";

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

function problem({ type, validity }: Field): PlainKey {
  if (validity.valueMissing) {
    if (type === "checkbox") return "popup.box";
    return type === "file" ? "popup.file" : "popup.missing";
  }
  if (validity.typeMismatch) return "popup.type";
  if (validity.tooLong) return "popup.long";
  if (validity.patternMismatch) return "popup.pattern";
  // A half-typed date, or one past the limit.
  if (type === "date" && (validity.badInput || validity.rangeOverflow)) return "popup.date";
  return "popup.other";
}

// The browser's own form popups are in the browser's language. This gives them the
// app's, for every form in the page.
export function FormMessages() {
  const wording = useWording();

  useEffect(() => {
    // Fields that hold a message from here. A field with one stays invalid, so it is
    // taken off before the browser can check the field again.
    const marked = new Set<Field>();
    const clear = (field: Field) => {
      if (marked.delete(field)) field.setCustomValidity("");
    };
    const onInvalid = (event: Event) => {
      const field = event.target as Field;
      // A second try without a change still has the last message, maybe in another language.
      clear(field);
      if (field.validity.valid) return;
      field.setCustomValidity(say(wording, problem(field)));
      marked.add(field);
    };
    const onEdit = (event: Event) => clear(event.target as Field);
    // Before a submit, also by the Enter key, since code may have filled a field.
    const onClick = () => marked.forEach(clear);

    document.addEventListener("invalid", onInvalid, true);
    document.addEventListener("input", onEdit, true);
    document.addEventListener("change", onEdit, true);
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("invalid", onInvalid, true);
      document.removeEventListener("input", onEdit, true);
      document.removeEventListener("change", onEdit, true);
      document.removeEventListener("click", onClick, true);
      marked.forEach(clear);
    };
  }, [wording]);

  return null;
}
