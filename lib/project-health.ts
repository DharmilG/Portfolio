// Shared server-side health checks for project status surfaces. Endpoints are
// configured in site_settings.project_health, so the same checker and UI work
// for any project without hardcoding service names or URLs in components.
import { supabase } from "@/lib/db";
import { fetchValidated, validatePublicUrl } from "@/lib/net";

export type HealthService = {
  name: string;
  url: string | null;
  note?: string;
};

export type HealthConfig = {
  label?: string;
  mode?: "single" | "services";
  services: HealthService[];
};

export type ServiceHealth = {
  name: string;
  url: string | null;
  status: "operational" | "down" | "unconfigured";
  httpStatus?: number;
  latencyMs?: number;
  note?: string;
};

export async function getProjectHealthConfig(
  projectKey: string,
): Promise<HealthConfig | null> {
  const { data, error } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", "project_health")
    .maybeSingle();
  if (error || !data?.value) return null;

  const configs = data.value as Record<string, HealthConfig>;
  return configs[projectKey] ?? null;
}

export async function checkService(
  service: HealthService,
): Promise<ServiceHealth> {
  if (!service.url) {
    return {
      name: service.name,
      url: null,
      status: "unconfigured",
      note: service.note ?? "No health endpoint configured",
    };
  }

  const started = Date.now();
  try {
    const url = await validatePublicUrl(service.url);
    const { response } = await fetchValidated(
      url,
      {
        method: "GET",
        signal: AbortSignal.timeout(5_000),
        headers: {
          "user-agent": "PortfolioHealthCheck/1.0",
          accept: "text/html,application/json,*/*",
        },
      },
      2,
    );
    const latencyMs = Date.now() - started;
    const operational = response.status >= 200 && response.status < 400;
    if (response.body) await response.body.cancel().catch(() => {});

    return {
      name: service.name,
      url: service.url,
      status: operational ? "operational" : "down",
      httpStatus: response.status,
      latencyMs,
    };
  } catch (cause) {
    return {
      name: service.name,
      url: service.url,
      status: "down",
      latencyMs: Date.now() - started,
      note: cause instanceof Error ? cause.message : "Check failed",
    };
  }
}
