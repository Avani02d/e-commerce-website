function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatInr(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return "INR 0.00";
  return `INR ${num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function wrapHtml(title, bodyHtml) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:24px;background:#f5f3ee;color:#20211f;font-family:Arial,Helvetica,sans-serif;line-height:1.5;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #ded8cc;border-radius:12px;overflow:hidden;">
    <div style="background:#20211f;color:#f5f3ee;padding:18px 24px;">
      <strong style="font-size:18px;letter-spacing:0.04em;">SHOPWISE+</strong>
    </div>
    <div style="padding:24px;">
      <h1 style="margin:0 0 12px;font-size:20px;color:#20211f;">${escapeHtml(title)}</h1>
      ${bodyHtml}
    </div>
    <div style="padding:14px 24px;background:#f9f8f5;border-top:1px solid #ece7dc;font-size:12px;color:#62635f;">
      This is an automated message from Shopwise+. Please do not share passwords or one-time links with anyone.
    </div>
  </div>
</body>
</html>`;
}

function demoNoticeHtml(isDemo) {
  if (!isDemo) return "";
  return `<div style="margin:16px 0;padding:12px 14px;background:#fdf3ef;border:1px solid #e7b8a8;border-radius:8px;font-size:13px;color:#7a331d;">
    <strong>Demonstration Order:</strong> No real payment was collected and no physical goods will be shipped.
  </div>`;
}

function demoNoticeText(isDemo) {
  return isDemo
    ? "\n[Demonstration Order: No real payment was collected and no physical goods will be shipped.]\n"
    : "";
}

export function renderEmailTemplate(type, data = {}) {
  switch (type) {
    case "welcome": {
      const name = data.name || "there";
      const subject = "Welcome to Shopwise+";
      const text = `Hi ${name},\n\nWelcome to Shopwise+! Your account is ready. You can browse curated products, save your wishlist, compare items, and track orders.\n\nIf you did not create this account, please ignore this email.`;
      const html = wrapHtml(
        subject,
        `<p>Hi ${escapeHtml(name)},</p>
         <p>Welcome to Shopwise+! Your account is ready to browse curated essentials, save your wishlist, compare items, and track orders.</p>
         <p style="font-size:13px;color:#62635f;">If you did not create this account, you can safely ignore this email.</p>`
      );
      return { subject, text, html };
    }

    case "order_confirmation": {
      const ref = data.orderRef || "order";
      const isDemo = Boolean(data.isDemo);
      const total = formatInr(data.total);
      const methodLabel = data.paymentMethod === "online" || data.paymentMethod === "razorpay" ? "Online" : data.paymentMethod === "mock" ? "Mock (Demo)" : "Cash on Delivery (Demo)";
      const subject = isDemo ? `Demo order confirmed (${ref})` : `Order confirmed (${ref})`;
      const itemsText = Array.isArray(data.items)
        ? data.items.map((item) => `- ${item.name} x${item.quantity} (${formatInr(item.price)})`).join("\n")
        : "";
      const itemsHtml = Array.isArray(data.items)
        ? `<ul style="padding-left:18px;margin:12px 0;">${data.items
            .map((item) => `<li>${escapeHtml(item.name)} &times; ${escapeHtml(item.quantity)} (${escapeHtml(formatInr(item.price))})</li>`)
            .join("")}</ul>`
        : "";
      const discountLine = data.discountAmount > 0 ? `\nDiscount: -${formatInr(data.discountAmount / 100)}` : "";
      const text = `Your order ${ref} has been placed.\n\nMethod: ${methodLabel}\nItems:\n${itemsText}${discountLine}\nTotal: ${total}${demoNoticeText(isDemo)}`;
      const html = wrapHtml(
        subject,
        `<p>Your order <strong>${escapeHtml(ref)}</strong> has been placed.</p>
         <p><strong>Payment method:</strong> ${escapeHtml(methodLabel)}</p>
         ${itemsHtml}
         ${data.discountAmount > 0 ? `<p><strong>Discount:</strong> -${escapeHtml(formatInr(data.discountAmount / 100))}</p>` : ""}
         <p><strong>Total:</strong> ${escapeHtml(total)}</p>
         ${demoNoticeHtml(isDemo)}`
      );
      return { subject, text, html };
    }

    case "order_status": {
      const ref = data.orderRef || "order";
      const status = data.status || "updated";
      const isDemo = Boolean(data.isDemo);
      const subject = `Order ${ref} status: ${status}`;
      const text = `Your Shopwise+ order ${ref} status has been updated to: ${status}.${demoNoticeText(isDemo)}`;
      const html = wrapHtml(
        subject,
        `<p>Your order <strong>${escapeHtml(ref)}</strong> status is now <strong>${escapeHtml(status)}</strong>.</p>${demoNoticeHtml(isDemo)}`
      );
      return { subject, text, html };
    }

    case "order_cancelled": {
      const ref = data.orderRef || "order";
      const refundPending = data.paymentStatus === "refund_pending";
      const subject = `Order ${ref} cancelled`;
      const refundNote = refundPending
        ? "A captured online payment was recorded; refund status is marked as pending manual reconciliation."
        : "No payment refund is required.";
      const text = `Your Shopwise+ order ${ref} has been cancelled. ${refundNote}`;
      const html = wrapHtml(
        subject,
        `<p>Your order <strong>${escapeHtml(ref)}</strong> has been cancelled.</p>
         <p>${escapeHtml(refundNote)}</p>`
      );
      return { subject, text, html };
    }

    case "payment_confirmed": {
      const ref = data.orderRef || "order";
      const total = formatInr(data.total);
      const isDemo = Boolean(data.isDemo);
      const subject = isDemo ? `Demo payment recorded (${ref})` : `Payment confirmed (${ref})`;
      const text = `Payment for order ${ref} (${total}) has been recorded.${demoNoticeText(isDemo)}`;
      const html = wrapHtml(
        subject,
        `<p>Payment for order <strong>${escapeHtml(ref)}</strong> (${escapeHtml(total)}) has been recorded.</p>${demoNoticeHtml(isDemo)}`
      );
      return { subject, text, html };
    }

    case "password_reset": {
      const resetUrl = data.resetUrl || "[redacted reset link]";
      const subject = "Reset your Shopwise+ password";
      const text = `We received a request to reset your Shopwise+ password.\n\nReset link (valid for 30 minutes, single use):\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`;
      const linkHtml =
        resetUrl === "[redacted reset link]"
          ? `<p><em>[Redacted reset link]</em></p>`
          : `<p><a href="${escapeHtml(resetUrl)}" style="display:inline-block;padding:10px 18px;background:#b85c39;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">Reset Password</a></p>`;
      const html = wrapHtml(
        subject,
        `<p>We received a request to reset your Shopwise+ password.</p>
         <p>Use the link below within <strong>30 minutes</strong>. It can only be used once.</p>
         ${linkHtml}
         <p style="font-size:13px;color:#62635f;">If you did not request a password reset, you can safely ignore this email.</p>`
      );
      return { subject, text, html };
    }

    case "low_stock_alert": {
      const name = data.productName || "Product";
      const stock = data.stock ?? 0;
      const subject = `Low stock alert: ${name}`;
      const text = `Inventory notice: ${name} currently has ${stock} unit(s) remaining.`;
      const html = wrapHtml(
        subject,
        `<p>Inventory notice: <strong>${escapeHtml(name)}</strong> currently has <strong>${escapeHtml(stock)}</strong> unit(s) remaining.</p>`
      );
      return { subject, text, html };
    }

    default: {
      const subject = data.subject || "Shopwise+ notification";
      const text = data.text || "You have a new notification from Shopwise+.";
      return { subject, text, html: wrapHtml(subject, `<p>${escapeHtml(text)}</p>`) };
    }
  }
}
