import type { Metadata } from "next";
import { AboutSection, GetAroundSection, HomeHero, NewsroomSection } from "@/components/public-marketing/home-sections";
import { MarketingPage } from "@/components/public-marketing/marketing-page";

export const metadata: Metadata = {
  description:
    "InFocus is Palo Alto High School's student-run broadcast publication. InFocus Portal is our newsroom's production workspace."
};

export default function HomePage() {
  return (
    <MarketingPage active="home">
      <div className="space-y-12 md:space-y-16">
        <HomeHero />
        <GetAroundSection />
        <NewsroomSection />
        <AboutSection />
      </div>
    </MarketingPage>
  );
}
