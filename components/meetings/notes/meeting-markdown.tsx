import { parseAssistantReply, splitInlineBold } from "@/src/lib/assistant-format";
import { splitMarkdownSections } from "@/src/lib/meetings/notes-markdown";

/**
 * Renders the Scribe's summary/transcript markdown as plain React (no HTML injection):
 * "#" headings (a leading "Summary" is the card's own title), then paragraphs, bullets and **bold** via the assistant formatter.
 */

function Inline({ text }: { text: string }) {
  return (
    <>
      {splitInlineBold(text).map((part, i) =>
        part.bold ? (
          <strong key={i} className="font-semibold text-foreground">
            {part.text}
          </strong>
        ) : (
          <span key={i}>{part.text}</span>
        )
      )}
    </>
  );
}

export function MeetingMarkdown({ markdown }: { markdown: string }) {
  return (
    <div className="space-y-6 text-[15px] leading-relaxed text-subtle">
      {splitMarkdownSections(markdown).map((section, si) => (
        <section key={si} className="space-y-2">
          {section.heading && !(si === 0 && /^summary$/i.test(section.heading.trim())) ? (
            <h3 className="text-[15px] font-semibold text-foreground">{section.heading}</h3>
          ) : null}
          {parseAssistantReply(section.body).map((block, bi) =>
            block.type === "ul" ? (
              <ul key={bi} className="list-disc space-y-1 pl-5">
                {block.items.map((item, ii) => (
                  <li key={ii}>
                    <Inline text={item} />
                  </li>
                ))}
              </ul>
            ) : (
              <p key={bi}>
                <Inline text={block.text} />
              </p>
            )
          )}
        </section>
      ))}
    </div>
  );
}
