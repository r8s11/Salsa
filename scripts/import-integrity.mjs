import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

export function reportIcsIntegrity(proposals, {
  python = process.env.SALSA_INTEGRITY_PYTHON || 'python3', warn = console.error, existingMatch,
} = {}) {
  if (proposals.length > 200) {
    warn('Integrity shadow: not checked (batch exceeds 200 rows).');
    return;
  }
  const seen = new Set();
  const conflicts = new Set();
  for (const { row } of proposals) {
    const key = JSON.stringify([row.city, row.title, row.event_date]);
    if (seen.has(key)) conflicts.add(key);
    seen.add(key);
  }
  const input = {
    version: 1,
    rows: proposals.map(({ row, hasProvenance, endAfterStart, timezoneValid }, index) => ({
      id: `ics-${index + 1}`,
      facts: {
        channel: 'ics',
        intent: row.status === 'pending' ? 'pending' : 'publish',
        required_fields: Boolean(row.title?.trim() && row.city && row.event_type && Number.isFinite(Date.parse(row.event_date))),
        has_provenance: hasProvenance,
        end_after_start: endAfterStart,
        timezone_valid: timezoneValid,
        conflict_free: existingMatch?.(row) || conflicts.has(JSON.stringify([row.city, row.title, row.event_date]))
          ? false : null,
      },
    })),
  };
  const run = spawnSync(python, ['-m', 'scripts.integrity', 'shadow'], {
    cwd: root, input: JSON.stringify(input), encoding: 'utf8', timeout: 6_000, maxBuffer: 1_048_576,
  });
  if (run.status === 0 && run.stdout) warn(run.stdout.trimEnd());
  else warn('Integrity shadow: unavailable; import behavior is unchanged.');
}
