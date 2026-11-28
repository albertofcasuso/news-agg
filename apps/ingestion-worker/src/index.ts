import { composeServices } from "@news/backend";
import type { IngestionMessage } from "@news/backend";
import { hasId } from "@news/contracts";

interface Env {
  DB: D1Database;
  INGESTION_QUEUE: Queue<IngestionMessage>;
  DLQ_NAME: string;
  BLOCKED_FEED_HOSTS?: string;
  HISTORY_RETENTION_DAYS?: string;
}
function services(env: Env) {
  const retention = Number(env.HISTORY_RETENTION_DAYS);
  return composeServices({
    db: env.DB,
    queue: env.INGESTION_QUEUE,
    blockedHosts: (env.BLOCKED_FEED_HOSTS ?? "")
      .split(",")
      .map((host) => host.trim().toLowerCase())
      .filter(Boolean),
    retentionDays:
      Number.isInteger(retention) && retention >= 1 && retention <= 3650 ? retention : undefined,
  });
}
export function createIngestionWorker(makeServices = services) {
  return {
    async scheduled(_controller, env) {
      await makeServices(env).ingestion.schedule();
    },
    async queue(batch, env) {
      const ingestion = makeServices(env).ingestion;
      for (const message of batch.messages) {
        const id = hasId.safeParse({ id: message.body?.runId });
        if (!id.success) {
          console.error(JSON.stringify({ event: "invalid_queue_message" }));
          message.ack();
          continue;
        }
        try {
          if (batch.queue === env.DLQ_NAME) {
            await ingestion.exhausted(id.data.id);
            message.ack();
          } else {
            await ingestion.consume(id.data.id, message);
          }
        } catch {
          console.error(
            JSON.stringify({
              event: "queue_processing_error",
              runId: id.data.id,
              correlationId: id.data.id,
            }),
          );
          message.retry({ delaySeconds: 120 });
        }
      }
    },
  } satisfies ExportedHandler<Env, IngestionMessage>;
}
export default createIngestionWorker();
