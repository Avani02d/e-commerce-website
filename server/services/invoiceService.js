import PDFDocument from "pdfkit";

function cleanPdfText(value, maxLen = 240) {
  if (value === null || value === undefined) return "";
  return String(value).replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, maxLen);
}

function formatInr(amount) {
  return `INR ${Number(amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Generates an in-memory PDF Buffer from an immutable Order document snapshot.
 * Never writes to temporary disk storage.
 * Clearly labels simulated COD/mock orders as Demonstration Order Summaries (not tax invoices).
 */
export function buildOrderPdfBuffer(order) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const isGenuinePaid = order.paymentMethod === "razorpay" && order.paymentStatus === "paid";
    const ref = order._id.toString().slice(-8).toUpperCase();
    const docTitle = isGenuinePaid ? "Payment Receipt & Order Summary" : "Demonstration Order Summary";

    // Header
    doc.fontSize(22).fillColor("#20211f").text("shopwise+");
    doc.fontSize(12).fillColor("#b85c39").text(docTitle);
    doc.moveDown(0.5);
    doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor("#dfddd6").stroke();
    doc.moveDown(0.8);

    // Order meta
    doc.fontSize(10).fillColor("#20211f");
    doc.text(`Order Reference: #${ref}`);
    doc.text(`Order Date: ${new Date(order.createdAt).toUTCString()}`);
    doc.text(`Order Status: ${cleanPdfText(order.status).toUpperCase()}`);
    doc.text(`Payment Method: ${cleanPdfText(order.paymentMethod).toUpperCase()}`);
    doc.text(`Payment Status: ${cleanPdfText(order.paymentStatus).toUpperCase()}`);
    if (order.couponCode) {
      doc.text(`Applied Coupon: ${cleanPdfText(order.couponCode)}`);
    }
    doc.moveDown(0.8);

    // Shipping details
    const addr = order.shippingAddress || {};
    doc.fontSize(11).fillColor("#20211f").text("Shipping Details", { underline: true });
    doc.fontSize(10).fillColor("#444440");
    doc.text(cleanPdfText(addr.name));
    doc.text(cleanPdfText(addr.line1));
    if (addr.line2) doc.text(cleanPdfText(addr.line2));
    doc.text(`${cleanPdfText(addr.city)}${addr.state ? `, ${cleanPdfText(addr.state)}` : ""} ${cleanPdfText(addr.postalCode)}`);
    doc.text(cleanPdfText(addr.country || "India"));
    doc.moveDown(1);

    // Items table header
    const tableTop = doc.y;
    doc.fontSize(10).fillColor("#20211f");
    doc.text("Item", 50, tableTop, { width: 250 });
    doc.text("Qty", 310, tableTop, { width: 50, align: "right" });
    doc.text("Unit Price", 370, tableTop, { width: 80, align: "right" });
    doc.text("Line Total", 460, tableTop, { width: 85, align: "right" });
    doc.moveTo(50, tableTop + 16).lineTo(545, tableTop + 16).strokeColor("#20211f").stroke();

    let y = tableTop + 26;
    for (const item of order.items || []) {
      const name = cleanPdfText(item.name, 140);
      const qty = Number(item.quantity || 1);
      const unit = Number(item.price || 0);
      const lineTotal = unit * qty;
      const itemHeight = Math.max(20, doc.heightOfString(name, { width: 250 }) + 8);

      if (y + itemHeight > 720) {
        doc.addPage();
        y = 50;
      }

      doc.fontSize(10).fillColor("#20211f");
      doc.text(name, 50, y, { width: 250 });
      doc.text(String(qty), 310, y, { width: 50, align: "right" });
      doc.text(formatInr(unit), 370, y, { width: 80, align: "right" });
      doc.text(formatInr(lineTotal), 460, y, { width: 85, align: "right" });
      y += itemHeight;
      doc.moveTo(50, y - 4).lineTo(545, y - 4).strokeColor("#eee9df").stroke();
    }

    if (y > 680) {
      doc.addPage();
      y = 50;
    }

    // Totals (from immutable snapshot)
    const discountRupees = Number(order.discountAmount || 0) / 100;
    const subtotalRupees = order.subtotal !== undefined && order.subtotal !== null
      ? Number(order.subtotal)
      : Number(order.total || 0) + discountRupees;

    y += 12;
    doc.fontSize(10).fillColor("#444440");
    doc.text("Subtotal:", 350, y, { width: 100, align: "right" });
    doc.text(formatInr(subtotalRupees), 460, y, { width: 85, align: "right" });
    y += 18;

    if (discountRupees > 0) {
      doc.fillColor("#26593f");
      doc.text(`Discount${order.couponCode ? ` (${cleanPdfText(order.couponCode)})` : ""}:`, 330, y, { width: 120, align: "right" });
      doc.text(`-${formatInr(discountRupees)}`, 460, y, { width: 85, align: "right" });
      y += 18;
    }

    doc.fontSize(12).fillColor("#20211f");
    doc.text("Total:", 350, y, { width: 100, align: "right" });
    doc.text(formatInr(order.total), 460, y, { width: 85, align: "right" });
    y += 32;

    // Disclaimer box
    doc.rect(50, y, 495, isGenuinePaid ? 46 : 62).fillAndStroke("#f5f3ee", "#dfddd6");
    doc.fontSize(9).fillColor("#5c5c55");
    if (isGenuinePaid) {
      doc.text(
        "This receipt reflects your recorded order snapshot. It is not a GST tax invoice.",
        62,
        y + 14,
        { width: 470 }
      );
    } else {
      doc.text(
        "DEMONSTRATION DOCUMENT — NOT A TAX INVOICE.\nNo real payment was collected and no physical goods will be shipped. Generated from the Shopwise+ portfolio demonstration platform.",
        62,
        y + 12,
        { width: 470 }
      );
    }

    doc.end();
  });
}
