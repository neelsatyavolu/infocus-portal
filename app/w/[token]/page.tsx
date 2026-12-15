import "@/components/wrapped/wrapped.css";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { mainAppOrigin } from "@/src/lib/hosts";
import { WRAPPED_PATH } from "@/src/lib/wrapped";
import { WrappedSlideView } from "@/components/wrapped/wrapped-slide";
import { loadSharedWrapped } from "@/src/server/wrapped-share";

/**
 * A shared Wrapped: public, no sign-in (the signed token is the credential; middleware lets `/w/*`
 * through). Shows only the summary card. Never indexed.
 */

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const card = await loadSharedWrapped(token).catch(() => null);
  const origin = mainAppOrigin().replace(/\/+$/, "");
  const title = card ? `${card.firstName}'s InFocus Wrapped` : "InFocus Wrapped";
  const description = card ? `${card.archetype}. Semester 1 at InFocus, wrapped.` : "Semester 1 at InFocus, wrapped.";
  return {
    metadataBase: new URL(origin),
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, url: `${origin}/w/${token}`, siteName: "InFocus Portal", type: "website" },
    twitter: { card: "summary_large_image", title, description }
  };
}

export default async function SharedWrappedPage({ params }: Props) {
  const { token } = await params;
  const card = await loadSharedWrapped(token).catch(() => null);
  if (!card) notFound();
  return (
    <div className="wr-root" style={{ touchAction: "auto" }}>
      <div className="wr-card wr-theme-ink">
        <WrappedSlideView
          index={0}
          slide={{
            id: "shared",
            kind: "summary",
            theme: "ink",
            kicker: "SEMESTER 1 WRAPPED",
            name: card.firstName,
            archetype: card.archetype,
            asOf: card.asOf,
            headlines: card.headlines
          }}
          summaryActions={
            <div className="wr-actions wr-fade" style={{ ["--d" as string]: "900ms" }}>
              <a className="wr-btn wr-btn-primary" href={WRAPPED_PATH}>
                In the class? See yours
              </a>
            </div>
          }
        />
      </div>
    </div>
  );
}
