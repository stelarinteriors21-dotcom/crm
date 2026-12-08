export const WHATSAPP_24H_WINDOW_MS = 24 * 60 * 60 * 1000;

export interface WhatsAppWindowStatus {
  isOpen: boolean;
  lastInboundAt: string | null;
  expiresAt: string | null;
  remainingMs: number;
  remainingLabel: string;
}

export function formatRemainingDuration(ms: number): string {
  if (ms <= 0) return "0m";
  const totalMinutes = Math.floor(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${Math.max(1, minutes)}m`;
}

/**
 * Computes Meta's 24-hour customer service window status from a lead's WhatsApp logs
 * or an explicit `lastInboundAt` timestamp.
 */
export function computeWhatsApp24hWindow(
  messages?: Array<{ direction?: string | null; createdAt?: string | Date | null }> | null,
  explicitLastInboundAt?: string | Date | null,
  nowMs: number = Date.now()
): WhatsAppWindowStatus {
  let latestInboundMs = 0;

  if (explicitLastInboundAt) {
    const t = new Date(explicitLastInboundAt).getTime();
    if (!isNaN(t) && t > latestInboundMs) latestInboundMs = t;
  }

  if (Array.isArray(messages)) {
    for (const m of messages) {
      if (String(m?.direction || "").toUpperCase() !== "INBOUND") continue;
      if (!m?.createdAt) continue;
      const t = new Date(m.createdAt).getTime();
      if (!isNaN(t) && t > latestInboundMs) {
        latestInboundMs = t;
      }
    }
  }

  if (!latestInboundMs) {
    return {
      isOpen: false,
      lastInboundAt: null,
      expiresAt: null,
      remainingMs: 0,
      remainingLabel: "No client reply yet",
    };
  }

  const expiresMs = latestInboundMs + WHATSAPP_24H_WINDOW_MS;
  const remainingMs = Math.max(0, expiresMs - nowMs);
  const isOpen = remainingMs > 0;

  return {
    isOpen,
    lastInboundAt: new Date(latestInboundMs).toISOString(),
    expiresAt: new Date(expiresMs).toISOString(),
    remainingMs,
    remainingLabel: isOpen ? `${formatRemainingDuration(remainingMs)} left` : "Expired (>24h)",
  };
}
