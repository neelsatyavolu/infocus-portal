import { Avatar } from "@/components/kit/avatar";
import { cn } from "@/src/lib/utils";

const SECTIONS = [
  { key: "assigned", label: "On this show" },
  { key: "available", label: "Available" },
  { key: "cooldown", label: "On cooldown" },
  { key: "exempt", label: "Exempt" },
];

function recencyText(recency) {
  return recency == null ? "Never" : `${recency} show${recency === 1 ? "" : "s"} ago`;
}

function recencyTitle(recency) {
  return recency == null
    ? "No earlier crew, anchor, or associate show-manager assignment in saved shows"
    : `Last role: ${recency} show${recency === 1 ? "" : "s"} before this show`;
}

/** Everyone in the cast pool by whether they can be picked, with how long ago they last had a role. */
export function MemberPool({ pool, memberCount, roleOf }) {
  return (
    <aside
      aria-labelledby="member-pool"
      className="flex flex-col rounded-xl bg-card lg:sticky lg:top-[calc(var(--app-header-h,0px)+2rem)] lg:max-h-[calc(100dvh-var(--app-header-h,0px)-4rem)]"
    >
      <div className="space-y-1 px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
        <h2 id="member-pool" className="text-lg font-semibold leading-snug">
          Member pool
        </h2>
        <p className="text-[13px] leading-snug text-muted-foreground">
          {memberCount} members. Times count back from this show, with a 2-show cooldown.
        </p>
      </div>
      <div className="min-h-0 overflow-y-auto px-4 sm:px-5 md:max-lg:columns-2 md:max-lg:gap-x-10">
        {SECTIONS.map((section) => {
          const items = pool[section.key];
          return (
            <section key={section.key} className="break-inside-avoid pb-5">
              <h3 className="flex items-baseline justify-between gap-2 pb-1 text-[13px] font-medium">
                {section.label}
                <span className="font-normal tabular-nums text-muted-foreground">{items.length}</span>
              </h3>
              {items.length === 0 ? (
                <p className="text-[13px] text-muted-foreground">No members</p>
              ) : (
                <ul>
                  {items.map((entry) => (
                    <li key={entry.name} className="flex min-h-10 items-center gap-2.5 py-1">
                      <Avatar name={entry.name} size={28} />
                      <div className="min-w-0 flex-1">
                        <p className={cn("break-words text-sm leading-snug", section.key === "exempt" && "text-muted-foreground")}>
                          {entry.name}
                        </p>
                        {section.key === "assigned" ? (
                          <p className="break-words text-[13px] leading-snug text-muted-foreground">{roleOf[entry.name] ?? "Crew"}</p>
                        ) : null}
                      </div>
                      <span
                        className="shrink-0 whitespace-nowrap text-[13px] tabular-nums text-muted-foreground"
                        title={recencyTitle(entry.recency)}
                      >
                        {recencyText(entry.recency)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </aside>
  );
}
