import { Alert } from "@/components/kit/alert";

/** The round's AI policy, shown with the short answers and again next to the attestation. Nothing when the round has none. */
export function AiPolicy({ text }: { text: string }) {
  if (!text) return null;
  return (
    <Alert tone="warning" role="note" title="AI policy">
      <p className="whitespace-pre-line">{text}</p>
    </Alert>
  );
}
