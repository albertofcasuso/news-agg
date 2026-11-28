const tracking = new Set([
  "fbclid",
  "gclid",
  "dclid",
  "msclkid",
  "mc_cid",
  "mc_eid",
  "igshid",
  "yclid",
  "gbraid",
  "wbraid",
]);

export function webUrl(input: string, base?: string): URL | undefined {
  try {
    const value = new URL(input.trim(), base);
    if (
      !["http:", "https:"].includes(value.protocol) ||
      value.username ||
      value.password ||
      value.href.length > 2048
    )
      return;
    return value;
  } catch {
    return;
  }
}

export function normalizeArticleUrl(input: string): string | undefined {
  const value = webUrl(input);
  if (!value) return;
  value.hash = "";
  const rawQuery = value.search.slice(1);
  if (rawQuery) {
    const retained = rawQuery.split("&").filter((part) => {
      const key = new URLSearchParams(part).keys().next().value?.toLowerCase();
      return !key || (!key.startsWith("utm_") && !tracking.has(key));
    });
    value.search = retained.length ? "?" + retained.join("&") : "";
  }
  return value.href;
}

export async function sha256(input: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
