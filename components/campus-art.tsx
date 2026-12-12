import Image from "next/image";
import { cn } from "@/src/lib/utils";

/** The studio camera and campus share the Ink background of the broadcast plate. */
export function CampusArt({ className }: { className?: string }) {
  return (
    <Image
      src="/brand/campus.webp"
      alt=""
      width={1920}
      height={614}
      unoptimized
      className={cn("pointer-events-none h-auto w-full", className)}
    />
  );
}
