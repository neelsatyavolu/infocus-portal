import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/src/lib/auth";
import { canBypassHubMaintenance } from "@/src/lib/maintenance";
import { isHubClosed } from "@/src/lib/portal-closure";
import { getPlatformRoleForEmail } from "@/src/lib/platform-admin";

export const metadata: Metadata = { title: "Welcome" };

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  if (isHubClosed()) {
    const session = await getSessionUser();
    if (session) {
      const role = await getPlatformRoleForEmail(session.email);
      if (!canBypassHubMaintenance(role, session.email)) {
        redirect("/maintenance" as never);
      }
    }
  }

  return children;
}
