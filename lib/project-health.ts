// Shared server-side health checks for project status surfaces. Endpoints are
// configured in site_settings.project_health, so the same checker and UI work
// for any project without hardcoding service names or URLs in components.
import { supabase } from "@/lib/db";
import { fetchValidated, validatePublicUrl } from "@/lib/net";

export type HealthLink = {
  name: string;
  url: string | null;
  note?: string;
};

// Supabase rows evolve faster than deployed bundles, so the stored config is
// read through a compatible shape and normalized on every request.
export type StoredHealthConfig = {
  label?: string;
  links?: HealthLink[];
  services?: HealthLink[];
  mode?: "single" | "services";
};

export type HealthConfig = {
  label?: string;
  links: HealthLink[];
};

export type LinkHealth = {
  name: string;
  url: string | null;
  status: "operational" | "down" | "unconfigured";
  httpStatus?: number;
  latencyMs?: number;
  note?: string;
};

export function normalizeHealthConfig(
  config: StoredHealthConfig,
): HealthConfig {
  const links = (config.links ?? config.services ?? []).filter(
    (link): link is HealthLink =>
      Boolean(link) && typeof link.name === "string",
  );
  return { label: config.label, links };
}

export function isServicesMode(links: HealthLink[]): boolean {
  return links.length > 1;
}

export async function getProjectHealthConfig(
  projectKey: string,
): Promise<HealthConfig | null> {
  const { data, error } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", "project_health")
    .maybeSingle();
  if (error || !data?.value) return null;

  const configs = data.value as Record<string, StoredHealthConfig>;
  const stored = configs[projectKey];
  if (!stored) return null;

  return normalizeHealthConfig(stored);
}

export async function checkLink(link: HealthLink): Promise<LinkHealth> {
  if (!link.url) {
    return {
      name: link.name,
      url: null,
      status: "unconfigured",
      note: link.note ?? "No endpoint configured",
    };
  }

  const started = Date.now();
  try {
    const url = await validatePublicUrl(link.url);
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
      name: link.name,
      url: link.url,
      status: operational ? "operational" : "down",
      httpStatus: response.status,
      latencyMs,
    };
  } catch (cause) {
    return {
      name: link.name,
      url: link.url,
      status: "down",
      latencyMs: Date.now() - started,
      note: cause instanceof Error ? cause.message : "Check failed",
    };
  }
}