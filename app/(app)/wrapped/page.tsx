import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getRealSessionUser, getSessionUser } from "@/src/lib/auth";
import { mainAppOrigin } from "@/src/lib/hosts";
import { getPlatformRoleForEmail } from "@/src/lib/platform-admin";
import { canOpenWrapped, isWrappedReleased, WRAPPED_CLOSES_AT } from "@/src/lib/wrapped";
import { buildWrappedSlides } from "@/src/lib/wrapped-slides";
import { loadWrapped } from "@/src/server/wrapped-page";
import { createWrappedShareToken, wrappedSharePath } from "@/src/server/wrapped-share-token";
import { WrappedStory } from "@/components/wrapped/wrapped-story";
import { WrappedTeaser } from "@/components/wrapped/wrapped-teaser";

export const metadata: Metadata = { title: "InFocus Wrapped" };
export const dynamic = "force-dynamic";

export default async function WrappedPage() {
  const [real, viewer] = await Promise.all([getRealSessionUser(), getSessionUser()]);
  if (!real || !viewer) redirect("/sign-in?returnTo=/wrapped");
  const now = new Date();
  if (now >= WRAPPED_CLOSES_AT) redirect("/dashboard");
  // Preview rights come from the signed-in person (the super admin), even while viewing as someone else.
  const realRole = await getPlatformRoleForEmail(real.email);
  if (!canOpenWrapped(realRole, now)) return <WrappedTeaser />;

  const data = await loadWrapped(viewer.userId);
  if (!data) redirect("/dashboard");
  const slides = buildWrappedSlides(data);
  const origin = mainAppOrigin().replace(/\/+$/, "");
  // Viewing as someone else never hands out their share link.
  const ownWrapped = real.userId === viewer.userId;
  const shareUrl = ownWrapped ? `${origin}${wrappedSharePath(createWrappedShareToken(viewer.userId))}` : null;

  return (
    <>
      {!isWrappedReleased(now) ? (
        <div style={{ position: "fixed", zIndex: 80, top: 0, left: 0, right: 0, textAlign: "center", fontSize: 12, padding: 4, background: "#f2a516", color: "#0f110f" }}>
          Preview: only you can see this until Dec 15, 12:00 PM
        </div>
      ) : null}
      <WrappedStory slides={slides} shareUrl={shareUrl} imageUrl="/api/wrapped/image" closeHref="/dashboard" />
    </>
  );
}
