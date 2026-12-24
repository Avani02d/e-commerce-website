const ALLOWED_EMAIL_MODES = new Set(["disabled", "preview", "live"]);

export function getEmailMode() {
  const raw = (process.env.EMAIL_MODE || "disabled").trim().toLowerCase();
  if (!ALLOWED_EMAIL_MODES.has(raw)) {
    throw new Error(`Unsupported EMAIL_MODE "${raw}". Use "disabled", "preview", or "live".`);
  }
  return raw;
}

export async function sendEmail({ to, subject, text, html }) {
  const mode = getEmailMode();
  if (mode === "disabled") {
    return { delivered: false, status: "disabled", mode, errorCategory: null };
  }
  if (mode === "preview") {
    return { delivered: false, status: "preview", mode, errorCategory: null };
  }

  // Live email delivery via Resend REST API (zero extra dependency, bounded timeout).
  const provider = (process.env.EMAIL_PROVIDER || "resend").trim().toLowerCase();
  const apiKey = (process.env.EMAIL_API_KEY || "").trim();
  const fromAddress = (process.env.EMAIL_FROM || "").trim();
  const fromName = (process.env.EMAIL_FROM_NAME || "Shopwise+").trim();

  if (provider !== "resend") {
    return { delivered: false, status: "failed", mode, errorCategory: "unsupported_provider" };
  }
  if (!apiKey || !fromAddress) {
    return { delivered: false, status: "failed", mode, errorCategory: "missing_credentials" };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: `${fromName} <${fromAddress}>`,
        to: [to],
        subject,
        text,
        html
      }),
      signal: AbortSignal.timeout(8000)
    });

    if (!response.ok) {
      const category = response.status === 401 || response.status === 403
        ? "auth_error"
        : response.status === 429
          ? "rate_limited"
          : response.status >= 500
            ? "provider_unavailable"
            : "provider_rejected";
      return { delivered: false, status: "failed", mode, errorCategory: category };
    }
    return { delivered: true, status: "sent", mode, errorCategory: null };
  } catch (error) {
    const category = error?.name === "TimeoutError" || error?.name === "AbortError" ? "timeout" : "network_error";
    return { delivered: false, status: "failed", mode, errorCategory: category };
  }
}
