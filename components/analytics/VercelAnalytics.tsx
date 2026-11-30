"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

function stripQueryAndHash(event: BeforeSendEvent): BeforeSendEvent {
  try {
    return { ...event, url: new URL(event.url).pathname };
  } catch {
    return event;
  }
}

export default function VercelAnalytics() {
  return <Analytics mode="production" beforeSend={stripQueryAndHash} />;
}
