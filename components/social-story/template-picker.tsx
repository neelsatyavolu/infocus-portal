"use client";

import { createElement, Fragment, type KeyboardEvent, type ReactNode } from "react";
import { useGlide } from "@/components/kit/motion";
import { Skeleton } from "@/components/kit/skeleton";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { TOUCH_HEIGHT } from "@/components/story-maker/story-fields";
import type { StoryTemplate } from "@/components/story-maker/story-templates";
import { cn } from "@/src/lib/utils";
import { groupTemplates, templateIcon } from "./template-meta";

type PickerProps = {
  templates: readonly StoryTemplate[];
  /** null before the saved drafts load: nothing is highlighted yet, so nothing jumps. */
  currentId: string | null;
  onSelect: (id: string) => void;
  /** While a PNG is being made. */
  disabled?: boolean;
};

/**
 * Keys the closed Select uses (arrows open it) or that would act on the Custom canvas from here
 * (Esc deselects, Delete/Backspace remove the selected piece). They stay with the Select instead
 * of reaching the Custom template's window shortcuts. ⌘Z and the rest still pass through.
 */
const TRIGGER_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Escape", "Backspace", "Delete"]);

function keepTriggerKeys(event: KeyboardEvent) {
  if (TRIGGER_KEYS.has(event.key)) event.stopPropagation();
}

/** While the list is open, every key belongs to it (arrows browse, Esc closes, letters search). */
function keepListKeys(event: KeyboardEvent) {
  event.stopPropagation();
}

/** A template's icon. The icons come from a fixed map, so no component is created per render. */
function TemplateIcon({ id, className }: { id: string; className?: string }) {
  return createElement(templateIcon(id), { "aria-hidden": true, className });
}

/**
 * Templates as a sticky vertical list (in a 74rem editor and wider; see story-maker.tsx). Plain
 * buttons with Tab navigation: no arrow keys, because the Custom template uses the arrow keys to
 * nudge the selected piece.
 */
export function TemplateRail({ templates, currentId, onSelect, disabled = false, className }: PickerProps & { className?: string }) {
  // One flat row of children, so the highlight glides from group to group too.
  const rail = useGlide<HTMLElement>();
  return (
    <nav ref={rail} aria-label="Story templates" className={cn("glide content-start gap-0.5", className)}>
      {groupTemplates(templates).map((group, index) => (
        <Fragment key={group.label}>
          <p className={cn("px-3 pb-1 text-[13px] text-muted-foreground", index > 0 && "pt-4")}>{group.label}</p>
          {group.templates.map((template) => {
            const Icon = templateIcon(template.id);
            const active = template.id === currentId;
            return (
              <button
                key={template.id}
                type="button"
                data-on={active ? "" : undefined}
                aria-pressed={active}
                title={template.description}
                disabled={disabled}
                onClick={() => onSelect(template.id)}
                className={cn(
                  "flex min-h-control w-full items-center gap-2.5 rounded-md px-3 py-1.5 text-left text-sm font-medium leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60",
                  active ? "text-foreground" : "text-muted-foreground enabled:hover:bg-well enabled:hover:text-foreground"
                )}
              >
                <Icon aria-hidden className="h-4 w-4 shrink-0" />
                <span>{template.name}</span>
              </button>
            );
          })}
        </Fragment>
      ))}
    </nav>
  );
}

/**
 * The same choice as one Select (where there's no rail), grouped, with each template's
 * description. Its keys never reach the Custom template's canvas shortcuts (see TRIGGER_KEYS).
 */
function TemplateSelect({ templates, currentId, onSelect, disabled = false, className }: PickerProps & { className?: string }) {
  const current = templates.find((template) => template.id === currentId);
  const groups = groupTemplates(templates);
  return (
    <Select value={currentId ?? undefined} onValueChange={onSelect} disabled={disabled}>
      <SelectTrigger aria-label="Template" className={cn(TOUCH_HEIGHT, "text-base md:text-sm", className)} onKeyDown={keepTriggerKeys}>
        <SelectValue placeholder="Pick a template">
          {current ? (
            <span className="flex min-w-0 items-center gap-2">
              <TemplateIcon id={current.id} className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="truncate font-medium">{current.name}</span>
            </span>
          ) : null}
        </SelectValue>
      </SelectTrigger>
      <SelectContent className="max-h-[min(70dvh,var(--radix-select-content-available-height))]" onKeyDown={keepListKeys}>
        {groups.map((group, index) => (
          <SelectGroup key={group.label}>
            {index > 0 ? <SelectSeparator /> : null}
            <SelectLabel className={"px-2 pb-1 pt-2 text-[13px] font-normal text-muted-foreground"}>{group.label}</SelectLabel>
            {group.templates.map((template) => {
              const Icon = templateIcon(template.id);
              return (
                <SelectItem key={template.id} value={template.id} textValue={template.name} className="items-start py-2">
                  <span className="flex min-w-0 items-start gap-2.5">
                    <Icon aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="grid min-w-0 gap-0.5">
                      <span className="font-medium">{template.name}</span>
                      <span className="whitespace-normal text-xs leading-snug text-muted-foreground">{template.description}</span>
                    </span>
                  </span>
                </SelectItem>
              );
            })}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * The heading row of the fields column: the template Select (where the rail shows, from a 74rem
 * `story` container, this is the template's icon and name instead), one quiet "start again"
 * action at the same height, and the template's description on the line below. From md its rows
 * pair with the preview column's (38px actions, 12px gap, 32px switches), so the fields card
 * and the preview frame start on one line: the description is one 32px line there (full text on
 * hover, and in the Select's list).
 */
export function TemplateBar({
  templates,
  template,
  onSelect,
  disabled = false,
  action,
  className
}: {
  templates: readonly StoryTemplate[];
  template: StoryTemplate | null;
  onSelect: (id: string) => void;
  disabled?: boolean;
  action?: ReactNode;
  className?: string;
}) {
  if (!template) {
    return (
      <div aria-hidden className={cn("grid gap-2 md:gap-3", className)}>
        <Skeleton className="h-control w-full rounded-md" />
        <div className="flex items-center md:h-8">
          <Skeleton className="h-3.5 w-3/4" />
        </div>
      </div>
    );
  }
  return (
    <div className={cn("grid min-w-0 content-start gap-1.5 md:gap-3", className)}>
      <div className="flex min-h-control min-w-0 items-center gap-2">
        <TemplateSelect templates={templates} currentId={template.id} onSelect={onSelect} disabled={disabled} className="min-w-0 flex-1 @min-[74rem]/story:hidden" />
        <h2 className="sr-only @min-[74rem]/story:not-sr-only @min-[74rem]/story:flex @min-[74rem]/story:min-w-0 @min-[74rem]/story:flex-1 @min-[74rem]/story:items-center @min-[74rem]/story:gap-2 @min-[74rem]/story:text-base @min-[74rem]/story:font-semibold @min-[74rem]/story:text-foreground">
          <TemplateIcon id={template.id} className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="truncate">{template.name}</span>
        </h2>
        {action}
      </div>
      <p title={template.description} className="text-[13px] leading-snug text-muted-foreground md:h-8 md:truncate md:leading-8">
        {template.description}
      </p>
    </div>
  );
}
