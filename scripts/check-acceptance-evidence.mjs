#!/usr/bin/env node
// Scores acceptance evidence in session handoffs against the plan conventions:
// acceptance criterion, verification command, result, tested state, timestamp,
// artifact location and known limitations. It reports what is recorded; it never
// manufactures a missing commit, artifact or check.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sessionsDirectory = path.join(root, 'docs/plans/sessions');
const findingsPath = path.join(root, 'Findings.md');
const trackerPath = path.join(root, 'docs/plans/phases.md');

const STATUSES = new Set(['todo', 'in progress', 'in review', 'blocked', 'done', 'parked', 'cancelled']);
const COMMAND = /\b(?:npx|npm run|node scripts\/|deno test|supabase|psql|git show|bun scripts\/)[^\n`]*/g;
const ARTIFACT_DIR = /\bdocs\/plans\/sessions\/[A-Za-z0-9._/-]*shots?\b[A-Za-z0-9._/-]*/g;
const ARTIFACT_TOKEN = /\b\d{2,3}-shots\b/g;
const SCRIPT = /\bscripts\/[A-Za-z0-9._/-]+\.(?:mjs|js|ts|tsx|sh|sql)\b/g;
const DATE = /\b20\d{2}-\d{2}-\d{2}\b/g;
const FAILED_COUNT = /\b(\d+)\s+failed\b/gi;
const ERROR_COUNT = /\b(\d+)\s+errors?\b/gi;
const PASSED_COUNT = /\b(\d+)\s+passed\b/gi;
const NOT_RUN = /\b(?:not\s+re-?run|not\s+run|not\s+re-?verified|could not|cannot|blocked because|unavailable|differs from HEAD)\b/gi;
const FAILURE_WORD = /\b(?:fails?|failure)\b/gi;
const SUCCESS_WORD = /\b(?:passed|succeeds?|succeeded)\b/gi;
const LIMITATION = /^(?:\s*[-*]\s*)?(?:\*\*)?(?:Not (?:re-?run|run|done)|Remaining acceptance|Gap|Known limitations?|Limitations?|Unrelated blocker|Note)(?:\*\*)?\s*[:(]/i;

const unique = (values) => [...new Set(values)];

function handoffSection(text) {
  const heading = /^## Handoff\b[^\n]*\n/m.exec(text);
  if (!heading) return null;
  const rest = text.slice(heading.index + heading[0].length);
  const next = rest.search(/^##\s+/m);
  return (next < 0 ? rest : rest.slice(0, next)).trim();
}

const IMPLEMENTATION_MARKER = /^\s*[-*]\s*(?:\*\*)?(Files(?:\/symbols)?|Changes|Behavior|Approach|Implementation|Checks|Closeout)(?:\*\*)?\s*[:—–-]/im;
const IMPLEMENTATION_VERB = /^\s*[-*]\s+(?:Added|Changed|Implemented|Updated|Created|Built|Wired|Refactored|Migrated|Extracted|Renamed)\b/im;

// A handoff states what changed: a named file/check marker or a leading change
// verb. A bare closeout paragraph or a Findings template is not implementation evidence.
function hasImplementationRecord(body) {
  return Boolean(body)
    && (IMPLEMENTATION_MARKER.test(body) || IMPLEMENTATION_VERB.test(body));
}

function sentencesMatching(body, regex) {
  return body
    .split(/\n+|;\s+/)
    .map((line) => line.replace(/^[-*]\s+/, '').replace(/\*\*/g, '').trim())
    .filter((line) => {
      regex.lastIndex = 0;
      return Boolean(line) && regex.test(line);
    });
}

function clip(value, limit = 240) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  return text.length > limit ? `${text.slice(0, limit - 1)}…` : text;
}

function positiveCounts(body, regex) {
  return [...body.matchAll(regex)].map((match) => Number(match[1])).filter((count) => count > 0);
}

export function extractCommands(body) {
  if (!body) return [];
  return unique([...body.matchAll(COMMAND)].map((match) => match[0]
    .replace(/\s+$/, '')
    .replace(/[;,.:]$/, '')
    .trim()));
}

// A tested commit is only read from explicit commit context or backticks, so a
// migration timestamp or a plain date is never mistaken for a revision.
export function extractTestedState(body) {
  if (!body) return { commit: null, workingTree: false };
  const candidates = [
    ...[...body.matchAll(/`([0-9a-f]{7,40})`/g)].map((match) => match[1]),
    ...[...body.matchAll(/\bcommit(?:ted|s)?\b[^\n]{0,40}?\b([0-9a-f]{7,40})\b/gi)]
      .map((match) => match[1]),
    ...[...body.matchAll(/\b([0-9a-f]{7,40})\b[^\n]{0,20}\b(?:feat|fix|chore|docs|test|refactor)\b/gi)]
      .map((match) => match[1]),
  ];
  const hashes = unique(candidates.filter((hash) => /\d/.test(hash)
    && (/[a-f]/.test(hash) || hash.length <= 10)));
  return {
    commit: hashes[0] ?? null,
    workingTree: /\bworking tree\b|\buncommitted\b|\bthis checkout\b/i.test(body),
  };
}

export function extractArtifacts(body) {
  if (!body) return [];
  const paths = [
    ...[...body.matchAll(ARTIFACT_DIR)].map((match) => match[0].replace(/[.,;:]+$/, '')),
    ...[...body.matchAll(ARTIFACT_TOKEN)].map((match) => `docs/plans/sessions/${match[0]}`),
  ];
  return unique(paths);
}

export function extractScripts(body) {
  if (!body) return [];
  return unique([...body.matchAll(SCRIPT)].map((match) => match[0]));
}

function extractLimitations(body) {
  if (!body) return [];
  return unique(body
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => LIMITATION.test(line) || /\b(?:could not|cannot)\b/i.test(line)));
}

function acceptanceCriterion(text) {
  const inline = /^\s*[-*]\s*\*\*Done when:\*\*\s*(.+)$/m.exec(text);
  if (inline) return clip(inline[1], 200);
  const heading = /^##\s+Done when\b[^\n]*\n+([^\n#]+)/m.exec(text);
  return heading ? clip(heading[1], 200) : null;
}

// A dated session entry counts; a reusable template heading that happens to name
// the session does not.
function findingsEntryFor(findings, id) {
  const match = new RegExp(
    `^##\\s+\\d{4}-\\d{2}-\\d{2}\\s+[—-]\\s+Session\\s+${id}\\b.*$`,
    'm',
  ).exec(findings);
  if (!match) return false;
  return !/template/i.test(match[0]);
}

function stripRecordingPrefix(line) {
  return line
    .replace(/^not\s+re-?run[^:]*:\s*/i, '')
    .replace(/^not\s+run[^:]*:\s*/i, '')
    .trim();
}

// Findings recorded in a handoff can be reproducible now or only historical. A
// handoff naming a different commit, a missing artifact, a modified verification
// script or an explicitly unrun check is historical, never current evidence.
export function inspectSessionEvidence({
  id,
  playbook,
  text,
  findings = '',
  headCommit = null,
  artifactExists = () => false,
  scriptStatus = () => 'missing',
  humanInput = [],
}) {
  const body = handoffSection(text) ?? '';
  const commands = extractCommands(body);
  const artifacts = extractArtifacts(body).map((artifactPath) => ({
    path: artifactPath,
    exists: Boolean(artifactExists(artifactPath)),
  }));
  const scripts = extractScripts(body).map((scriptPath) => ({
    path: scriptPath,
    status: scriptStatus(scriptPath),
  }));
  const tested = extractTestedState(body);
  const timestamps = unique([...text.matchAll(DATE)].map((match) => match[0]));
  const passedCounts = positiveCounts(body, PASSED_COUNT);
  const failures = [
    ...positiveCounts(body, FAILED_COUNT).map((count) => `${count} failed`),
    ...positiveCounts(body, ERROR_COUNT).map((count) => `${count} errors`),
    ...sentencesMatching(body, FAILURE_WORD).filter((line) => !/\b0\s+(?:failed|errors?)\b/i.test(line)),
  ];
  const notRun = sentencesMatching(body, NOT_RUN);
  const successes = [
    ...passedCounts.map((count) => `${count} passed`),
    ...sentencesMatching(body, SUCCESS_WORD)
      .filter((line) => !/\b(?:\d+\s+)?failed\b/i.test(line))
      .filter((line) => !/\bfails?\b/i.test(line)),
    ...(/exit(?: code)?\s*0\b/i.test(body) ? ['exit code 0'] : []),
    ...(/\b0 errors?\b/i.test(body) ? ['0 errors'] : []),
  ];
  const limitations = extractLimitations(body);
  const criterion = acceptanceCriterion(text);
  const missingArtifacts = artifacts.filter((artifact) => !artifact.exists);
  const dirtyScripts = scripts.filter((script) => script.status !== 'unchanged');
  const implementation = {
    recorded: hasImplementationRecord(body),
    commit: null,
    workingTree: false,
  };
  const findingsEntry = findingsEntryFor(findings, id);
  // Historical verification is evidence that cannot be reproduced from this
  // checkout: another commit, an absent artifact or a modified verifier. A check
  // that was simply never run belongs under "checks not run", not here.
  const historicalReasons = [
    ...(tested.commit && headCommit && tested.commit !== headCommit
      ? [`tested commit ${tested.commit} is not HEAD ${headCommit}`]
      : []),
    ...missingArtifacts.map((artifact) => `artifact ${artifact.path} is absent`),
    ...dirtyScripts.map((script) => `verifier ${script.path} is ${script.status}`),
  ];
  implementation.commit = tested.commit;
  implementation.workingTree = tested.workingTree;

  const fields = {
    acceptance: Boolean(criterion),
    verification: commands.length > 0,
    result: successes.length > 0 || failures.length > 0 || notRun.length > 0,
    testedState: Boolean(tested.commit || tested.workingTree),
    timestamp: timestamps.length > 0,
    artifacts: artifacts.length === 0 || missingArtifacts.length === 0,
    limitations: limitations.length > 0,
  };
  const missingFields = Object.entries(fields)
    .filter(([, present]) => !present)
    .map(([field]) => field);

  const acceptanceReasons = [];
  if (!criterion) acceptanceReasons.push('playbook has no "Done when" criterion');
  if (!commands.length) acceptanceReasons.push('no verification command recorded');
  if (!successes.length) acceptanceReasons.push('no passing check recorded');
  if (failures.length) acceptanceReasons.push(`${failures.length} failing check(s) recorded`);
  if (notRun.length) acceptanceReasons.push(`${notRun.length} check(s) not run`);
  if (missingArtifacts.length) {
    acceptanceReasons.push(`${missingArtifacts.length} referenced artifact(s) missing`);
  }
  if (!implementation.recorded) acceptanceReasons.push('implementation evidence not recorded');
  if (!findingsEntry) acceptanceReasons.push('no dated Findings.md closeout entry');
  const acceptance = {
    criterion,
    satisfied: acceptanceReasons.length === 0,
    unmet: acceptanceReasons,
  };

  const closureRequirements = [];
  if (!acceptance.satisfied) {
    closureRequirements.push(
      `Satisfy the playbook "Done when" criterion: ${criterion ?? '(record one in the playbook)'}`,
    );
  }
  for (const line of notRun) {
    closureRequirements.push(`Run and record: ${stripRecordingPrefix(line)}`);
  }
  for (const failure of failures) {
    closureRequirements.push(`Resolve the failed check (${clip(failure, 120)}) and rerun the command that proves the criterion.`);
  }
  for (const reason of historicalReasons) {
    closureRequirements.push(`Refresh historical evidence now: ${clip(reason, 120)}.`);
  }
  for (const decision of humanInput) {
    closureRequirements.push(`Obtain the required human decision: ${clip(decision, 160)}.`);
  }
  for (const artifact of missingArtifacts) {
    closureRequirements.push(`Create or recapture ${artifact.path} and reference it in the handoff.`);
  }
  if (!implementation.recorded) {
    closureRequirements.push(
      'Record implementation evidence in the handoff: files or symbols changed, and the behavior.',
    );
  }
  if (!commands.length) {
    closureRequirements.push('Record the exact verification command(s) that prove the criterion.');
  }
  if (!successes.length && !failures.length) {
    closureRequirements.push('Run the named checks and record their results.');
  }
  if (!fields.testedState) {
    closureRequirements.push('Record the tested commit or working-tree state.');
  }
  if (!fields.timestamp) closureRequirements.push('Record the verification timestamp (YYYY-MM-DD).');
  if (!fields.limitations) {
    closureRequirements.push('Record known limitations, or "none" when there are none.');
  }
  if (!findingsEntry) {
    closureRequirements.push(
      `Append a dated Findings.md closeout entry for session ${id} naming the result and evidence.`,
    );
  }

  let state;
  if (!body || (!commands.length && !fields.result)) {
    state = 'missing';
  } else if (historicalReasons.length) {
    state = 'historical';
  } else if (failures.length) {
    state = 'failed';
  } else if (!acceptance.satisfied) {
    state = 'incomplete';
  } else {
    state = 'successful';
  }

  const requirements = unique(closureRequirements).map((entry) => clip(entry, 220));
  const decisions = unique(humanInput.map((entry) => String(entry))).map((entry) => clip(entry, 160));
  // A commit, deployment line or handoff assertion never makes acceptance pass:
  // only positive checks plus the recorded criterion and closeout do that.
  const blockedBy = decisions.length
    ? { kind: 'human-input', label: 'human-input blocker', requirements: decisions }
    : acceptance.satisfied && state === 'successful'
      ? { kind: 'none', label: 'no blocker', requirements: [] }
      : {
        kind: 'technical',
        label: 'technical blocker',
        requirements: requirements.filter((entry) => !entry.startsWith('Obtain the required human decision')),
      };
  const remediation = {
    kind: blockedBy.kind,
    label: blockedBy.label,
    requirements,
  };

  return {
    id,
    playbook,
    state,
    fields,
    missingFields,
    acceptance: criterion,
    acceptanceStatus: acceptance,
    commands,
    implementation,
    missingEvidence: acceptance.unmet.map((entry) => clip(entry, 160)),
    closureRequirements: requirements,
    remediation,
    blockedBy,
    results: {
      successes: unique(successes).map((entry) => clip(entry, 160)),
      failures: unique(failures).map((entry) => clip(entry, 160)),
      notRun: unique(notRun).map((entry) => clip(entry, 160)),
    },
    testedState: {
      commit: tested.commit,
      headCommit,
      workingTree: tested.workingTree,
    },
    timestamp: timestamps[timestamps.length - 1] ?? null,
    artifacts,
    scripts,
    findingsEntry,
    limitations: limitations.map((entry) => clip(entry, 200)),
    historicalReasons: historicalReasons.map((entry) => clip(entry, 200)),
  };
}

function parseTrackerStatuses(text) {
  const statuses = new Map();
  for (const line of text.split(/\r?\n/)) {
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
    if (cells.length < 3 || !/^\d+$/.test(cells[0])) continue;
    const status = cells.find((cell) => STATUSES.has(cell.toLowerCase()));
    if (status) statuses.set(Number(cells[0]), status.toLowerCase());
  }
  return statuses;
}

// Handoffs often name screenshot files whose dimension suffix the extractor
// truncates, so a shots directory may satisfy a prefix. A bare missing directory
// still reports missing.
export function artifactExistsAt(base, relativePath) {
  const absolute = path.join(base, relativePath);
  if (existsSync(absolute)) return true;
  const directory = path.dirname(absolute);
  const prefix = path.basename(absolute);
  if (!prefix || !existsSync(directory)) return false;
  if (!/shots?/i.test(path.basename(directory))) return false;
  try {
    return readdirSync(directory).some((name) => name.startsWith(prefix));
  } catch {
    return false;
  }
}

function git(args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
}

function collectRecords() {
  const findings = existsSync(findingsPath) ? readFileSync(findingsPath, 'utf8') : '';
  let headCommit = null;
  try {
    headCommit = git(['rev-parse', '--short', 'HEAD']);
  } catch {
    headCommit = null;
  }
  const scriptCache = new Map();
  const scriptStatus = (scriptPath) => {
    if (!scriptCache.has(scriptPath)) {
      let status = 'missing';
      if (existsSync(path.join(root, scriptPath))) {
        try {
          status = git(['status', '--porcelain', '--', scriptPath]) ? 'modified' : 'unchanged';
        } catch {
          status = 'unknown';
        }
      }
      scriptCache.set(scriptPath, status);
    }
    return scriptCache.get(scriptPath);
  };
  const records = [];
  const sources = [
    [sessionsDirectory, 'docs/plans/sessions'],
    [path.join(sessionsDirectory, 'completed'), 'docs/plans/sessions/completed'],
  ];
  for (const [sourceDirectory, playbookDirectory] of sources) {
    if (!existsSync(sourceDirectory)) continue;
    for (const name of readdirSync(sourceDirectory).sort()) {
      const match = name.match(/^(\d+)-.*\.md$/);
      if (!match) continue;
      const text = readFileSync(path.join(sourceDirectory, name), 'utf8');
      if (!/^## Handoff\b/m.test(text)) continue;
      records.push(inspectSessionEvidence({
        id: Number(match[1]),
        playbook: `${playbookDirectory}/${name}`,
        text,
        findings,
        headCommit,
        artifactExists: (artifactPath) => artifactExistsAt(root, artifactPath),
        scriptStatus,
      }));
    }
  }
  const statuses = existsSync(trackerPath)
    ? parseTrackerStatuses(readFileSync(trackerPath, 'utf8'))
    : new Map();
  return { records, headCommit, statuses };
}

export function formatRecord(record) {
  const status = record.acceptanceStatus;
  const checkSummary = record.commands.length
    ? `${record.results.successes.length} passed, ${record.results.failures.length} failed, ${record.results.notRun.length} not run`
    : 'no verification command recorded';
  const lines = [
    `Session ${record.id} — ${record.playbook}`,
    `  State: ${record.state}`,
    `  Acceptance: ${status.satisfied ? 'satisfied' : 'not yet satisfied — ' + status.unmet.join('; ')}`,
    `  Acceptance criterion: ${record.acceptance ?? '(missing)'}`,
    `  Implementation evidence: ${record.implementation.recorded
      ? `recorded${record.implementation.commit ? ` at tested commit ${record.implementation.commit}` : ''}`
      : 'missing'}`,
    `  Acceptance evidence: ${checkSummary} · ${record.findingsEntry
      ? 'Findings.md closeout entry present'
      : 'no Findings.md closeout entry'}`,
    `  Historical verification: ${record.historicalReasons.length
      ? record.historicalReasons.join('; ')
      : 'none'}`,
    `  Missing evidence: ${record.missingEvidence.length
      ? record.missingEvidence.join('; ')
      : 'none'}`,
    `  Verification: ${record.commands.length ? record.commands.join('; ') : '(missing)'}`,
    `  Result: ${record.results.successes.length ? `passed: ${record.results.successes.join('; ')}` : 'no passed check recorded'}`,
  ];
  if (record.results.failures.length) lines.push(`  Failures: ${record.results.failures.join('; ')}`);
  if (record.results.notRun.length) {
    lines.push(`  Checks not run: ${record.results.notRun.join('; ')}`);
  }
  lines.push(`  Tested state: ${record.testedState.commit
    ? `commit ${record.testedState.commit}${record.testedState.headCommit
      ? ` (HEAD ${record.testedState.headCommit})` : ''}`
    : record.testedState.workingTree ? 'working tree' : '(missing)'}`);
  lines.push(`  Timestamp: ${record.timestamp ?? '(missing)'}`);
  lines.push(`  Artifacts: ${record.artifacts.length
    ? record.artifacts.map((artifact) => `${artifact.path} (${artifact.exists ? 'present' : 'missing'})`).join('; ')
    : 'none referenced'}`);
  lines.push(`  Verification scripts: ${record.scripts.length
    ? record.scripts.map((script) => `${script.path} (${script.status})`).join('; ')
    : 'none referenced'}`);
  lines.push(`  Findings.md entry: ${record.findingsEntry ? 'present' : 'missing'}`);
  lines.push(`  Known limitations: ${record.limitations.length
    ? record.limitations.join('; ')
    : '(none recorded)'}`);
  if (record.missingFields.length) lines.push(`  Missing fields: ${record.missingFields.join(', ')}`);
  if (status.satisfied && record.state === 'successful') {
    lines.push('  To close this task: nothing — acceptance evidence is complete.');
  } else {
    lines.push(`  Remediation required: ${record.remediation?.label ?? 'technical blocker'}`);
    lines.push('  To close this task:');
    (record.closureRequirements ?? []).forEach((requirement, index) => {
      lines.push(`    ${index + 1}. ${requirement}`);
    });
  }
  return lines;
}

function summarize(records, headCommit, statuses) {
  const states = { successful: 0, failed: 0, historical: 0, incomplete: 0, missing: 0 };
  for (const record of records) states[record.state] += 1;
  const fieldCounts = {};
  for (const record of records) {
    for (const field of record.missingFields) {
      fieldCounts[field] = (fieldCounts[field] ?? 0) + 1;
    }
  }
  const missingArtifacts = records.flatMap((record) => record.artifacts
    .filter((artifact) => !artifact.exists)
    .map((artifact) => ({ id: record.id, path: artifact.path })));
  const dirtyScripts = records.flatMap((record) => record.scripts
    .filter((script) => script.status !== 'unchanged')
    .map((script) => ({ id: record.id, path: script.path, status: script.status })));
  const findingsEntries = records.filter((record) => record.findingsEntry).length;
  const satisfied = records.filter((record) => record.acceptanceStatus.satisfied).length;
  return [
    `Acceptance evidence: ${records.length} handoffs (HEAD ${headCommit ?? 'unknown'})`,
    `  successful ${states.successful}, failed ${states.failed}, historical ${states.historical}, incomplete ${states.incomplete}, missing ${states.missing}`,
    `  acceptance satisfied ${satisfied}, not satisfied ${records.length - satisfied}`,
    `  missing fields: ${Object.entries(fieldCounts).map(([field, count]) => `${field} ${count}`).join(', ') || 'none'}`,
    `  artifacts referenced but absent: ${missingArtifacts.length
      ? missingArtifacts.map((entry) => `${entry.path} (session ${entry.id})`).join('; ')
      : 'none'}`,
    `  verification scripts modified or missing: ${dirtyScripts.length
      ? dirtyScripts.map((entry) => `${entry.path} ${entry.status} (session ${entry.id})`).join('; ')
      : 'none'}`,
    `  Findings.md dated session entries: ${findingsEntries}/${records.length}`,
  ];
}

function main() {
  const argv = process.argv.slice(2);
  const json = argv.includes('--json');
  const strict = argv.includes('--strict');
  const details = argv.includes('--details');
  const sessionIndex = argv.indexOf('--session');
  const requestedId = sessionIndex >= 0 ? Number(argv[sessionIndex + 1]) : null;
  if (sessionIndex >= 0 && !Number.isInteger(requestedId)) {
    console.error('--session needs a numeric session id');
    process.exitCode = 1;
    return;
  }

  const { records, headCommit, statuses } = collectRecords();
  const selected = requestedId === null
    ? records
    : records.filter((record) => record.id === requestedId);
  if (requestedId !== null && !selected.length) {
    console.error(`No handoff found for session ${requestedId}`);
    process.exitCode = 1;
    return;
  }

  if (json) {
    process.stdout.write(`${JSON.stringify({
      headCommit,
      summary: summarize(records, headCommit, statuses),
      sessions: selected,
    }, null, 2)}\n`);
  } else if (requestedId !== null) {
    for (const record of selected) {
      for (const line of formatRecord(record)) console.log(line);
    }
  } else {
    for (const line of summarize(records, headCommit, statuses)) console.log(line);
    if (details) {
      for (const record of records.filter((entry) => entry.state !== 'successful')) {
        console.log('');
        for (const line of formatRecord(record)) console.log(line);
      }
    }
  }

  if (strict) {
    const offenders = records.filter((record) => statuses.get(record.id) === 'in review'
      && (record.state !== 'successful'
        || !record.acceptanceStatus.satisfied
        || record.artifacts.some((artifact) => !artifact.exists)
        || record.scripts.some((script) => script.status !== 'unchanged')));
    if (offenders.length) {
      console.error(`In-review sessions without current, complete evidence: ${offenders
        .map((record) => `${record.id} (${record.state})`)
        .join(', ')}`);
      process.exitCode = 1;
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
