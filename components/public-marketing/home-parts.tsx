import type { CSSProperties, ReactNode } from "react";
import { Check } from "lucide-react";
import { ANCHOR_OFFSET } from "@/components/public-marketing/shared";
import { cn } from "@/src/lib/utils";

/** The order of a part inside its panel, read by home.css. */
export function order(index: number): CSSProperties {
  return { "--i": index } as CSSProperties;
}

/** A part of the page: one large centered heading, a line or two under it, then its features. */
export function Chapter({
  id,
  title,
  intro,
  className,
  children
}: {
  id: string;
  title: string;
  intro: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn("space-y-8 md:space-y-10", ANCHOR_OFFSET, className)}>
      <div className="home-reveal mx-auto max-w-[44rem] space-y-3 text-center">
        <h2 id={`${id}-title`} className="text-balance text-3xl font-semibold leading-[1.1] tracking-[-0.02em] md:text-[44px]">
          {title}
        </h2>
        <div className="text-balance text-base leading-relaxed text-subtle md:text-[17px]">{intro}</div>
      </div>
      {children}
    </section>
  );
}

export function FeatureText({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-[38rem] space-y-2 text-center">
      <h3 className="text-balance text-xl font-semibold leading-tight tracking-[-0.01em] md:text-2xl">{title}</h3>
      <div className="text-balance text-[15px] leading-relaxed text-subtle">{children}</div>
    </div>
  );
}

/** A drawing of a Portal screen with example names. Read out as one picture. */
export function Screen({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="img" aria-label={label} className={cn("text-left text-sm", className)}>
      {children}
    </div>
  );
}

/** A feature in a card: the words centered on top, the screen filling whatever height is left. */
export function FeatureCard({
  title,
  text,
  label,
  action,
  children
}: {
  title: string;
  text: ReactNode;
  label: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className="home-reveal flex min-w-0 flex-col gap-5 rounded-2xl bg-card p-4 pt-6 md:p-5 md:pt-7">
      <FeatureText title={title}>{text}</FeatureText>
      {action ? <div className="flex justify-center">{action}</div> : null}
      <Screen label={label} className="flex flex-1 flex-col rounded-lg bg-well p-3 md:p-4">
        {children}
      </Screen>
    </article>
  );
}

/** A finished step: the check in the accent, the word beside it. */
export function Done({ children, index = 0 }: { children: ReactNode; index?: number }) {
  return (
    <span className="home-pop inline-flex shrink-0 items-center gap-1.5 text-[13px] text-foreground" style={order(index)}>
      <Check className="size-4 text-accent" />
      {children}
    </span>
  );
}

/** A bar that fills to `share` percent. */
export function Bar({ share, index = 0 }: { share: number; index?: number }) {
  return (
    <span className="block h-1.5 overflow-clip rounded-full bg-selected">
      <span className="block h-full overflow-clip rounded-full" style={{ width: `${share}%` }}>
        <span className="home-fill block h-full rounded-full bg-accent" style={order(index)} />
      </span>
    </span>
  );
}

export function Initial({ name }: { name: string }) {
  return (
    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-selected text-xs font-medium text-foreground">
      {name[0]}
    </span>
  );
}
