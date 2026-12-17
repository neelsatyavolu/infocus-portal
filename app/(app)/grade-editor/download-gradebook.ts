import { toast } from "sonner";

const LABELS = { csv: "gradebook CSV", html: "backup grade viewer" } as const;

/**
 * Grade Editor → Download: the full gradebook as a detailed CSV or the offline backup grade
 * viewer (HTML). Every student's gradebook takes a few seconds to build, so a toast shows it working.
 */
export function downloadGradebook(format: "csv" | "html") {
  const work = fetch(`/api/grades/export?format=${format}`, { cache: "no-store" }).then(async (response) => {
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
      throw new Error(body.error?.message ?? `Couldn't build the ${LABELS[format]}.`);
    }
    const disposition = response.headers.get("Content-Disposition") ?? "";
    const fileName = /filename="([^"]+)"/.exec(disposition)?.[1] ?? `gradebook.${format}`;
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  });
  toast.promise(work, {
    loading: `Building the ${LABELS[format]}…`,
    success: `Downloaded the ${LABELS[format]}.`,
    error: (error: unknown) => (error instanceof Error ? error.message : `Couldn't build the ${LABELS[format]}.`)
  });
}
