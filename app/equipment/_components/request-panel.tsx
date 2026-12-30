"use client";

import type { FormEvent } from "react";
import { ClipboardList, X } from "lucide-react";
import { EmptyState } from "@/components/kit/empty-state";
import { Panel } from "@/components/kit/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { FormStatus } from "@/components/equipment/equipment-api";
import { MotionList } from "@/components/equipment/motion-list";
import { StatusAlert } from "@/components/equipment/status-alert";
import { isoToPacificWallTime } from "@/src/lib/meetings/client/time";
import type { PublicItem } from "./request-catalog";

export const REQUEST_FORM_ID = "equipment-request-form";

export type RequestFields = {
  studentName: string;
  studentId: string;
  email: string;
  /** Pacific wall times from datetime-local inputs, "2026-11-17T15:30". */
  pickupAt: string;
  returnAt: string;
};

/**
 * "Your request": the picked items, who is asking, and Submit. The sticky rail beside the catalog
 * on desktop: never taller than the screen, the picked list and fields scroll inside it, and the
 * result and Submit stay pinned at its foot, so they are in view on short laptop screens. Under
 * the catalog on phones, where Submit moves to the StickyActionBar.
 */
export function RequestPanel({
  items,
  selected,
  onRemove,
  onClear,
  form,
  onFormChange,
  onSubmit,
  status,
  busy
}: {
  items: PublicItem[];
  selected: string[];
  onRemove: (barcode: string) => void;
  onClear: () => void;
  form: RequestFields;
  onFormChange: (field: keyof RequestFields, value: string) => void;
  onSubmit: (event: FormEvent) => void;
  status: FormStatus;
  busy: boolean;
}) {
  const minPickup = isoToPacificWallTime(new Date().toISOString());
  return (
    <Panel
      id="your-request"
      title="Your request"
      titleAs="h2"
      count={selected.length}
      actions={
        <Button type="button" variant="ghost" size="sm" onClick={onClear} disabled={selected.length === 0}>
          Clear items
        </Button>
      }
      padding="none"
      className="lg:max-h-[calc(100dvh-var(--app-header-h,0px)-2rem)]"
      bodyClassName="flex flex-col lg:min-h-0"
    >
      <form id={REQUEST_FORM_ID} onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <div className="space-y-4 px-4 pb-4 pt-2 md:px-6 md:pb-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          <MotionList
            label="Selected items"
            items={selected}
            rowKey={(barcode) => barcode}
            empty={<EmptyState size="inline" icon={ClipboardList} title="No items selected." description="Add gear from the list." />}
            renderRow={(barcode) => {
              const item = items.find((entry) => entry.barcode === barcode);
              const label = item ? item.name : barcode;
              return (
                <div className="flex min-h-14 items-center gap-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm text-foreground">{label}</p>
                    {item ? (
                      <p className="break-all font-mono text-xs tabular-nums text-muted-foreground">{item.barcode}</p>
                    ) : null}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="-mr-2 shrink-0 max-md:h-11 max-md:w-11"
                    aria-label={`Remove ${label}`}
                    onClick={() => onRemove(barcode)}
                  >
                    <X aria-hidden />
                  </Button>
                </div>
              );
            }}
          />

          <div className="space-y-2">
            <Label htmlFor="request-name">Name</Label>
            <Input
              id="request-name"
              value={form.studentName}
              onChange={(event) => onFormChange("studentName", event.target.value)}
              autoComplete="name"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="request-student">Student ID</Label>
            <Input
              id="request-student"
              value={form.studentId}
              onChange={(event) => onFormChange("studentId", event.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="request-email">Email</Label>
            <Input
              id="request-email"
              type="email"
              value={form.email}
              onChange={(event) => onFormChange("email", event.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <div className="space-y-2">
              <Label htmlFor="request-pickup">Pickup (Pacific)</Label>
              <Input
                id="request-pickup"
                type="datetime-local"
                value={form.pickupAt}
                min={minPickup}
                onChange={(event) => onFormChange("pickupAt", event.target.value)}
                required
                className="block md:leading-7"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="request-return">Return (Pacific)</Label>
              <Input
                id="request-return"
                type="datetime-local"
                value={form.returnAt}
                min={form.pickupAt || minPickup}
                onChange={(event) => onFormChange("returnAt", event.target.value)}
                required
                className="block md:leading-7"
              />
            </div>
          </div>

          {/* Phones: the result shows here (and, as a short line, beside Submit in the action bar). */}
          <StatusAlert status={status} compact className="lg:hidden" />
        </div>

        <div className="hidden shrink-0 space-y-3 border-t border-border p-6 pt-5 lg:block">
          <StatusAlert status={status} compact />
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Submitting…" : "Submit request"}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
