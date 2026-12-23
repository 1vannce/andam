"use client";

import type { IconProps } from "@phosphor-icons/react";
import { FileIcon, GoogleDriveLogoIcon, ImageIcon } from "@phosphor-icons/react/ssr";
import { DeleteButton } from "@/components/delete-button";
import { Say } from "@/components/say";
import { FILE_TYPES, extensionOf } from "@/lib/files";
import { deleteFile } from "./actions";

// Tells a link to Google Drive, a photo and any other file apart. Also on Study.
export function FileKindIcon({
  title,
  driveId,
  ...props
}: { title: string; driveId: string | null } & IconProps) {
  const extension = extensionOf(title);
  const isImage = extension && FILE_TYPES[extension].startsWith("image/");
  const Icon = driveId ? GoogleDriveLogoIcon : isImage ? ImageIcon : FileIcon;
  return <Icon aria-hidden {...props} />;
}

export function FileRows({
  files,
}: {
  files: { id: string; title: string; driveId: string | null }[];
}) {
  return (
    <ul className="space-y-3">
      {files.map(({ id, title, driveId }) => (
        // A file is a paper, so its card has a dog-ear. Room is left for the fold.
        <li
          key={id}
          className="dog-ear flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-border bg-card py-2 pr-6 pl-3"
        >
          {/* Not a `Link`: this goes to Storage or Drive, and must not load before it is tapped. */}
          <a
            href={`/files/${id}`}
            target="_blank"
            rel="noopener"
            className="flex min-h-12 min-w-0 flex-1 basis-48 items-center gap-3 rounded-lg px-1 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
          >
            <FileKindIcon
              title={title}
              driveId={driveId}
              className="size-5 shrink-0 text-muted-foreground"
            />
            <span className="min-w-0 break-words">
              <span className="block font-semibold">{title}</span>
              {driveId && (
                <span className="block text-sm text-muted-foreground">
                  <Say k="drive.stays" />
                </span>
              )}
            </span>
          </a>
          <DeleteButton quiet name={title} action={() => deleteFile({ id })} />
        </li>
      ))}
    </ul>
  );
}
