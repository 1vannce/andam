import { Say } from "@/components/say";
import { Bone, Skeleton } from "@/components/skeleton";
import { inMegabytes, isAlmostFull } from "@/lib/files";
import { getUploadSpace } from "@/lib/uploads";

const CARD = "space-y-3 rounded-xl border border-border bg-card p-4";

export const StorageMeterBones = () => (
  <Skeleton>
    <div className={CARD}>
      <Bone className="h-6 w-40" />
      <Bone className="h-2 w-full" />
      <Bone className="h-4 w-3/5" />
    </div>
  </Skeleton>
);

// How much of their storage the user's uploads take.
export async function StorageMeter() {
  const space = await getUploadSpace();
  const { used, limit } = space;
  const amounts: [string, string] = [inMegabytes(used), inMegabytes(limit)];
  return (
    <section className={CARD} aria-labelledby="storage-title">
      <h2 id="storage-title" className="text-xl font-semibold">
        <Say k="storage.title" />
      </h2>
      {/* The line under it says the same in words. */}
      <div aria-hidden className="h-2 overflow-hidden rounded-sm bg-muted forced-colors:border">
        <div
          className={`h-full ${isAlmostFull(space) ? "bg-destructive" : "bg-foreground"} forced-colors:bg-[CanvasText]`}
          style={{ width: `${limit > 0 ? Math.min(100, (used / limit) * 100) : 100}%` }}
        />
      </div>
      <p className="font-semibold">
        <Say k="storage.used" args={amounts} />
      </p>
      {used >= limit ? (
        <p className="text-destructive">
          <Say k="storage.full" />
        </p>
      ) : (
        isAlmostFull(space) && (
          <p className="text-destructive">
            <Say k="storage.almostFull" />
          </p>
        )
      )}
      <p className="text-sm text-muted-foreground">
        <Say k="storage.note" />
      </p>
    </section>
  );
}
