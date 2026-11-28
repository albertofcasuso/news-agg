import { expect, it, vi } from "vitest";
import { publicAddress, makeDestinationPolicy } from "./destination-policy";
import { feedDestination } from "../domain/destination";
import { dayStart } from "../../../shared/application/dates";
import { retryDelay } from "../../ingestion/domain/rules";

it.each([
  "127.0.0.1",
  "10.2.3.4",
  "100.64.12.14",
  "198.19.0.2",
  "192.88.99.1",
  "::1",
  "::ffff:192.168.0.1",
  "fc00::1",
  "fe80::1",
  "2001:db8::1",
  "2002:c0a8:1::",
  "3fff::4",
])("rejects nonpublic address %s", (ip) => expect(publicAddress(ip)).toBe(false));
it.each(["1.1.1.1", "8.8.8.8", "2606:4700:4700::1111"])("recognizes public address %s", (ip) =>
  expect(publicAddress(ip)).toBe(true),
);
it.each([
  "https://user:pass@paper.org/rss",
  "http://paper.org/rss",
  "https://paper.org:444/rss",
  "https://0x7f000001/rss",
  "https://localhost",
  "https://device.local",
])("rejects unsafe URL %s", (url) => expect(() => feedDestination(url)).toThrow());
it("checks both DNS families before approval and rejects mixed private answers", async () => {
  const mock = vi.fn<typeof fetch>().mockImplementation(async (input) => {
    const query = new URL(String(input));
    const ipv4 = query.searchParams.get("type") === "1";
    return Response.json({
      Status: 0,
      Answer: [{ type: ipv4 ? 1 : 28, data: ipv4 ? "1.1.1.1" : "fd00::2" }],
    });
  });
  const policy = makeDestinationPolicy(mock, ["panel.paper.org"]);
  await expect(
    policy.verifyOrigin("https://paper.org", AbortSignal.timeout(500)),
  ).rejects.toMatchObject({ code: "UNSAFE_DESTINATION" });
  expect(mock).toHaveBeenCalledTimes(2);
  expect(() => policy.parseOrigin("https://panel.paper.org")).toThrow();
  expect(() => policy.parseOrigin("https://paper.org/path")).toThrow();
});
it("computes the Madrid day before the DST change", () => {
  expect(new Date(dayStart("2026-03-29")).toISOString()).toBe("2026-03-28T23:00:00.000Z");
  expect(new Date(dayStart("2026-03-29", true)).toISOString()).toBe("2026-03-29T22:00:00.000Z");
});
it("calculates bounded retry jitter for permitted attempts", () => {
  expect(retryDelay(1, 0)).toBe(30_000);
  expect(retryDelay(3, 0.5)).toBe(127_500);
});
