import type { Metadata } from "next";
import "@/components/public-marketing/home.css";
import { ClassSection } from "@/components/public-marketing/home-class";
import { AboutSection, AppsSection, HomeHero } from "@/components/public-marketing/home-sections";
import { ShowSection } from "@/components/public-marketing/home-show";
import { StorySection } from "@/components/public-marketing/home-story";
import { MarketingPage } from "@/components/public-marketing/marketing-page";

export const metadata: Metadata = {
  description:
    "InFocus is Palo Alto High School's student-run broadcast. The InFocus Portal is the website we use to run it, from the first pitch to show day."
};

export default function HomePage() {
  return (
    <MarketingPage active="home">
      <div className="space-y-16 md:space-y-24">
        <HomeHero />
        <StorySection />
        <ShowSection />
        <ClassSection />
        <AppsSection />
        <AboutSection />
      </div>
    </MarketingPage>
  );
}
