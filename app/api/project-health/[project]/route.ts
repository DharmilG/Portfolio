// GET /api/project-health/:project — live status for one project's configured
// links. Every URL comes from site_settings, never from the request, and
// lib/net validates each hop before it is fetched.
import { NextResponse } from "next/server";
import { checkLink, getProjectHealthConfig, isServicesMode } from "@/lib/project-health";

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

  const links = await Promise.all(config.links.map(checkLink));
  return NextResponse.json(
    {
      project,
      label: config.label ?? project,
      mode: isServicesMode(config.links) ? "services" : "single",
      checkedAt: new Date().toISOString(),
      links,
    },
    { headers: NO_STORE },
  );
}