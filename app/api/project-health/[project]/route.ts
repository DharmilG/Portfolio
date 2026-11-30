// GET /api/project-health/:project — live status for one project's configured
// services. Every URL comes from site_settings, never from the request, and
// lib/net validates each hop before it is fetched.
import { NextResponse } from "next/server";
import { checkService, getProjectHealthConfig } from "@/lib/project-health";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ project: string }> },
) {
  const { project } = await params;
  const config = await getProjectHealthConfig(project);
  if (!config) {
    return NextResponse.json(
      { error: "unknown project" },
      { status: 404, headers: NO_STORE },
    );
  }

  const services = await Promise.all(config.services.map(checkService));
  const mode =
    config.mode ?? (config.services.length > 1 ? "services" : "single");
  return NextResponse.json(
    {
      project,
      label: config.label ?? project,
      mode,
      checkedAt: new Date().toISOString(),
      services,
    },
    { headers: NO_STORE },
  );
}
