"use client";

import { Image as ImageIcon, Pencil } from "lucide-react";
import { KeyValueList } from "@/components/kit/key-value";
import { Panel } from "@/components/kit/panel";
import { StatusTag } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";

/**
 * "What airs": the Final Cut's headline, the anchors' toss and the thumbnail frame, with Edit toss / Add a toss
 * and Choose thumbnail actions. A missing toss or thumbnail is a tag beside the title plus one line saying why it
 * matters. Hidden when there is nothing to show and the viewer can't add a toss.
 */
export function FinalCutShowCard({
  headline,
  toss,
  canEdit,
  onEdit,
  thumbnail,
  className
}: {
  headline: string | null;
  toss: string;
  canEdit: boolean;
  onEdit: () => void;
  /** Present once there is a Final Cut: its poster and whether the group picked that frame. */
  thumbnail?: { url: string | null; chosen: boolean; onChoose: (() => void) | null };
  className?: string;
}) {
  const missingToss = !toss.trim();
  if (!headline && missingToss && !canEdit) return null;
  const missingThumbnail = Boolean(thumbnail && !thumbnail.chosen);

  return (
    <Panel
      title="What airs"
      titleAs="h2"
      status={
        missingToss || missingThumbnail ? (
          <span className="flex flex-wrap gap-x-3 gap-y-1">
            {missingToss ? <StatusTag tone="warning">No toss</StatusTag> : null}
            {missingThumbnail ? <StatusTag tone="warning">No thumbnail</StatusTag> : null}
          </span>
        ) : null
      }
      padding="md"
      className={className}
      footer={
        canEdit || thumbnail?.onChoose ? (
          <span className="flex flex-wrap gap-2">
            {thumbnail?.onChoose ? (
              <Button type="button" size="sm" variant="outline" className="max-sm:h-11" onClick={thumbnail.onChoose}>
                <ImageIcon aria-hidden />
                {thumbnail.chosen ? "Change thumbnail" : "Choose thumbnail"}
              </Button>
            ) : null}
            {canEdit ? (
              <Button type="button" size="sm" variant="outline" className="max-sm:h-11" onClick={onEdit}>
                <Pencil aria-hidden />
                {missingToss ? "Add a toss" : "Edit toss"}
              </Button>
            ) : null}
          </span>
        ) : null
      }
    >
      <KeyValueList
        layout="stacked"
        divided={false}
        className="-my-2 space-y-2"
        items={[
          {
            key: "headline",
            label: "Headline",
            value: <span className="text-base font-medium text-foreground">{headline}</span>,
            hidden: !headline
          },
          {
            key: "toss",
            label: "Toss",
            value: missingToss ? (
              <span className="text-muted-foreground">
                No toss yet. The anchors read it right before this package airs.
              </span>
            ) : (
              <span className="whitespace-pre-line leading-relaxed">{toss}</span>
            )
          },
          {
            key: "thumbnail",
            label: "Thumbnail",
            hidden: !thumbnail,
            value:
              thumbnail?.chosen && thumbnail.url ? (
                // eslint-disable-next-line @next/next/no-img-element -- signed Drive URL, not optimizable
                <img
                  src={thumbnail.url}
                  alt="Chosen thumbnail frame"
                  className="aspect-video w-full max-w-xs rounded-md bg-black object-cover"
                />
              ) : (
                <span className="text-muted-foreground">
                  {thumbnail?.chosen
                    ? "Chosen. The preview is still loading."
                    : "No thumbnail yet. Pick the frame YouTube and infocusnews.tv show for this package."}
                </span>
              )
          }
        ]}
      />
    </Panel>
  );
}
