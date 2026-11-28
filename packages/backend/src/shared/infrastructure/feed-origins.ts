// The argument is a trusted SQL expression. Bind destination values separately.
export function approvedOrigin(destination: string): string {
  // The closest matching rule wins, including an explicit revocation.
  return `(WITH RECURSIVE domains(host, level) AS (
    SELECT substr(${destination}, 9), 0
    UNION ALL
    SELECT substr(host, instr(host, '.') + 1), level + 1 FROM domains WHERE instr(host, '.') > 0
  )
  SELECT CASE WHEN approval.revoked_at IS NULL THEN approval.origin END
  FROM domains JOIN feed_origins approval ON approval.origin = 'https://' || domains.host
  ORDER BY domains.level LIMIT 1)`;
}

export function feedOriginApproved(feedUrl: string): string {
  // Stored feed URLs are canonical HTTPS URLs with a slash after the host.
  const destination = `substr(${feedUrl}, 1, instr(substr(${feedUrl}, 9), '/') + 7)`;
  return `${approvedOrigin(destination)} IS NOT NULL`;
}
