import { AppError } from "../../../shared/domain/errors";
import type { DestinationPolicy } from "../domain/ports";
import { externalHost, feedDestination } from "../domain/destination";

export type Fetcher = typeof fetch;
const v4Special = [
  [0, 0, 0, 8],
  [10, 0, 0, 8],
  [100, 64, 0, 10],
  [127, 0, 0, 8],
  [169, 254, 0, 16],
  [172, 16, 0, 12],
  [192, 0, 0, 24],
  [192, 0, 2, 24],
  [192, 88, 99, 24],
  [192, 168, 0, 16],
  [198, 18, 0, 15],
  [198, 51, 100, 24],
  [203, 0, 113, 24],
  [224, 0, 0, 3],
] as const;
export function publicAddress(value: string): boolean {
  if (!value.includes(":")) {
    if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(value)) return false;
    const octets = value.split(".").map(Number);
    if (octets.some((octet) => octet > 255)) return false;
    const [a = 0, b = 0, c = 0] = octets;
    return !v4Special.some(([first, second, third, size]) => {
      const shift = 24 - size;
      return (
        ((a << 16) | (b << 8) | c) >> shift === ((first << 16) | (second << 8) | third) >> shift
      );
    });
  }
  if (!/^[\da-f:.]+$/i.test(value)) return false;
  let normal: string;
  try {
    normal = new URL("https://[" + value + "]/").hostname.slice(1, -1);
  } catch {
    return false;
  }
  const [first = "", second = "0"] = normal.split(":");
  return (
    /^[23][a-f\d]{3}$/i.test(first) &&
    !["2002", "3fff"].includes(first) &&
    !(first === "2001" && (Number.parseInt(second || "0", 16) <= 0x1ff || second === "db8"))
  );
}

export function makeDestinationPolicy(
  fetcher: Fetcher,
  blockedHosts: readonly string[],
): DestinationPolicy {
  function checkHost(host: string) {
    if (!externalHost(host) || blockedHosts.includes(host))
      throw new AppError("UNSAFE_DESTINATION");
  }
  return {
    parseOrigin(input) {
      const url = feedDestination(input);
      checkHost(url.hostname);
      if (url.pathname !== "/" || url.search || input.includes("#"))
        throw new AppError("BAD_INPUT");
      return url.origin;
    },
    async verifyOrigin(origin, signal) {
      const host = feedDestination(origin).hostname;
      checkHost(host);
      const replies = await Promise.all(
        [1, 28].map(async (type) => {
          const query = new URL("https://cloudflare-dns.com/dns-query");
          query.searchParams.set("name", host);
          query.searchParams.set("type", String(type));
          try {
            const response = await fetcher(query, {
              headers: { accept: "application/dns-json" },
              redirect: "manual",
              signal,
            });
            if (!response.ok) throw new AppError("DNS_FAILURE", true);
            return await response.json<{
              Status?: number;
              Answer?: { type: number; data: string }[];
            }>();
          } catch {
            throw new AppError("DNS_FAILURE", true);
          }
        }),
      );
      if (
        replies.some(
          (reply) => reply.Status !== 0 || (reply.Answer && !Array.isArray(reply.Answer)),
        )
      )
        throw new AppError("DNS_FAILURE", true);
      const records = replies.flatMap((reply) => reply.Answer ?? []);
      let found = false;
      for (const answer of records) {
        if (typeof answer?.data !== "string") throw new AppError("DNS_FAILURE", true);
        if (answer.type === 5) checkHost(answer.data.toLowerCase().replace(/\.$/, ""));
        if (answer.type === 1 || answer.type === 28) {
          if (!publicAddress(answer.data)) throw new AppError("UNSAFE_DESTINATION");
          found = true;
        }
      }
      if (!found) throw new AppError("DNS_FAILURE", true);
    },
  };
}
