/** On GitHub Actions, shows a failed check on the pull request itself, not only in the log. */
export function annotate(title, message) {
  if (process.env.GITHUB_ACTIONS !== "true") return;
  const escape = (text) => String(text).replace(/%/g, "%25").replace(/\r/g, "").replace(/\n/g, "%0A");
  console.log(`::error title=${escape(title).replace(/:/g, "%3A").replace(/,/g, "%2C")}::${escape(message)}`);
}
