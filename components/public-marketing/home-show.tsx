import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Bar, Chapter, Done, FeatureCard, order } from "@/components/public-marketing/home-parts";
import { cn } from "@/src/lib/utils";

const WEEK = [
  { day: "Monday", what: "PA announcements", who: "Sage" },
  { day: "Tuesday", what: "Class", who: "" },
  { day: "Wednesday", what: "Show", who: "Abby and Otto" },
  { day: "Thursday", what: "Class", who: "" },
  { day: "Friday", what: "Show", who: "Sage and Abby" }
] as const;

/** Widths of each camera's clips, as shares of the show. `on` marks the angle that made the edit. */
const TRACKS = [
  { name: "Camera 1", clips: [[14, true], [20, false], [18, true], [12, false], [22, false], [14, true]] },
  { name: "Camera 2", clips: [[14, false], [20, true], [18, false], [12, false], [22, true], [14, false]] },
  { name: "Camera 3", clips: [[14, false], [20, false], [18, false], [12, true], [22, false], [14, false]] },
  { name: "Graphics", clips: [[14, true], [44, false], [18, true], [24, false]] }
] as const;
/** Bar heights for the sound track, in percent. */
const SOUND = [34, 58, 72, 46, 80, 62, 40, 68, 88, 54, 36, 74, 60, 82, 48, 66, 90, 52, 38, 70, 84, 56, 44, 76, 64, 50, 86, 42, 72, 58, 36, 62] as const;

const STREAMS = [
  { event: "Girls basketball", slots: "3 of 5 crew", share: 60 },
  { event: "Winter concert", slots: "4 of 4 crew", share: 100 },
  { event: "Boys soccer", slots: "1 of 4 crew", share: 25 }
] as const;

function EditingTimeline() {
  return (
    <div className="flex flex-1 flex-col gap-2">
      {TRACKS.map((track, index) => (
        <div key={track.name} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-3">
          <span className="text-[13px] text-muted-foreground">{track.name}</span>
          <span className="home-wipe flex h-9 gap-1 md:h-11" style={order(index)}>
            {track.clips.map(([width, on], clip) => (
              <span key={clip} className={cn("rounded-sm", on ? "bg-foreground" : "bg-selected")} style={{ flex: `${width} 1 0%` }} />
            ))}
          </span>
        </div>
      ))}
      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-3">
        <span className="text-[13px] text-muted-foreground">Sound</span>
        <span className="home-wipe flex h-9 items-center justify-between md:h-11" style={order(4)}>
          {SOUND.map((height, bar) => (
            <span key={bar} className="w-1 rounded-full bg-muted-foreground md:w-1.5" style={{ height: `${height}%` }} />
          ))}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-4 md:justify-items-center">
        <Done index={0}>Takes picked</Done>
        <Done index={1}>Cameras cut</Done>
        <Done index={2}>Graphics on</Done>
        <Done index={3}>Sound leveled</Done>
      </div>
    </div>
  );
}

/** Show day: the calendar, the prompter, the edit, livestreams and announcements. */
export function ShowSection() {
  return (
    <Chapter
      id="show"
      title="Then we put on the show"
      intro="InFocus airs on Wednesdays and Fridays. These are the parts of the Portal that get us there."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <FeatureCard
          title="Master Calendar"
          text="It has every show day, who's anchoring and who's reading the PA announcements. It also checks Paly's school calendar, so days off are already on there."
          label="A week on the calendar: PA announcements on Monday, class on Tuesday and Thursday, and shows on Wednesday and Friday with the anchors' names"
        >
          <div className="flex flex-1 flex-col divide-y divide-border">
            {WEEK.map((day) => (
              <div key={day.day} className="grid min-h-12 flex-1 grid-cols-[6rem_minmax(0,1fr)_auto] items-center gap-3">
                <span className="text-[13px] text-muted-foreground">{day.day}</span>
                <span className={cn(day.what === "Show" ? "font-semibold text-foreground" : "text-subtle")}>{day.what}</span>
                <span className="text-right text-[13px] text-foreground">{day.who}</span>
              </div>
            ))}
          </div>
        </FeatureCard>
        <FeatureCard
          title="Teleprompter"
          text="It listens to the anchor and scrolls along with them. If they stop to joke around it holds still, then picks back up when they get back to the script."
          label="A teleprompter script, with the lines already read faded out and the current line bright"
        >
          <div className="-m-3 flex flex-1 flex-col justify-center gap-3 rounded-lg bg-[#0F110F] p-5 text-xl font-medium leading-snug text-[#ECEFEA] md:-m-4 md:p-7 md:text-2xl">
            <p className="opacity-40">Good morning, Paly. I&apos;m Abby.</p>
            <p className="opacity-40">And I&apos;m Otto. Thanks for watching InFocus.</p>
            <p className="home-pop">First up, there&apos;s a new bike route to school, and a lot of you are already using it.</p>
            <p className="opacity-70">Sage has the story.</p>
          </div>
        </FeatureCard>
        <div className="grid lg:col-span-2">
          <FeatureCard
            title="Automatic editing"
            text="A Mac in our studio does the first edit of the show by itself. It takes about 15 minutes, and then a producer can watch it and approve it for YouTube or send it back with changes."
            label="An edit timeline with three cameras, graphics and sound, showing which camera is used for each part of the show"
          >
            <EditingTimeline />
          </FeatureCard>
        </div>
        <FeatureCard
          title="Livestreams"
          text="Students sign up for crew spots on upcoming livestreams. The hours count toward their grade, and the Portal adds them up."
          label="Three upcoming livestreams and how many crew spots are filled on each"
        >
          <div className="flex flex-1 flex-col justify-around gap-5">
            {STREAMS.map((stream, index) => (
              <div key={stream.event} className="space-y-2">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium text-foreground">{stream.event}</span>
                  <span className="text-[13px] text-muted-foreground">{stream.slots}</span>
                </div>
                <Bar share={stream.share} index={index} />
              </div>
            ))}
          </div>
        </FeatureCard>
        <FeatureCard
          title="Announcements"
          text="Anyone can send one in, and you don't need an account. We read every request before it airs."
          label="An announcement about a robotics club meeting that has been reviewed and is set to air for two shows"
          action={
            <Link href="/submit-announcement" className={buttonVariants({ variant: "outline" })}>
              Submit an announcement
            </Link>
          }
        >
          <div className="flex flex-1 flex-col justify-between gap-4">
            <p className="text-lg font-medium leading-snug text-foreground">
              Robotics is open to new members. Come to the lab on Thursday at lunch, no experience needed.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[13px] text-muted-foreground">Wednesday and Friday</span>
              <Done>Accepted</Done>
            </div>
          </div>
        </FeatureCard>
      </div>
    </Chapter>
  );
}
