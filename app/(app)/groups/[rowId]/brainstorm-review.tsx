import type { ReactNode } from "react";
import { ExternalLink, FileText, ImageOff } from "lucide-react";
import { ScrollStrip } from "@/components/kit/layout";
import { PROOF_OF_CONTACT_SLOTS, type BrainstormProofView } from "@/src/lib/package-brainstorm";
import { cn } from "@/src/lib/utils";

// relative: the hidden "(opens in a new tab)" text would otherwise widen the page past the strip.
const FRAME = "relative flex min-w-0 flex-col overflow-hidden rounded-lg bg-well";
const LINK_FRAME = cn(
  FRAME,
  "transition-colors hover:bg-selected focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
);
/** Phones: a fixed-height strip tile. From sm: a portrait frame, so screenshots of texts fit uncropped. */
const PREVIEW = "relative block h-[clamp(14rem,60vw,22rem)] w-full sm:aspect-[3/4] sm:h-auto sm:max-h-[min(45vh,24rem)]";
const CAPTION = "flex min-w-0 items-center gap-2 px-3 py-2";
const LABEL = "shrink-0 text-[13px] font-medium leading-tight text-muted-foreground";

function Caption({
  label,
  name
}: {
  label: string;
  name?: string;
}) {
  return (
    <span className={CAPTION}>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={LABEL}>{label}</span>
        <span className="min-w-0 truncate text-[13px] text-subtle">{name ?? "Missing"}</span>
      </span>
      {name ? (
        <>
          <ExternalLink aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="sr-only">(opens in a new tab)</span>
        </>
      ) : null}
    </span>
  );
}

function MissingTile({ label, icon, text }: { label: string; icon: ReactNode; text: string }) {
  return (
    <div className={FRAME}>
      <span className={cn(PREVIEW, "grid place-items-center")}>
        <span className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
          {icon}
          {text}
        </span>
      </span>
      <Caption label={label} />
    </div>
  );
}

function docHost(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

/**
 * The four things a producer checks before approving Contact: three proof screenshots (shown
 * whole, never cropped) and the brainstorm doc. Each opens full size in a new tab; a missing one
 * says so in its slot. A swipe strip on phones, two columns from sm, one row of four from lg.
 */
export function BrainstormReview({ proofs, docUrl }: { proofs: BrainstormProofView[]; docUrl: string }) {
  return (
    <ScrollStrip
      aria-label="Brainstorm materials"
      itemWidth="85%"
      gridClassName="sm:grid-cols-2 lg:grid-cols-4"
      className="sm:gap-4"
    >
      {PROOF_OF_CONTACT_SLOTS.map((slot) => {
        const proof = proofs.find((item) => item.slot === slot);
        if (!proof) {
          return (
            <MissingTile
              key={slot}
              label={`Proof ${slot}`}
              icon={<ImageOff aria-hidden className="h-4 w-4" />}
              text="Not uploaded"
            />
          );
        }
        return (
          <a key={slot} href={proof.imageUrl} target="_blank" rel="noreferrer" title={proof.fileName} className={LINK_FRAME}>
            <span className={cn(PREVIEW, "bg-black")}>
              {/* The caption names the link, so the image itself is decorative here. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={proof.imageUrl} alt="" className="absolute inset-0 h-full w-full object-contain" />
            </span>
            <Caption label={`Proof ${slot}`} name={proof.fileName} />
          </a>
        );
      })}
      {docUrl ? (
        <a href={docUrl} target="_blank" rel="noreferrer" title={docUrl} className={LINK_FRAME}>
          <span className={cn(PREVIEW, "grid place-items-center")}>
            <span className="flex min-w-0 max-w-full flex-col items-center gap-2 px-4 text-center">
              <FileText aria-hidden className="h-8 w-8 text-muted-foreground" />
              <span className="text-sm font-medium text-foreground">Brainstorm doc</span>
              <span className="max-w-full truncate text-[13px] text-muted-foreground">{docHost(docUrl)}</span>
            </span>
          </span>
          <Caption label="Doc" name="Open Google Doc" />
        </a>
      ) : (
        <MissingTile label="Doc" icon={<FileText aria-hidden className="h-4 w-4" />} text="No Google Doc yet" />
      )}
    </ScrollStrip>
  );
}
