import { AppError } from "../../../shared/domain/errors";

const internalSuffix =
  /(?:^|\.)(?:localhost|local|localhost\.localdomain|internal|intranet|home\.arpa|onion|test|invalid|example|lan|corp)$/i;
const hostPattern =
  /^(?=.{1,253}$)(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z](?:[a-z\d-]{0,61}[a-z\d])?$/i;
export function externalHost(host: string): boolean {
  return (
    hostPattern.test(host) &&
    !internalSuffix.test(host) &&
    !host.endsWith(".workers.dev") &&
    !host.endsWith(".cloudflareaccess.com")
  );
}

export function feedDestination(input: string): URL {
  let destination: URL;
  try {
    destination = new URL(input);
  } catch {
    throw new AppError("UNSAFE_DESTINATION");
  }
  if (
    destination.protocol !== "https:" ||
    destination.port ||
    destination.username ||
    destination.password ||
    destination.href.length > 2048 ||
    !externalHost(destination.hostname)
  ) {
    throw new AppError("UNSAFE_DESTINATION");
  }
  destination.hash = "";
  return destination;
}
