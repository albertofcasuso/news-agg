const zone = "Europe/Madrid";
const localDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone: zone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const offset = new Intl.DateTimeFormat("en", { timeZone: zone, timeZoneName: "longOffset" });
function offsetMs(at: number): number {
  const token = offset.formatToParts(at).find((part) => part.type === "timeZoneName")?.value;
  const match = /([+-])(\d\d):(\d\d)$/.exec(token ?? "");
  return match
    ? (match[1] === "-" ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3])) * 60_000
    : 0;
}
export function dayStart(day: string, following = false): number {
  const utc = Date.parse(day + "T00:00:00Z") + (following ? 86_400_000 : 0);
  return utc - offsetMs(utc - offsetMs(utc));
}
export function todayStart(now: number) {
  return dayStart(localDate.format(now));
}
