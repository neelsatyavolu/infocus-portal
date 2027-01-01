import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { KeyValueList } from "@/components/kit/key-value";
import { ENTRY_FOOTER_CONTROL, EntryPanel } from "@/components/public-entry/entry-panel";
import { EntryHeading, PublicFrame } from "@/components/public-entry/public-frame";
import { getSessionUser } from "@/src/lib/auth";
import {
  HUB_MAINTENANCE_BODY,
  HUB_MAINTENANCE_ETA,
  HUB_MAINTENANCE_TITLE,
  isHubClosed
} from "@/src/lib/portal-closure";

export const metadata: Metadata = { title: "Temporarily closed" };

export default async function MaintenancePage() {
  const session = await getSessionUser();
  if (!isHubClosed()) {
    redirect("/dashboard");
  }

  return (
    <PublicFrame width="narrow" intro={
      <EntryHeading title={HUB_MAINTENANCE_TITLE} description={HUB_MAINTENANCE_BODY} />
    }>
      <EntryPanel
        footer={
          session ? (
            <>
              <span>Signed in</span>
              <form action="/api/auth/sign-out?returnTo=/" method="post">
                <button type="submit" className={ENTRY_FOOTER_CONTROL}>
                  Sign out
                </button>
              </form>
            </>
          ) : undefined
        }
      >
        <KeyValueList
          layout="stacked"
          items={[
            { label: "Reopens", value: <span className="font-semibold">{HUB_MAINTENANCE_ETA}</span> },
            { label: "Access", value: "Producers have full access during the closure." }
          ]}
        />
      </EntryPanel>
    </PublicFrame>
  );
}
