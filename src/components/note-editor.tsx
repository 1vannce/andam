"use client";

import type { EditorView } from "@codemirror/view";
import {
  LinkIcon,
  ListBulletsIcon,
  ListChecksIcon,
  MathOperationsIcon,
  QuotesIcon,
  TextBIcon,
  TextHIcon,
  TextItalicIcon,
} from "@phosphor-icons/react/ssr";
import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { FULL_SCREEN, FULL_SCREEN_BAR, FullScreenButton } from "@/components/full-screen";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { NoteMark } from "@/lib/note-marks";
import type { PlainKey } from "@/lib/text";
import { useFullScreen } from "@/lib/use-full-screen";
import { useKeyboard } from "@/lib/use-keyboard";
import { useReady } from "@/lib/use-ready";
import { useText } from "@/lib/use-text";
import { cn } from "@/lib/utils";

const TOOLS: { mark: NoteMark; label: PlainKey; Icon: typeof LinkIcon }[] = [
  { mark: "bold", label: "note.bold", Icon: TextBIcon },
  { mark: "italic", label: "note.italic", Icon: TextItalicIcon },
  { mark: "heading", label: "note.heading", Icon: TextHIcon },
  { mark: "list", label: "note.list", Icon: ListBulletsIcon },
  { mark: "checklist", label: "note.checklist", Icon: ListChecksIcon },
  { mark: "quote", label: "note.quote", Icon: QuotesIcon },
  { mark: "link", label: "note.link", Icon: LinkIcon },
  { mark: "math", label: "note.math", Icon: MathOperationsIcon },
];

type Editor = { view: EditorView; press: (mark: NoteMark) => void };

// Where a note is typed, with the buttons above it (src/lib/note-editor.ts). `value` is
// read when the box opens. After that the box has its own text and tells it to `onChange`.
// Until the editor has loaded, or when it cannot, the note is a plain text box.
export function NoteEditor({
  label,
  hintId,
  value,
  busy = false,
  onChange,
}: {
  label: ReactNode;
  hintId?: string;
  value: string;
  // While it is being saved. Text typed then would be lost.
  busy?: boolean;
  onChange: (text: string) => void;
}) {
  const [editor, setEditor] = useState<Editor>();
  const [typing, setTyping] = useState(false);
  const all = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const plain = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const t = useText();
  const ready = useReady();
  // On a phone, the buttons sit on top of the keyboard while the note is typed.
  const keyboard = useKeyboard();
  const edge = typing ? keyboard : null;
  const fullScreen = useFullScreen("note", all);

  const changed = useEffectEvent(onChange);
  const open = useEffectEvent((load: typeof import("@/lib/note-editor")) => {
    if (!host.current) return undefined;
    // Typing may have started in the plain box.
    const box = plain.current;
    const cursor = document.activeElement === box ? box?.selectionStart : undefined;
    const view = load.openNoteEditor({
      parent: host.current,
      text: value,
      example: t("note.example"),
      tickLabel: t("note.tick"),
      attributes: {
        "aria-labelledby": `${id}-label`,
        ...(hintId && { "aria-describedby": hintId }),
      },
      onChange: (text) => changed(text),
    });
    if (cursor !== undefined) {
      view.focus();
      view.dispatch({ selection: { anchor: Math.min(cursor, view.state.doc.length) } });
    }
    // Takes the plain box away at once. Left for React's next turn, a tap or a key could
    // still land in it, and what was typed would go with the box.
    flushSync(() =>
      setEditor({
        view,
        press(mark) {
          load.pressMark(mark)(view);
          view.focus();
        },
      }),
    );
    return view;
  });

  useEffect(() => {
    let left = false;
    let view: EditorView | undefined;
    import("@/lib/note-editor").then(
      (load) => {
        if (!left) view = open(load);
      },
      // The plain text box stays.
      () => {},
    );
    return () => {
      left = true;
      view?.destroy();
      setEditor(undefined);
      setTyping(false);
    };
  }, []);

  // The line being typed stays in sight.
  useEffect(() => {
    if (editor?.view.hasFocus) editor.view.dispatch({ scrollIntoView: true });
  }, [editor, fullScreen.on]);

  return (
    <div
      ref={all}
      className={fullScreen.on ? cn(FULL_SCREEN, "[--note-height:calc(100dvh-10rem)]") : "space-y-2"}
    >
      <div
        className={cn(
          "flex items-center justify-between gap-4",
          fullScreen.on && cn(FULL_SCREEN_BAR, "z-20"),
        )}
      >
        <label
          id={`${id}-label`}
          htmlFor={`${id}-plain`}
          className="font-semibold"
          onClick={() => editor?.view.focus()}
        >
          {label}
        </label>
        <FullScreenButton on={fullScreen.on} disabled={busy} onClick={fullScreen.toggle} />
      </div>
      <div
        inert={busy}
        className="rounded-lg border border-input bg-card focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50"
        onFocus={() => setTyping(true)}
        onBlur={() => setTyping(false)}
      >
        {/* Keeps its height while the buttons are down at the keyboard. */}
        {/* Zoomed in, the bar of full screen can have two rows, so this one does not stay. */}
        <div className={cn("sticky z-10 h-13 max-[20rem]:static", fullScreen.on ? "top-16" : "top-0")}>
          <div
            role="group"
            aria-label={t("note.tools")}
            className={cn(
              "grid grid-cols-8 border-b border-border bg-card",
              edge === null
                ? "rounded-t-lg sm:flex"
                : "fixed inset-x-0 z-20 border-t",
              edge === "resized" && "bottom-0",
              edge === "moving" && "invisible",
              typeof edge === "number" && "-translate-y-full",
            )}
            style={typeof edge === "number" ? { top: edge } : undefined}
            // A tap must not take the cursor out of the note, which closes the keyboard.
            onMouseDown={(event) => event.preventDefault()}
          >
            {TOOLS.map(({ mark, label, Icon }) => (
              <Button
                key={mark}
                variant="ghost"
                aria-label={t(label)}
                title={t(label)}
                disabled={!editor}
                className="h-13 min-w-0 px-0 sm:w-13"
                onClick={() => editor?.press(mark)}
              >
                <Icon aria-hidden />
              </Button>
            ))}
          </div>
        </div>
        <div ref={host} className="leading-relaxed" />
        {!editor && (
          <Textarea
            id={`${id}-plain`}
            ref={plain}
            value={value}
            // Text typed before the page's script runs is never heard, so it would be lost.
            readOnly={!ready}
            onChange={(event) => onChange(event.target.value)}
            placeholder={t("note.example")}
            aria-describedby={hintId}
            className="min-h-(--note-height,25rem) rounded-t-none border-0 px-4 py-4 leading-relaxed focus-visible:ring-0 dark:bg-transparent"
          />
        )}
      </div>
    </div>
  );
}
