"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Previous / Next for the phone row sheets.
 */
export function SheetStepButtons({ onPrevious, onNext }: { onPrevious: (() => void) | null; onNext: (() => void) | null }) {
  return (
    <>
      <Button type="button" variant="outline" className="px-4" disabled={!onPrevious} onClick={() => onPrevious?.()}>
        <ChevronLeft aria-hidden />
        Previous
      </Button>
      <Button type="button" variant="outline" className="px-4" disabled={!onNext} onClick={() => onNext?.()}>
        Next
        <ChevronRight aria-hidden />
      </Button>
    </>
  );
}
