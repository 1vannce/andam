import { plainText, type Align, type Block, type Run } from "@/lib/document";
import { cn } from "@/lib/utils";

// Shows saved work on the page, from the same blocks that the Word and PDF files use.
export function DocumentView({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-4 leading-relaxed break-words">
      <Blocks blocks={blocks} />
    </div>
  );
}

const Blocks = ({ blocks }: { blocks: Block[] }) =>
  blocks.map((block, i) => <BlockView key={i} block={block} />);

const ALIGN: Record<Align, string> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};

function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case "heading": {
      // The page's own title is the only h1.
      const Heading = `h${Math.min(block.level + 1, 6)}` as "h2";
      return (
        <Heading
          className={cn(
            "pt-2 font-semibold",
            block.level === 1 ? "text-2xl" : block.level === 2 ? "text-xl" : "text-lg",
          )}
        >
          <Text runs={block.runs} />
        </Heading>
      );
    }
    case "paragraph":
      return (
        <p className="whitespace-pre-line">
          <Text runs={block.runs} />
        </p>
      );
    case "list": {
      const List = block.ordered ? "ol" : "ul";
      return (
        <List className={cn("space-y-1.5 pl-7", block.ordered ? "list-decimal" : "list-disc")}>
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
              className="space-y-1.5"
            >
              <Blocks blocks={item.blocks} />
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
                      <Text runs={cell} />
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
                      <Text runs={cell} />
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
          <Blocks blocks={block.blocks} />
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
            className="mx-auto max-h-[70dvh] max-w-full rounded-lg"
          />
          {block.caption.length > 0 && (
            <figcaption>
              <Text runs={block.caption} />
            </figcaption>
          )}
        </figure>
      );
  }
}

const Text = ({ runs }: { runs: Run[] }) =>
  runs.map((run, i) => {
    const className = cn(
      run.bold && "font-semibold",
      run.italic && "italic",
      run.strike && "line-through",
      run.code && "font-mono text-[0.9em]",
      run.blank &&
        "rounded-sm bg-accent box-decoration-clone px-1 font-semibold text-accent-foreground outline-1 outline-input outline-dashed",
    );
    const Tag = run.blank ? "mark" : run.sub ? "sub" : run.sup ? "sup" : "span";
    return (
      <Tag key={i} className={className || undefined}>
        {run.text}
      </Tag>
    );
  });
