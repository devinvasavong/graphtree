/**
 * There are no accounts, so the API only answers this machine. Checking the Host and
 * Origin headers stops other websites from reaching it through the visitor's browser.
 */
export function refusal(headers: Headers, allowed = ""): string | null {
  const host = headers.get("host") ?? "";
  const name = host.replace(/:\d+$/, "").toLowerCase();
  const extra = allowed.split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  if (!["localhost", "127.0.0.1", "[::1]", ...extra].includes(name)) return "This host is not allowed.";
  const origin = headers.get("origin");
  if (origin && URL.parse(origin)?.host !== host) return "Cross-origin requests are not allowed.";
  return null;
}
