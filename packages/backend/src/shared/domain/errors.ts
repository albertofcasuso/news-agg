const messages = {
  NOT_FOUND: "El recurso solicitado no existe.",
  CONFLICT: "La operación entra en conflicto con el estado actual.",
  BAD_INPUT: "Los datos indicados no son válidos.",
  INACTIVE_FEED: "El feed o la fuente no está activo.",
  ORIGIN_REQUIRED: "Aprueba el origen HTTPS antes de usar el feed.",
  UNSAFE_DESTINATION: "El destino no es apto para la ingesta.",
  DNS_FAILURE: "No se pudo confirmar el DNS público del origen.",
  FEED_LIMIT: "El feed supera los límites de procesamiento.",
  NETWORK_ERROR: "No se pudo descargar el feed.",
  TIMEOUT: "La descarga agotó el tiempo disponible.",
  HTTP_ERROR: "El servidor del feed devolvió un error.",
  INVALID_XML: "El XML del feed no se puede procesar.",
  UNSUPPORTED_FEED: "La respuesta no es un feed RSS o Atom compatible.",
  UNSUPPORTED_ENCODING: "El feed debe usar UTF-8.",
  INVALID_NOT_MODIFIED: "El servidor respondió 304 sin validadores aplicables.",
  PUBLISH_TIMEOUT: "La cola no confirmó la publicación a tiempo.",
  DELIVERY_TIMEOUT: "El trabajo superó el plazo de procesamiento.",
  DELIVERY_EXHAUSTED: "La cola agotó los reintentos de entrega.",
  RETRY_NOT_BEFORE: "El feed está en pausa por un error anterior.",
} as const;

export type ErrorCode = keyof typeof messages;
export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly transient = false,
    readonly httpStatus: number | null = null,
    readonly retryAfter: number | null = null,
  ) {
    super(messages[code]);
  }
}
export const errorMessage = (code: ErrorCode) => messages[code];
