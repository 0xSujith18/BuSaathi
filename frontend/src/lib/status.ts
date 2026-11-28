/** Single source of truth for status vocabulary used across dashboards. */
export type Tone = "neutral" | "info" | "success" | "warning" | "danger";

export const TRIP_STATUS = {
  NOT_STARTED: { label: "Not started", tone: "neutral" },
  ON_ROUTE: { label: "On route", tone: "success" },
  APPROACHING_STOP: { label: "Approaching stop", tone: "info" },
  DELAYED: { label: "Delayed", tone: "warning" },
  LOCATION_UNAVAILABLE: { label: "Location unavailable", tone: "danger" },
  COMPLETED: { label: "Completed", tone: "neutral" },
} as const satisfies Record<string, { label: string; tone: Tone }>;

export const REQUEST_STATUS = {
  PENDING: { label: "Pending", tone: "warning" },
  MONITORING: { label: "Monitoring", tone: "info" },
  ANNOUNCED: { label: "Announced", tone: "info" },
  ACKNOWLEDGED: { label: "Acknowledged", tone: "info" },
  ACCEPTED: { label: "Accepted", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
  COMPLETED: { label: "Completed", tone: "success" },
  EXPIRED: { label: "Expired", tone: "neutral" },
} as const satisfies Record<string, { label: string; tone: Tone }>;

export type TripStatusKey = keyof typeof TRIP_STATUS;
export type RequestStatusKey = keyof typeof REQUEST_STATUS;

export const toneOf = (kind: "trip" | "request", key: string): { label: string; tone: Tone } => {
  const table: Record<string, { label: string; tone: Tone }> = kind === "trip" ? TRIP_STATUS : REQUEST_STATUS;
  return table[key] ?? { label: key, tone: "neutral" };
};
