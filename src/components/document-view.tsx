import { plainText, typedMath, type Align, type Block, type Run } from "@/lib/document";
import { formulaKey, formulaSvg, type Formulas } from "@/lib/formulas";
import { cn } from "@/lib/utils";
import { Paper } from "./paper";
import { Say } from "./say";

// Shows saved work on the page, from the same blocks that the Word and PDF files use.
// `formulas` are drawn on the server by src/lib/draw-formulas.ts.
export function DocumentView({ blocks, formulas = {} }: { blocks: Block[]; formulas?: Formulas }) {
  return (
    <Paper className="space-y-4 leading-relaxed break-words">
      <Blocks blocks={blocks} formulas={formulas} />
    </Paper>
  );
}

type Drawn = { formulas: Formulas };

const Blocks = ({ blocks, formulas }: { blocks: Block[] } & Drawn) =>
  blocks.map((block, i) => <BlockView key={i} block={block} formulas={formulas} />);

const ALIGN: Record<Align, string> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};

function BlockView({ block, formulas }: { block: Block } & Drawn) {
  switch (block.type) {
    case "heading": {
      // The page's own title is the only h1.
      const Heading = `h${Math.min(block.level + 1, 6)}` as "h2";
      return (
        <Heading
          className={cn(
            "pt-2 font-semibold",
            block.level === 1 ? "text-2xl" : block.level === 2 ? "text-xl" : "text-base",
          )}
        >
          <Text runs={block.runs} formulas={formulas} />
        </Heading>
      );
    }
    case "paragraph":
      return (
        // An empty one is a tick box with no words yet.
        <p className="whitespace-pre-line empty:h-[1lh]">
          <Text runs={block.runs} formulas={formulas} />
        </p>
      );
    case "list": {
      const List = block.ordered ? "ol" : "ul";
      return (
        <List className={cn("space-y-2 pl-6", block.ordered ? "list-decimal" : "list-disc")}>
          {block.items.map((item, i) => (
            <li
              key={i}
              value={block.ordered ? parseInt(item.label) : undefined}
              // The browser writes "1." by itself. Any other form, such as "1)", is given.
              style={
                block.ordered && item.label !== `${parseInt(item.label)}.`
                  ? { listStyleType: `"${item.label} "` }
                  : undefined
              }
              // A tick box takes the place of a dot, and comes after a number.
              className={cn(
                "space-y-2",
                item.ticked !== undefined && !block.ordered && "-ml-6 list-none",
              )}
            >
              {item.ticked === undefined ? (
                <Blocks blocks={item.blocks} formulas={formulas} />
              ) : (
                <div className="relative space-y-2 pl-8">
                  <Ticked ticked={item.ticked} />
                  <Blocks blocks={item.blocks} formulas={formulas} />
                </div>
              )}
            </li>
          ))}
        </List>
      );
    }
    case "table":
      return (
        // A wide table scrolls by itself, so the page does not.
        <div
          role="region"
          aria-label="Table"
          tabIndex={0}
          className="overflow-x-auto rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <table className="w-full border-collapse break-normal">
            {block.header && (
              <thead>
                <tr>
                  {block.header.map((cell, x) => (
                    <th
                      key={x}
                      scope="col"
                      className={cn(
                        "border border-input bg-muted px-3 py-2 align-top font-semibold whitespace-pre-line",
                        ALIGN[block.align[x] ?? "left"],
                      )}
                    >
                      <Text runs={cell} formulas={formulas} />
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {block.rows.map((row, y) => (
                <tr key={y}>
                  {row.map((cell, x) => (
                    <td
                      key={x}
                      className={cn(
                        "min-w-24 py-2 align-top whitespace-pre-line",
                        block.borders ? "border border-input px-3" : "pr-4",
                        ALIGN[block.align[x] ?? "left"],
                      )}
                    >
                      <Text runs={cell} formulas={formulas} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "quote":
      return (
        <blockquote className="space-y-3 border-l-4 border-border pl-4">
          <Blocks blocks={block.blocks} formulas={formulas} />
        </blockquote>
      );
    case "code":
      return <p className="font-mono text-sm whitespace-pre-wrap">{block.text}</p>;
    case "rule":
      return <hr className="border-input" />;
    case "photo":
      return (
        <figure className="space-y-2 text-center">
          {/* An uploaded file opens through a short private link, which next/image cannot load. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/files/${block.fileId}`}
            alt={plainText(block.caption) || "Your photo"}
            loading="lazy"
            className="mx-auto max-h-[70dvh] max-w-full rounded-md"
          />
          {block.caption.length > 0 && (
            <figcaption>
              <Text runs={block.caption} formulas={formulas} />
            </figcaption>
          )}
        </figure>
      );
  }
}

// A tick box on paper, only to look at: ink, as in the Word and PDF files. The one that
// takes a tap is src/components/tick-box.tsx. It is as tall as a line of text.
const Ticked = ({ ticked }: { ticked: boolean }) => (
  <span className="absolute top-0 left-0 flex h-[1lh] items-center">
    <svg
      aria-hidden
      viewBox="0 0 20 20"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x={2} y={2} width={16} height={16} rx={4} />
      {ticked && <path d="M6 10.5l3 3 5.5-6.5" />}
    </svg>
    {/* Copied text says which are done, as in a file. The words are for a screen reader. */}
    <span aria-hidden className="sr-only">
      {ticked ? "☑ " : "☐ "}
    </span>
    <span className="sr-only select-none">
      <Say k={ticked ? "note.tick" : "note.noTick"} />
    </span>
  </span>
);

// One line of runs, with its formulas drawn. Also used for a flashcard's side.
export const Text = ({ runs, formulas }: { runs: Run[] } & Drawn) =>
  runs.map((run, i) => {
    if (run.math) {
      const formula = formulas[formulaKey(run)];
      if (!formula) {
        return (
          <code key={i} className="font-mono">
            {typedMath(run)}
          </code>
        );
      }
      return (
        <span
          key={i}
          role="img"
          aria-label={run.text}
          // Tailwind makes every svg a block. A formula sits in the line.
          className={cn(
            "[&>svg]:inline",
            run.math === "display" && "my-1 block overflow-x-auto overflow-y-hidden py-1 text-center",
          )}
          // Built from MathJax's shapes, each checked in src/lib/formulas.ts.
          dangerouslySetInnerHTML={{ __html: formulaSvg(formula) }}
        />
      );
    }
    const className = cn(
      run.bold && "font-semibold",
      run.italic && "italic",
      run.strike && "line-through",
      run.code && "font-mono",
      // Saved work does not keep which kind a blank is. Yellow, as in the Word and PDF files.
      run.blank &&
        "rounded-sm bg-blank-file box-decoration-clone px-1 font-semibold text-foreground outline-1 outline-blank-file-line outline-dashed",
    );
    const Tag = run.blank ? "mark" : run.sub ? "sub" : run.sup ? "sup" : "span";
    return (
      <Tag key={i} className={className || undefined}>
        {run.text}
      </Tag>
    );
  });
