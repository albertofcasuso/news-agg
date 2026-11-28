export interface DestinationPolicy {
  parseOrigin(input: string): string;
  verifyOrigin(origin: string, signal: AbortSignal): Promise<void>;
}
