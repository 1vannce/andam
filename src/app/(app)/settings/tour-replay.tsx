"use client";

import { useRouter } from "next/navigation";
import { Say } from "@/components/say";
import { Button } from "@/components/ui/button";
import { read, store, tourKey, useStored } from "@/lib/device-store";
import {
  TOUR_PAGES,
  TOUR_PATHS,
  readTour,
  replayAll,
  replayPage,
  tourStatus,
  writeTour,
  type TourPage,
} from "@/lib/tour";
import { useText } from "@/lib/use-text";

// Each page's tour, to show again. The page opens and its tour starts there.
export function TourReplay({ userId }: { userId: string }) {
  const stored = useStored(tourKey(userId));
  const router = useRouter();
  const t = useText();
  const state = readTour(stored);

  const again = (page: TourPage) => {
    store(tourKey(userId), writeTour(replayPage(readTour(read(tourKey(userId))), page)));
    router.push(TOUR_PATHS[page]);
  };

  return (
    <div className="space-y-4">
      <ul className="border-t border-border">
        {TOUR_PAGES.map((page) => (
          <li
            key={page}
            className="flex items-center justify-between gap-3 border-b border-border py-2"
          >
            <span className="min-w-0">
              <span className="block font-semibold">
                <Say k={`tour.page.${page}`} />
              </span>
              {/* Known only in the browser. */}
              {stored !== undefined && (
                <span className="block text-sm text-muted-foreground">
                  <Say k={`tour.status.${tourStatus(state, page)}`} />
                </span>
              )}
            </span>
            <Button
              variant="outline"
              aria-label={t("tour.againNamed", t(`tour.page.${page}`))}
              onClick={() => again(page)}
            >
              <Say k="tour.again" />
            </Button>
          </li>
        ))}
      </ul>
      <Button
        variant="outline"
        onClick={() => {
          store(tourKey(userId), writeTour(replayAll()));
          router.push("/");
        }}
      >
        <Say k="tour.allAgain" />
      </Button>
    </div>
  );
}
