import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { FileText } from "lucide-react";
import { Bar, Chapter, Done, FeatureText, order, Screen } from "@/components/public-marketing/home-parts";
import { BikeScene, LunchScene, RobotScene, TheatreScene } from "@/components/public-marketing/home-scenes";
import { homeStages, type HomeStageId } from "@/components/public-marketing/home-content";
import { cn } from "@/src/lib/utils";

const PANEL = "home-reveal rounded-2xl bg-card p-3 md:p-4";
const WELL = "rounded-lg bg-well p-4";

const IDEAS = [
  { kind: "News", title: "The new bike route to school", angle: "Ask students who ride it every morning" },
  { kind: "Feature", title: "Six weeks to build a robot", angle: "Follow the robotics team through build season" },
  { kind: "Commentary", title: "Should lunch be longer?", angle: "Talk to students who have a club every day" }
] as const;

const MONTHS = ["A", "S", "O", "N", "D", "J", "F", "M", "A", "M", "J"] as const;
/** Stories per month, August to June, for the example coverage map. */
const COVERAGE = [
  { group: "Robotics", months: [0, 1, 0, 2, 0, 3, 1, 0, 0, 1, 0] },
  { group: "Theatre", months: [0, 0, 1, 3, 1, 0, 0, 2, 0, 1, 0] },
  { group: "Water polo", months: [1, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { group: "School board", months: [1, 0, 2, 0, 1, 1, 0, 1, 0, 2, 1] },
  { group: "Orchestra", months: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { group: "Track", months: [0, 0, 0, 0, 0, 0, 1, 2, 3, 1, 0] }
] as const;
const SHADES = ["bg-selected", "bg-accent/35", "bg-accent/65", "bg-accent"] as const;

const PROOFS = [
  { ask: "Hi! I'm a reporter with InFocus. Could we interview you about the new bike route?", reply: "Sure, I'm free Thursday at lunch." },
  { ask: "Would your class be okay with us filming for about ten minutes?", reply: "That works. Come by 4th period." },
  { ask: "Could you tell us on camera how the route got picked?", reply: "Happy to. Email me some times." }
] as const;

const UPLOADS = [
  { file: "interview-abby.mov", kind: "A-roll", size: "6.2 GB", share: 100 },
  { file: "interview-otto.mov", kind: "A-roll", size: "4.8 GB", share: 100 },
  { file: "bikes-morning.mov", kind: "B-roll", size: "2.1 GB", share: 72 },
  { file: "crosswalk.mov", kind: "B-roll", size: "1.4 GB", share: 38 }
] as const;

const NOTES = [
  { at: "0:14", left: "12%", text: "Trim the pause before this answer" },
  { at: "0:42", left: "36%", text: "The music is louder than the interview here" },
  { at: "1:08", left: "58%", text: "Add a lower third when we first see them" },
  { at: "1:35", left: "81%", text: "This shot is great, hold it longer" }
] as const;

const QUEUE = [
  { show: "This Wednesday", title: "The new bike route", Picture: BikeScene },
  { show: "This Friday", title: "Six weeks, one robot", Picture: RobotScene },
  { show: "Next Wednesday", title: "Should lunch be longer?", Picture: LunchScene },
  { show: "Next Friday", title: "Opening night", Picture: TheatreScene }
] as const;

/** The bar under the header: where this story is, filling as you scroll. Each stage is a link. */
function StageBar() {
  return (
    <nav aria-label="Stages of a package" className="sticky top-14 z-40 bg-background py-3 xl:top-16">
      <ol className="grid grid-cols-5 gap-1.5 md:gap-3">
        {homeStages.map((stage) => (
          <li key={stage.id}>
            <a
              href={`#${stage.id}`}
              className="block space-y-2 rounded-md py-1 text-center text-[12.5px] font-medium text-subtle transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
            >
              <span className="block whitespace-nowrap">{stage.label}</span>
              <span aria-hidden className="block h-1 overflow-clip rounded-full bg-selected">
                <span
                  className="home-stage-fill block h-full rounded-full bg-accent"
                  style={{ animationTimeline: `--stage-${stage.id}` } as CSSProperties}
                />
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Stage({ id, title, text, children }: { id: HomeStageId; title: string; text: ReactNode; children: ReactNode }) {
  return (
    <div id={id} className="scroll-mt-36 space-y-6" style={{ viewTimelineName: `--stage-${id}` } as CSSProperties}>
      <div className="home-reveal">
        <FeatureText title={title}>{text}</FeatureText>
      </div>
      {children}
    </div>
  );
}

function PitchScreen() {
  return (
    <Screen
      label="A list of story ideas beside a coverage map, where each campus group has a square for every month it was in a story"
      className={cn(PANEL, "grid gap-3 md:gap-4 lg:grid-cols-2")}
    >
      <div className="grid gap-3">
        {IDEAS.map((idea, index) => (
          <div key={idea.title} className={cn(WELL, "home-pop flex flex-col justify-center")} style={order(index)}>
            <p className="text-[13px] text-muted-foreground">{idea.kind}</p>
            <p className="mt-1 text-base font-medium text-foreground">{idea.title}</p>
            <p className="mt-0.5 text-[13px] text-subtle">{idea.angle}</p>
          </div>
        ))}
      </div>
      <div className={cn(WELL, "flex flex-col justify-between gap-3")}>
        <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-3 text-[13px] text-muted-foreground">
          <span>Group</span>
          <span className="grid grid-cols-11 gap-1 text-center text-xs">
            {MONTHS.map((month, index) => <span key={index}>{month}</span>)}
          </span>
        </div>
        {COVERAGE.map((row, index) => (
          <div key={row.group} className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-3">
            <span className="text-[13px] text-foreground">{row.group}</span>
            <span className="home-wipe grid grid-cols-11 gap-1" style={order(index)}>
              {row.months.map((count, month) => <span key={month} className={cn("h-7 rounded-sm", SHADES[count])} />)}
            </span>
          </div>
        ))}
      </div>
    </Screen>
  );
}

function ContactScreen() {
  return (
    <Screen label="Three messages asking people for interviews, each with a reply, and a linked brainstorm doc" className={cn(PANEL, "space-y-3 md:space-y-4")}>
      <div className="grid gap-3 md:grid-cols-3 md:gap-4">
        {PROOFS.map((proof, index) => (
          <div key={proof.ask} className={cn(WELL, "flex flex-col justify-between gap-3")}>
            <p className="ml-6 rounded-lg bg-selected px-3 py-2 leading-snug text-foreground">{proof.ask}</p>
            <p className="home-pop mr-6 rounded-lg bg-card px-3 py-2 leading-snug text-foreground" style={order(index)}>{proof.reply}</p>
          </div>
        ))}
      </div>
      <div className={cn(WELL, "flex items-center justify-between gap-4 py-3")}>
        <span className="flex min-w-0 items-center gap-2 font-medium text-foreground">
          <FileText className="size-4 shrink-0 text-muted-foreground" /> Brainstorm doc
        </span>
        <Done>Linked</Done>
      </div>
    </Screen>
  );
}

function RollScreen() {
  return (
    <Screen label="Four video files uploading to InFocus Drive, two finished and two in progress" className={PANEL}>
      <div className={cn(WELL, "space-y-5 md:p-5")}>
        {UPLOADS.map((upload, index) => (
          <div key={upload.file} className="space-y-2">
            <div className="flex items-baseline justify-between gap-4">
              <span className="min-w-0 truncate font-mono text-[13px] text-foreground">{upload.file}</span>
              <span className="shrink-0 text-[13px] text-muted-foreground">
                {upload.kind} · {upload.share === 100 ? "Uploaded" : upload.size}
              </span>
            </div>
            <Bar share={upload.share} index={index} />
          </div>
        ))}
      </div>
    </Screen>
  );
}

function InitialScreen() {
  return (
    <Screen
      label="A video with four notes pinned along its timeline, and approvals from a producer, the adviser and the executive producers"
      className={cn(PANEL, "grid gap-3 md:gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]")}
    >
      <div className={cn(WELL, "p-0 md:p-0")}>
        <div className="relative aspect-video overflow-clip rounded-t-lg bg-[#1a1d1a]">
          <Image src="/brand/campus.webp" alt="" fill unoptimized sizes="(min-width: 1024px) 700px, 100vw" className="object-cover object-[38%_50%]" />
        </div>
        <div className="space-y-3 p-4">
          <div className="relative h-4">
            <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-selected" />
            {NOTES.map((note, index) => (
              <span key={note.at} className="absolute top-0.5 -ml-1.5" style={{ left: note.left }}>
                <span className="home-pop block size-3 rounded-full bg-foreground" style={order(index)} />
              </span>
            ))}
          </div>
          <div className="timecode flex justify-between text-xs"><span>0:00</span><span>1:57</span></div>
        </div>
      </div>
      <div className="grid gap-3">
        {NOTES.map((note, index) => (
          <div key={note.at} className={cn(WELL, "home-pop flex items-center gap-3 py-3")} style={order(index)}>
            <span className="timecode shrink-0 text-[13px]">{note.at}</span>
            <span className="leading-snug text-foreground">{note.text}</span>
          </div>
        ))}
      </div>
      <div className={cn(WELL, "grid gap-3 sm:grid-cols-3 sm:justify-items-center lg:col-span-2")}>
        <Done index={0}>Producer approved</Done>
        <Done index={1}>Adviser approved</Done>
        <Done index={2}>Executives approved</Done>
      </div>
    </Screen>
  );
}

function FinalScreen() {
  return (
    <Screen label="The next four shows, each with a finished package assigned to it" className={cn(PANEL, "grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4")}>
      {QUEUE.map((slot, index) => (
        <div key={slot.show} className="home-pop overflow-clip rounded-lg bg-well" style={order(index)}>
          <slot.Picture />
          <div className="p-3 md:p-4">
            <p className="text-[13px] text-muted-foreground">{slot.show}</p>
            <p className="mt-0.5 font-medium leading-snug text-foreground">{slot.title}</p>
          </div>
        </div>
      ))}
    </Screen>
  );
}

/** One package from pitch to show day: the five stages in order, with the bar tracking along. */
export function StorySection() {
  return (
    <Chapter
      id="features"
      title="Every story goes through five stages"
      intro="We call a video report a package, and a small group of students makes each one. The stages open one at a time, so you can't start the next one until the last one is approved."
      className="home-story"
    >
      <StageBar />
      <div className="space-y-14 md:space-y-20">
        <Stage
          id="pitch"
          title="Find something to cover"
          text="Ideas posts about 12 story ideas every two days, based on Bay Area news and events. Producers also have a Coverage Map of 78 campus groups, which shows who we haven't done a story on in months."
        >
          <PitchScreen />
        </Stage>
        <Stage
          id="contact"
          title="Show that you've reached out"
          text="Before filming, the group uploads three images of them contacting people for the story and links their brainstorm doc. Their producer reads it and approves it, or sends it back."
        >
          <ContactScreen />
        </Stage>
        <Stage
          id="roll"
          title="Film it and upload everything"
          text="A-roll is the interviews and B-roll is the footage that goes over them. It all uploads from the website or the iPhone app to InFocus Drive, which is storage we run ourselves."
        >
          <RollScreen />
        </Stage>
        <Stage
          id="initial"
          title="Get notes on your cut"
          text="Notes are pinned to the moment in the video they're about. A producer has to approve the cut first, then our adviser, then the executive producers. If someone asks for changes, you upload a new version."
        >
          <InitialScreen />
        </Stage>
        <Stage
          id="final"
          title="Get it in a show"
          text="Once the Final Cut is in, a producer sends it to the Publishing Queue and it gets a show day. Producers can drag packages around if something needs to air sooner."
        >
          <FinalScreen />
        </Stage>
      </div>
    </Chapter>
  );
}
