import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HubTabs } from "@/components/hub-tabs";
import { ViewTabs } from "@/components/kit/view-tabs";
import { PublicFrame, EntryHeading } from "@/components/public-entry/public-frame";
import { ClassSection } from "@/components/public-marketing/home-class";
import { AboutSection, AppsSection, HomeHero } from "@/components/public-marketing/home-sections";
import { ShowSection } from "@/components/public-marketing/home-show";
import { StorySection } from "@/components/public-marketing/home-story";
import { AdminHeader } from "@/app/(app)/admin/admin-header";
import { SectionLinks, SettingsLayout } from "@/components/settings-layout";

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ prefetch: () => undefined })
}));

describe("Portal section navigation", () => {
  it("keeps The Show destinations as page links in one responsive section menu", () => {
    const html = renderToStaticMarkup(<HubTabs tabs={[
      { href: "/show-roles", label: "The Show", active: false },
      { href: "/editing", label: "Editing", active: true },
      { href: "/publishing-queue", label: "Publishing Queue", active: false }
    ]} />);
    expect(html).not.toContain("flex-col");
    expect(html).toContain('href="/show-roles"');
    expect(html).toContain('href="/publishing-queue"');
    expect(html).toMatch(/aria-current="page"[^>]*href="\/editing"/);
    expect(html.match(/aria-current=/g)).toHaveLength(1);
    expect(html).not.toContain("truncate");
  });

  it("links section tabs to their panels and leaves ordinary inline tabs compact", () => {
    const props = {
      ariaLabel: "Grade views", items: [{ value: "cycle", label: "Cycle 1", count: 3 }],
      value: "cycle", onChange: () => {}, idPrefix: "grades"
    };
    const rail = renderToStaticMarkup(<ViewTabs {...props} size="section" />);
    expect(rail).toContain('aria-controls="grades-panel-cycle"');
    expect(rail).toContain('aria-selected="true"');
    expect(renderToStaticMarkup(<ViewTabs {...props} />)).not.toContain('aria-orientation="vertical"');
  });

  it("keeps the sign-in action beside its heading and public shortcuts available", () => {
    const entry = renderToStaticMarkup(
      <PublicFrame width="narrow" intro={<EntryHeading eyebrow="Home" title="Sign in" />}>
        <button>Continue</button>
      </PublicFrame>
    );
    expect(entry).toContain(">Sign in</h1>");
    expect(entry).toContain(">Continue</button>");
    const home = renderToStaticMarkup(<><HomeHero /><ShowSection /></>);
    for (const href of ["/dashboard", "/master-calendar", "/submit-announcement"]) {
      expect(home).toContain(`href="${href}"`);
    }
  });

  it("ends the home page with About and points every stage link at a section on the page", () => {
    const html = renderToStaticMarkup(
      <><HomeHero /><StorySection /><ShowSection /><ClassSection /><AppsSection /><AboutSection /></>
    );
    const stageLinks = [...html.matchAll(/href="#([^"]+)"/g)].map((match) => match[1]);
    expect(stageLinks).toEqual(["pitch", "contact", "roll", "initial", "final"]);
    for (const id of stageLinks) {
      expect(html).toContain(`id="${id}"`);
      expect(html).toContain(`view-timeline-name:--stage-${id}`);
      expect(html).toContain(`animation-timeline:--stage-${id}`);
    }
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect([...html.matchAll(/<section id="([^"]+)"/g)].at(-1)?.[1]).toBe("about");
  });

  it("names each active admin workspace in its page heading", () => {
    for (const [view, heading] of [["overview", "Admin Dashboard"], ["people", "People"], ["school-year", "School year"], ["system", "System"]] as const) {
      const html = renderToStaticMarkup(<AdminHeader view={view} />);
      expect(html).toContain(`>${heading}</h1>`);
    }
  });

  it("keeps visible section links and warning labels without exposing hidden settings", () => {
    const html = renderToStaticMarkup(
      <SettingsLayout header="Settings" nav={[
        { id: "notifications", label: "Notifications", status: { tone: "warn", label: "Not registered" } },
        { id: "appearance", label: "Appearance & playback" }
      ]}>
        <section id="notifications" />
        <section id="appearance" />
      </SettingsLayout>
    );
    expect(html).toContain('href="#notifications" aria-current="location"');
    expect(html).toContain("Not registered");
    expect(html).toContain('href="#appearance"');
    expect(html).not.toContain('href="#pins"');
    expect(html).not.toContain('href="#signature"');
  });

  it("links only categories in the current set and keeps the idea count", () => {
    const html = renderToStaticMarkup(
      <SectionLinks label="Idea categories" nav={[{ id: "ideas-feature", label: "Feature", badge: 4 }]} />
    );
    expect(html).toContain('href="#ideas-feature"');
    expect(html).toContain(">4</span>");
    expect(html).not.toContain("#ideas-news");
  });
});
