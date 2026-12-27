/**
 * Opens a URL (or reloads, when `url` is null) and waits until the page has what it asked the API for.
 *
 * Used instead of Playwright's "networkidle", which counts every connection and times out without
 * saying why. There are no retries: if something hangs, the error names the request.
 */
export async function visit(page, url, { timeout = 20000, quietMs = 300 } = {}) {
  const pending = new Map();
  let lastChange = Date.now();
  const onRequest = (request) => {
    if (!new URL(request.url()).pathname.startsWith("/api/")) return;
    pending.set(request, Date.now());
    lastChange = Date.now();
  };
  const onDone = (request) => {
    if (pending.delete(request)) lastChange = Date.now();
  };
  const describe = () =>
    [...pending].map(([r, since]) => `${r.method()} ${new URL(r.url()).pathname} (${Date.now() - since} ms)`).join(", ") || "none";

  page.on("request", onRequest);
  page.on("requestfinished", onDone);
  page.on("requestfailed", onDone);
  const deadline = Date.now() + timeout;
  try {
    if (url) await page.goto(url, { waitUntil: "load", timeout });
    else await page.reload({ waitUntil: "load", timeout });
    while (pending.size || Date.now() - lastChange < quietMs) {
      if (Date.now() > deadline) throw new Error("the API did not answer in time");
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  } catch (error) {
    const state = await Promise.race([
      page.evaluate(() => `${location.pathname}, ${document.readyState}`),
      new Promise((resolve) => setTimeout(() => resolve("page not responding"), 2000))
    ]).catch((e) => e.message.split("\n")[0]);
    throw new Error(`visit(${url || "reload"}): ${error.message.split("\n")[0]} | page: ${state} | pending API requests: ${describe()}`);
  } finally {
    page.off("request", onRequest);
    page.off("requestfinished", onDone);
    page.off("requestfailed", onDone);
  }
}
