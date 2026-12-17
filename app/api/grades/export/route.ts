import { handleRouteError } from "@/src/lib/api-errors";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { csvFilename, csvResponse } from "@/src/lib/csv";
import { buildGradeExportCsv } from "@/src/lib/grade-export";
import { buildGradeExportHtml } from "@/src/lib/grade-export-html";
import { getPlatformAccess, hasPlatformRole } from "@/src/lib/platform-admin";
import { buildGradeExport } from "@/src/server/grade-export";

/** Loading every student's gradebook runs several queries per student. */
export const maxDuration = 60;

/**
 * GET ?format=csv | html: the full gradebook of every graded student (Grade Editor → Download).
 * csv = one detailed row per student; html = the offline backup grade viewer.
 */
export async function GET(request: Request) {
  try {
    const userId = await requireUserId();
    const user = await syncUserProfile(userId);
    const access = await getPlatformAccess(user.email);
    if (!hasPlatformRole(access.role, "EXECUTIVE_PRODUCER")) {
      throw new Error("FORBIDDEN");
    }

    const format = new URL(request.url).searchParams.get("format");
    if (format !== "csv" && format !== "html") throw new Error("BAD_REQUEST");

    const data = await buildGradeExport();
    if (format === "csv") {
      return csvResponse(csvFilename("gradebook"), buildGradeExportCsv(data));
    }
    const filename = csvFilename("grade-viewer").replace(/\.csv$/, ".html");
    return new Response(buildGradeExportHtml(data), {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store"
      }
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
