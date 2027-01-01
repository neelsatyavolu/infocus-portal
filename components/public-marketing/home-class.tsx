import { Bar, Chapter, Done, FeatureCard, Initial, order } from "@/components/public-marketing/home-parts";
import { homeExtras } from "@/components/public-marketing/home-content";

const WEIGHTS = [
  { part: "Packages", share: 55 },
  { part: "Participation", share: 35 },
  { part: "Portfolio", share: 10 }
] as const;

const SIGN_OFFS = ["Abby", "Otto", "Sage"] as const;

const GEAR = [
  { code: "CAM-04", item: "Camera", status: "Out with Otto" },
  { code: "MIC-11", item: "Wireless mic", status: "Available" },
  { code: "TRI-02", item: "Tripod", status: "Out with Abby" }
] as const;

const CALLERS = ["Abby", "Otto", "Sage", "Remy"] as const;

/** The class side: grades, extensions, gear, chat, meetings and the assistant, then the rest. */
export function ClassSection() {
  return (
    <Chapter
      id="class"
      title="It's also a class"
      intro="There are deadlines, grades and extensions, and somebody has to keep track of the cameras."
    >
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <FeatureCard
          title="Grades"
          text="Students can see every score and how it adds up to their grade."
          label="The grade split: packages 55 percent, participation 35 percent, portfolio 10 percent"
        >
          <div className="flex flex-1 flex-col justify-around gap-4">
            {WEIGHTS.map((weight, index) => (
              <div key={weight.part} className="space-y-2">
                <div className="flex justify-between gap-3">
                  <span className="text-foreground">{weight.part}</span>
                  <span className="text-muted-foreground">{weight.share}%</span>
                </div>
                <Bar share={weight.share} index={index} />
              </div>
            ))}
          </div>
        </FeatureCard>
        <FeatureCard
          title="Extensions"
          text="Your whole group has to agree to ask for one, and then two producers have to approve it."
          label="An extension request that three group members agreed to and two producers approved"
        >
          <div className="flex flex-1 flex-col justify-around gap-3">
            {SIGN_OFFS.map((name, index) => (
              <div key={name} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2.5 text-foreground"><Initial name={name} /> {name}</span>
                <Done index={index}>Agreed</Done>
              </div>
            ))}
            <div className="flex items-center justify-between gap-3">
              <span className="text-foreground">Producers</span>
              <Done index={3}>2 of 2 approved</Done>
            </div>
          </div>
        </FeatureCard>
        <FeatureCard
          title="Equipment"
          text="Everything has a code on it. Scan it to check it out, and the Portal keeps track of who has it."
          label="Three pieces of equipment with their codes and who has them"
        >
          <div className="flex flex-1 flex-col divide-y divide-border">
            {GEAR.map((gear) => (
              <div key={gear.code} className="flex min-h-13 flex-1 items-center justify-between gap-3">
                <span>
                  <span className="block text-foreground">{gear.item}</span>
                  <span className="font-mono text-xs text-muted-foreground">{gear.code}</span>
                </span>
                <span className="text-right text-[13px] text-subtle">{gear.status}</span>
              </div>
            ))}
          </div>
        </FeatureCard>
        <FeatureCard
          title="Messages"
          text="Every package gets a group chat with the students on it and their producers."
          label="A group chat about when to film an interview"
        >
          <div className="flex flex-1 flex-col justify-end gap-2.5">
            <p className="home-pop mr-8 rounded-lg bg-card px-3 py-2 text-foreground">Can someone film with me Thursday at lunch?</p>
            <p className="home-pop ml-8 rounded-lg bg-selected px-3 py-2 text-foreground" style={order(1)}>I can. I&apos;ll bring the tripod</p>
            <p className="home-pop mr-8 rounded-lg bg-card px-3 py-2 text-foreground" style={order(2)}>Perfect, meet at the bike racks</p>
          </div>
        </FeatureCard>
        <FeatureCard
          title="Meetings"
          text="Producers have their video calls here, and the Portal can take the notes."
          label="A video call with four producers"
        >
          <div className="grid flex-1 grid-cols-2 gap-2.5">
            {CALLERS.map((name, index) => (
              <div key={name} className="home-pop flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-md bg-card" style={order(index)}>
                <Initial name={name} />
                <span className="text-[13px] text-foreground">{name}</span>
              </div>
            ))}
          </div>
        </FeatureCard>
        <FeatureCard
          title="Assistant"
          text="Ask it how something in the Portal works and it answers from our own docs."
          label="A question about extensions and the assistant's answer"
        >
          <div className="flex flex-1 flex-col justify-end gap-2.5">
            <p className="ml-8 rounded-lg bg-selected px-3 py-2 text-foreground">How do I ask for an extension?</p>
            <p className="home-pop mr-8 rounded-lg bg-card px-3 py-2 leading-snug text-foreground">
              Open Extension Requests and press Request extension. Everyone in your group has to agree before producers can approve it.
            </p>
          </div>
        </FeatureCard>
      </div>
      <ul aria-label="More in the Portal" className="grid gap-x-6 gap-y-7 text-center sm:grid-cols-2 lg:grid-cols-4">
        {homeExtras.map((extra) => (
          <li key={extra.title} className="home-reveal space-y-1">
            <h3 className="text-base font-semibold text-foreground">{extra.title}</h3>
            <p className="mx-auto max-w-[32ch] text-balance text-sm leading-relaxed text-subtle">{extra.description}</p>
          </li>
        ))}
      </ul>
    </Chapter>
  );
}
