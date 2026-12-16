import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  INDEX_STATUSES,
  MIN_COLS,
  SORTS,
  STATUS_FILTERS,
  applyKey,
  assignModelGroup,
  buildEntries,
  coverage,
  coverageOutput,
  createState,
  dependencies,
  dependenciesOutput,
  dependencyGraph,
  dependents,
  displayWidth,
  graphemeWidth,
  groupNames,
  groupStarts,
  loadPlanData,
  normalizeKey,
  padToWidth,
  parsePhasesIndex,
  parseSessionFiles,
  plainOutput,
  readerLines,
  readerMatches,
  refreshNotice,
  renderFrame,
  sortEntries,
  taskGroups,
  truncateToWidth,
  visibleEntries,
  wrapToWidth,
} from './plan-tui.mjs';

// The plan index, backlog and session files are gitignored by product design
// (.gitignore: /docs/plans/sessions, /docs/plans/back*), so a checkout without
// them is normal. The real-plan checks run only where the files exist; the
// fixture tests above already cover the parsers.
const planRoot = new URL('../docs/plans/', import.meta.url);
const hasRealPlan = ['Phases.md', 'backlog.yaml', 'sessions/'].every((name) =>
  existsSync(new URL(name, planRoot)),
);
const realPlan = hasRealPlan ? it : it.skip;

function entry(overrides) {
  return {
    id: 0,
    title: '',
    status: 'todo',
    stage: '',
    phase: '',
    needs: '—',
    model: '',
    date: '',
    playbook: '',
    inBacklog: false,
    ...overrides,
  };
}

const DATA = {
  entries: {
    backlog: [
      entry({
        id: 114,
        title: 'Show current appointments and school-owned offers',
        status: 'in review',
        stage: 'Public roster',
        phase: 'P7 — Public roster & School desks',
        needs: '111, 113',
        model: 'deepseek/v4.1-flash-fast',
        date: '2026-12-08',
        playbook: 'sessions/114-public-roster.md',
        inBacklog: true,
      }),
      entry({
        id: 127,
        title: 'Report, moderate and dispute reviews before publication',
        status: 'todo',
        stage: 'Moderation',
        playbook: 'sessions/127-reporting.md',
        inBacklog: true,
      }),
      entry({
        id: 126,
        title: 'Require evidence and prevent self-reviews',
        status: 'blocked',
        stage: 'Review eligibility',
        needs: '118, 125, 169',
        playbook: 'sessions/126-eligibility.md',
        inBacklog: true,
      }),
    ],
    phases: [
      entry({ id: 114, title: 'Show appointments', status: 'in review', group: 'P7 — Public roster' }),
      entry({ id: 272, title: 'Emit one valid DanceEvent graph per approved event page', status: 'done', phase: 'Visitor growth' }),
    ],
  },
  readPlaybook: (relative) => (relative === 'sessions/114-public-roster.md'
    ? '# Session 114\n\nGoal: show appointments.\n\n## Needs\n\n111, 113\n'
    : null),
};

const SIZE = { cols: 120, rows: 30 };

function frame(state, size = SIZE, data = DATA) {
  return renderFrame(state, data, size);
}

describe('display width', () => {
  it('counts wide, zero-width and clustered graphemes', () => {
    expect(displayWidth('school')).toBe(6);
    expect(displayWidth('naïve')).toBe(5);
    expect(displayWidth('日本')).toBe(4);
    expect(displayWidth('👨‍👩‍👧')).toBe(2);
    expect(displayWidth('🇺🇸')).toBe(2);
    expect(displayWidth('e\u0301')).toBe(1);
    expect(displayWidth('\u0301')).toBe(0);
    expect(displayWidth('\u001b[31mred\u001b[0m')).toBe(3);
    expect(graphemeWidth('')).toBe(0);
  });

  it('truncates on a grapheme boundary and never exceeds the width', () => {
    const clipped = truncateToWidth('日本語テキスト', 6);
    expect(displayWidth(clipped)).toBeLessThanOrEqual(6);
    expect(clipped.endsWith('…')).toBe(true);
    expect(truncateToWidth('short', 10)).toBe('short');
    expect(truncateToWidth('anything', 0)).toBe('');
  });

  it('pads to an exact display width and wraps long text', () => {
    expect(padToWidth('日本', 6)).toBe('日本  ');
    expect(padToWidth('日本', 5)).toBe('日本 ');
    expect(displayWidth(padToWidth('日本', 5))).toBe(5);
    const wrapped = wrapToWidth('one two three four five', 9);
    expect(wrapped.every((line) => displayWidth(line) <= 9)).toBe(true);
    expect(wrapped.join(' ')).toBe('one two three four five');
    expect(wrapToWidth('a\n\nb', 10)).toEqual(['a', '', 'b']);
  });
});

describe('Phases index parsing', () => {
  const markdown = [
    '## Phase W — Technical discovery and index coverage',
    '',
    '| # | Phase / stage | Session | Needs | Status | Model | Date |',
    '|---|---|---|---|---|---|---|',
    '| 302 | W | [Notify participating search engines](sessions/302-indexnow.md) | — | done |  |  |',
    '',
    '### Cross-cutting (tags: A, B, C)',
    '',
    '| # | Tag | Phase / stage | Session | Needs | Status | Model | Date |',
    '|---|---|---|---|---|---|---|---|',
    '| 196 | A | A · Correctness | [Verify worker dispatch](sessions/196-worker-dispatch.md) | — | done | openai-codex/gpt-6.2-sol (OMP) | 2026-12-10 |',
    '| 158 | N | N · Poster review | [Report only changed fields](sessions/158-extraction.md) | 70 | done | subq/subq-savant-1.4 | 2026-12-10 |',
    '',
    '### Parked (current plan)',
    '',
    '| # | Phase / stage | Session | Needs | Status | Model | Date |',
    '|---|---|---|---|---|---|---|',
    '| 152 | Parked | [Close unverified states](sessions/152-owed.md) | see file | parked |  |  |',
    '',
    '| SS-001 | Reconcile session tracker with Git history. | Luna | P0 |',
  ].join('\n');

  it('reads every table shape and skips non-task rows', () => {
    const rows = parsePhasesIndex(markdown);
    expect(rows.map((row) => row.id)).toEqual([302, 196, 158, 152]);

    const first = rows[0];
    expect(first).toMatchObject({
      status: 'done',
      tag: 'W',
      stage: '',
      needs: '—',
      playbook: 'sessions/302-indexnow.md',
      group: 'Phase W — Technical discovery and index coverage',
      section: 'Phase W — Technical discovery and index coverage',
    });

    const tagged = rows[1];
    expect(tagged).toMatchObject({ tag: 'A', stage: 'A · Correctness', status: 'done' });
    expect(tagged.model).toBe('openai-codex/gpt-6.2-sol (OMP)');
    expect(tagged.date).toBe('2026-12-10');

    expect(rows[2]).toMatchObject({ needs: '70', status: 'done', model: 'subq/subq-savant-1.4' });
    expect(rows[3]).toMatchObject({ status: 'parked', group: 'Parked (current plan)', needs: 'see file' });
  });

  it('keeps the session link when the row title holds another link', () => {
    const row = parsePhasesIndex(
      '| 256 | R | [In the [School workspace](../../user-guides/schools.md), preview the recipients](sessions/256-scene-sc-55.md) | 255 | todo |  |  |',
    )[0];
    expect(row.playbook).toBe('sessions/256-scene-sc-55.md');
    expect(row.title).toBe('In the School workspace, preview the recipients');
    expect(row.needs).toBe('255');
  });

  realPlan('reads the real Phases.md as a sanity check', () => {
    const text = readFileSync(new URL('../docs/plans/Phases.md', import.meta.url), 'utf8');
    const rows = parsePhasesIndex(text);
    expect(rows.length).toBeGreaterThan(250);
    expect(rows.every((row) => row.playbook.startsWith('sessions/'))).toBe(true);
    expect(rows.every((row) => INDEX_STATUSES.includes(row.status))).toBe(true);
    expect(rows.some((row) => row.id === 272)).toBe(true);
    expect(rows.some((row) => row.id === 114)).toBe(true);
  });

  it('merges backlog and index rows by id', () => {
    const merged = buildEntries(
      [{ id: 114, title: 'Show appointments', status: 'in review', stage: 'Public roster', needs: [111, 113], playbook: 'sessions/114.md', model: 'gpt-5' }],
      [{ id: 114, title: 'Show appointments', status: 'in review', group: 'P7 — Public roster', playbook: 'sessions/114.md' }, { id: 272, title: 'Graph', status: 'done', group: 'Visitor growth', playbook: 'sessions/272.md' }],
    );
    expect(merged.backlog).toHaveLength(1);
    expect(merged.backlog[0]).toMatchObject({ phase: 'P7 — Public roster', needs: '111, 113', inBacklog: true });
    expect(merged.phases[0].inBacklog).toBe(true);
    expect(merged.phases[1]).toMatchObject({ inBacklog: false, phase: 'Visitor growth' });
  });
});

describe('frame rendering', () => {
  it('fills the terminal and keeps every line inside the width', () => {
    const lines = frame(createState());
    expect(lines).toHaveLength(SIZE.rows);
    expect(lines.every((line) => displayWidth(line) <= SIZE.cols)).toBe(true);
    expect(lines[0]).toContain('SalsaSegura plan');
    expect(lines[0]).toContain('Backlog');
    expect(lines.join('\n')).toContain('#114');
    expect(lines.join('\n')).toContain('in review');
    expect(lines.join('\n')).toContain('j/k move');
  });

  it('shows the detail pane on wide terminals only', () => {
    const wide = frame(createState()).join('\n');
    expect(wide).toContain('playbook');
    expect(wide).toContain('sessions/114-public-roster.md');
    const narrow = frame(createState(), { cols: 90, rows: 30 }).join('\n');
    expect(narrow).not.toContain('sessions/114-public-roster.md');
    expect(narrow).toContain('#114');
  });

  it('asks for a bigger terminal below the minimum size', () => {
    const lines = frame(createState(), { cols: 40, rows: 10 });
    expect(lines).toHaveLength(10);
    expect(lines.every((line) => displayWidth(line) <= 40)).toBe(true);
    expect(lines.join('\n')).toContain('Terminal too small');
    expect(lines.join('\n')).toContain(`${MIN_COLS} columns`);
  });

  it('keeps wide characters aligned in rows and the detail pane', () => {
    const data = {
      entries: {
        backlog: [entry({ id: 1, title: '日本語のクラスとバチャータ', status: 'todo', stage: '日本語' })],
        phases: [],
      },
      readPlaybook: () => null,
    };
    const lines = renderFrame(createState(), data, { cols: 80, rows: 24 });
    expect(lines.every((line) => displayWidth(line) <= 80)).toBe(true);
    expect(lines.join('\n')).toContain('日本語');
  });

  it('renders the reader and the help overlay', () => {
    const opened = applyKey(createState(), 'return', DATA, SIZE).state;
    expect(opened.mode).toBe('reader');
    const readerLines = frame(opened);
    expect(readerLines).toHaveLength(SIZE.rows);
    expect(readerLines.every((line) => displayWidth(line) <= SIZE.cols)).toBe(true);
    expect(readerLines.join('\n')).toContain('Goal: show appointments.');

    const helpLines = frame({ ...createState(), mode: 'help' });
    expect(helpLines).toHaveLength(SIZE.rows);
    expect(helpLines.join('\n')).toContain('move the selection');
  });
});

describe('selection and filtering', () => {
  it('keeps backlog order and filters by status and text', () => {
    const state = createState();
    expect(visibleEntries(DATA, state).map((item) => item.id)).toEqual([114, 127, 126]);
    expect(visibleEntries(DATA, { ...state, status: 'todo' }).map((item) => item.id)).toEqual([127]);
    expect(visibleEntries(DATA, { ...state, query: 'moderate' }).map((item) => item.id)).toEqual([127]);
    expect(visibleEntries(DATA, { ...state, query: '12' }).map((item) => item.id)).toEqual([127, 126]);
    expect(visibleEntries(DATA, { ...state, source: 'phases' }).map((item) => item.id)).toEqual([114, 272]);
  });

  it('moves, clamps at the ends and keeps the cursor inside the viewport', () => {
    const down = applyKey(createState(), 'j', DATA, SIZE).state;
    expect(down.cursor).toBe(1);
    const last = applyKey(createState(), 'G', DATA, SIZE).state;
    expect(last.cursor).toBe(2);
    expect(applyKey(last, 'j', DATA, SIZE).state.cursor).toBe(2);
    expect(applyKey(createState(), 'g', DATA, SIZE).state.cursor).toBe(0);

    const many = {
      entries: { backlog: Array.from({ length: 60 }, (_, index) => entry({ id: index + 1, title: `Task ${index + 1}` })), phases: [] },
      readPlaybook: () => null,
    };
    let state = createState();
    for (let index = 0; index < 40; index += 1) state = applyKey(state, 'j', many, SIZE).state;
    expect(state.cursor).toBe(40);
    expect(state.scroll).toBe(40 - 25 + 1);
    const back = applyKey(state, 'g', many, SIZE).state;
    expect(back).toMatchObject({ cursor: 0, scroll: 0 });
  });

  it('pages with Ctrl+D, Ctrl+U and the page keys', () => {
    const many = {
      entries: { backlog: Array.from({ length: 80 }, (_, index) => entry({ id: index + 1, title: `Task ${index + 1}` })), phases: [] },
      readPlaybook: () => null,
    };
    const paged = applyKey(createState(), { name: 'd', ctrl: true }, many, SIZE).state;
    expect(paged.cursor).toBe(25);
    expect(applyKey(paged, { name: 'u', ctrl: true }, many, SIZE).state.cursor).toBe(0);
    expect(applyKey(createState(), 'pagedown', many, SIZE).state.cursor).toBe(25);
  });

  it('cycles status filters, switches the source and resets the cursor', () => {
    let state = { ...createState(), cursor: 2 };
    state = applyKey(state, 'f', DATA, SIZE).state;
    expect(state.status).toBe(STATUS_FILTERS[1]);
    expect(state.cursor).toBe(0);
    state = applyKey(state, 'F', DATA, SIZE).state;
    expect(state.status).toBe('all');
    expect(applyKey(state, '2', DATA, SIZE).state.source).toBe('phases');
    expect(applyKey(applyKey(state, '2', DATA, SIZE).state, '1', DATA, SIZE).state.source).toBe('backlog');
  });
});

describe('search', () => {
  it('types, applies, deletes and cancels', () => {
    let state = applyKey(createState(), '/', DATA, SIZE).state;
    expect(state.mode).toBe('search');
    for (const char of '114') state = applyKey(state, char, DATA, SIZE).state;
    expect(state.query).toBe('114');
    expect(visibleEntries(DATA, state).map((item) => item.id)).toEqual([114]);

    state = applyKey(state, 'backspace', DATA, SIZE).state;
    expect(state.query).toBe('11');

    state = applyKey(state, 'escape', DATA, SIZE).state;
    expect(state).toMatchObject({ mode: 'list', query: '' });

    let applied = applyKey(createState(), '/', DATA, SIZE).state;
    for (const char of 'moderate') applied = applyKey(applied, char, DATA, SIZE).state;
    applied = applyKey(applied, 'return', DATA, SIZE).state;
    expect(applied).toMatchObject({ mode: 'list', query: 'moderate' });
    expect(visibleEntries(DATA, applied).map((item) => item.id)).toEqual([127]);

    const cleared = applyKey(applied, 'escape', DATA, SIZE).state;
    expect(cleared.query).toBe('');
  });

  it('ignores control keys while typing', () => {
    const typing = applyKey(createState(), '/', DATA, SIZE).state;
    expect(applyKey(typing, { name: 'd', ctrl: true }, DATA, SIZE).state.query).toBe('');
    expect(applyKey(typing, { name: 'left', sequence: '' }, DATA, SIZE).state.query).toBe('');
  });
});

describe('reader, help and effects', () => {
  it('opens the selected playbook and returns with Escape or q', () => {
    const opened = applyKey(createState(), 'return', DATA, SIZE);
    expect(opened.state.mode).toBe('reader');
    expect(opened.state.reader.path).toBe('sessions/114-public-roster.md');
    expect(opened.state.reader.lines.join('\n')).toContain('Goal');
    expect(applyKey(opened.state, 'escape', DATA, SIZE).state.mode).toBe('list');
    expect(applyKey(opened.state, 'q', DATA, SIZE)).toMatchObject({ effect: null });

    const missing = applyKey({ ...createState(), cursor: 1 }, 'return', DATA, SIZE).state;
    expect(missing.reader.lines.join('\n')).toContain('Could not read');
  });

  it('scrolls the reader inside its content', () => {
    const opened = applyKey(createState(), 'return', DATA, SIZE).state;
    const scrolled = applyKey(opened, 'pagedown', DATA, SIZE).state;
    expect(scrolled.reader.scroll).toBe(0);
    const longText = Array.from({ length: 200 }, (_, index) => `line ${index}`).join('\n');
    const data = { entries: DATA.entries, readPlaybook: () => longText };
    const longOpen = applyKey(createState(), 'return', data, SIZE).state;
    const moved = applyKey(longOpen, 'pagedown', data, SIZE).state;
    expect(moved.reader.scroll).toBe(25);
    expect(applyKey(moved, 'G', data, SIZE).state.reader.scroll).toBe(200 - 25);
    expect(applyKey(moved, 'g', data, SIZE).state.reader.scroll).toBe(0);
  });

  it('closes the help overlay and reports quit and reload effects', () => {
    const help = applyKey(createState(), '?', DATA, SIZE).state;
    expect(help.mode).toBe('help');
    expect(applyKey(help, 'escape', DATA, SIZE).state.mode).toBe('list');
    expect(applyKey(help, 'j', DATA, SIZE).state.mode).toBe('help');
    expect(applyKey(createState(), 'q', DATA, SIZE).effect).toBe('quit');
    expect(applyKey(createState(), { name: 'c', ctrl: true }, DATA, SIZE).effect).toBe('quit');
    expect(applyKey(createState(), 'r', DATA, SIZE).effect).toBe('reload');
  });

  it('normalizes keys from readline and from plain strings', () => {
    expect(normalizeKey('j')).toEqual({ name: 'j', sequence: 'j', ctrl: false, shift: false });
    expect(normalizeKey('enter').name).toBe('return');
    expect(normalizeKey({ name: 'escape', sequence: '\u001b' })).toMatchObject({ name: 'escape' });
    expect(normalizeKey({ sequence: 'x' }).name).toBe('x');
    expect(normalizeKey(undefined).name).toBe('');
    // readline reports Shift+p as name 'p' plus sequence 'P'.
    expect(normalizeKey({ name: 'p', sequence: 'P', shift: true }).name).toBe('P');
    expect(normalizeKey({ name: 'p', sequence: 'p', shift: false }).name).toBe('p');
  });
});

describe('refresh', () => {
  it('names what a refresh read and the clock time', () => {
    const text = refreshNotice(DATA, new Date(2026, 11, 13, 14, 5, 7));
    expect(text).toBe('refreshed 14:05:07 · 3 backlog · 2 index');
    const broken = refreshNotice(
      { entries: { backlog: [], phases: [] }, errors: ['docs/plans/backlog.yaml: missing'] },
      new Date(2026, 11, 13, 0, 0, 0),
    );
    expect(broken).toBe('refreshed 00:00:00 · 0 backlog · 0 index · 1 read error');
  });

  it('shows the refresh notice in the filter bar', () => {
    const state = { ...createState(), notice: refreshNotice(DATA, new Date(2026, 11, 13, 14, 5, 7)) };
    const joined = renderFrame(state, DATA, SIZE).join('\n');
    expect(joined).toContain('refreshed 14:05:07');
    expect(joined).toContain('3 backlog');
  });

  it('keeps the filters and the position across a refresh', () => {
    const state = { ...createState({ status: 'todo', query: 'moderate' }), cursor: 0 };
    const refreshed = applyKey(state, 'r', DATA, SIZE).state;
    expect(refreshed).toMatchObject({ status: 'todo', query: 'moderate', cursor: 0, mode: 'list' });
    expect(visibleEntries(DATA, refreshed).map((item) => item.id)).toEqual([127]);
  });
});

describe('text output', () => {
  it('prints a plain list for pipes and CI', () => {
    const text = plainOutput(DATA);
    expect(text.split('\n')[0]).toContain('Backlog (3 of 3');
    expect(text).toContain('#114  in review');
    expect(text).toContain('#126  blocked');
    expect(plainOutput(DATA, { source: 'phases' })).toContain('Phases index');
  });

  realPlan('loads the real plan files without parser errors', () => {
    const data = loadPlanData();
    expect(data.errors).toEqual([]);
    expect(data.entries.backlog.length).toBeGreaterThan(10);
    expect(data.entries.phases.length).toBeGreaterThan(250);
    const lines = renderFrame(createState(), data, { cols: 130, rows: 34 });
    expect(lines).toHaveLength(34);
    expect(lines.every((line) => displayWidth(line) <= 130)).toBe(true);
  });
});

const SORTED = {
  entries: {
    backlog: [
      entry({ id: 3, title: 'Zebra', status: 'todo', model: 'b', date: '2026-12-01', phase: 'P1' }),
      entry({ id: 1, title: 'Alpha', status: 'done', model: 'a', date: '2026-12-03', phase: 'P1' }),
      entry({ id: 2, title: 'Mike', status: 'blocked', model: '', date: '', phase: 'P2' }),
    ],
    phases: [],
  },
  readPlaybook: () => null,
};

describe('sorting', () => {
  it('sorts by id, status, model, date and title with a stable tiebreak', () => {
    const ids = (sort) => sortEntries(SORTED.entries.backlog, sort).map((item) => item.id);
    expect(ids('dispatch')).toEqual([3, 1, 2]);
    expect(ids('id')).toEqual([1, 2, 3]);
    expect(ids('status')).toEqual([2, 3, 1]);
    expect(ids('model')).toEqual([1, 3, 2]);
    expect(ids('date')).toEqual([1, 3, 2]);
    expect(ids('title')).toEqual([1, 2, 3]);
    expect(ids('unknown')).toEqual([3, 1, 2]);
    expect(SORTED.entries.backlog.map((item) => item.id)).toEqual([3, 1, 2]);
  });

  it('cycles the sort with s and applies it to the visible list', () => {
    expect(SORTS[0]).toBe('dispatch');
    let state = applyKey({ ...createState(), cursor: 2 }, 's', SORTED, SIZE).state;
    expect(state).toMatchObject({ sort: SORTS[1], cursor: 0 });
    expect(visibleEntries(SORTED, { ...state, sort: 'id' }).map((item) => item.id)).toEqual([1, 2, 3]);
    for (let index = 1; index < SORTS.length; index += 1) state = applyKey(state, 's', SORTED, SIZE).state;
    expect(state.sort).toBe('dispatch');
  });

  it('names the sort order in the filter bar', () => {
    const text = renderFrame(createState({ sort: 'model' }), SORTED, SIZE).join('\n');
    expect(text).toContain('sort: model');
    expect(renderFrame(createState(), SORTED, SIZE).join('\n')).toContain('sort: dispatch order');
  });
});

describe('group navigation and dependencies', () => {
  const GROUPS = {
    entries: {
      backlog: [
        entry({ id: 1, title: 'One', phase: 'P1' }),
        entry({ id: 2, title: 'Two', phase: 'P1' }),
        entry({ id: 3, title: 'Three', phase: 'P2' }),
        entry({ id: 4, title: 'Four', phase: 'P2' }),
      ],
      phases: [
        entry({ id: 111, status: 'done', title: 'Roster' }),
        entry({ id: 113, status: 'todo', title: 'Offers' }),
      ],
    },
    readPlaybook: () => null,
  };

  it('finds the first row of every group', () => {
    expect(groupStarts(GROUPS.entries.backlog)).toEqual([0, 2]);
    expect(groupStarts([])).toEqual([]);
    expect(groupStarts([entry({ phase: '' }), entry({ phase: '' })])).toEqual([0]);
  });

  it('jumps to the next and previous group with ] and [', () => {
    expect(applyKey(createState(), ']', GROUPS, SIZE).state.cursor).toBe(2);
    expect(applyKey({ ...createState(), cursor: 2 }, ']', GROUPS, SIZE).state.cursor).toBe(3);
    expect(applyKey({ ...createState(), cursor: 3 }, '[', GROUPS, SIZE).state.cursor).toBe(2);
    expect(applyKey({ ...createState(), cursor: 2 }, '[', GROUPS, SIZE).state.cursor).toBe(0);
    expect(applyKey(createState(), '[', GROUPS, SIZE).state.cursor).toBe(0);
    const empty = { entries: { backlog: [], phases: [] }, readPlaybook: () => null };
    expect(applyKey(createState(), ']', empty, SIZE).state.cursor).toBe(0);
  });

  it('classifies each dependency as done, open or unknown', () => {
    expect(dependencies({ needs: '111, 113, 999' }, GROUPS)).toEqual([
      { id: 111, status: 'done', title: 'Roster' },
      { id: 113, status: 'todo', title: 'Offers' },
      { id: 999, status: 'missing', title: 'not in the plan index' },
    ]);
    expect(dependencies({ needs: '—' }, GROUPS)).toEqual([]);
    expect(dependencies({ needs: '' }, GROUPS)).toEqual([]);

    const data = {
      entries: {
        backlog: [entry({ id: 1, title: 'Needs the roster', needs: '111', playbook: 'sessions/1.md' })],
        phases: GROUPS.entries.phases,
      },
      readPlaybook: () => null,
    };
    const text = renderFrame(createState(), data, { cols: 130, rows: 30 }).join('\n');
    expect(text).toContain('dependencies');
    expect(text).toContain('#111 [✓] done (met)');
  });
});

describe('empty state', () => {
  it('explains a filtered-empty list and how to undo it', () => {
    const text = renderFrame(createState({ status: 'done' }), DATA, SIZE).join('\n');
    expect(text).toContain('No task matches the current filters.');
    expect(text).toContain('Press Esc to clear the search');
  });

  it('explains an empty source', () => {
    const empty = { entries: { backlog: [], phases: [] }, readPlaybook: () => null };
    const text = renderFrame(createState(), empty, SIZE).join('\n');
    expect(text).toContain('No tasks found in this source.');
    expect(text).toContain('Press r to reload the plan files.');
  });
});

describe('reader search, wrap and edit', () => {
  const text = Array.from({ length: 120 }, (_, index) => `line ${index}${index === 40 ? ' TARGET' : ''}`).join('\n');
  const data = { entries: DATA.entries, readPlaybook: () => text };
  const long = `${'word '.repeat(60)}end`;
  const longData = { entries: DATA.entries, readPlaybook: () => long };
  const SMALL = { cols: 80, rows: 24 };

  it('wraps long lines and toggles wrapping with w', () => {
    const opened = applyKey(createState(), 'return', longData, SMALL).state;
    const wrapped = readerLines(opened.reader, SMALL.cols);
    expect(wrapped.length).toBeGreaterThan(3);
    expect(wrapped.every((item) => displayWidth(item.text) <= SMALL.cols)).toBe(true);
    expect(wrapped.map((item) => item.text).join(' ')).toContain('end');

    const off = applyKey(opened, 'w', longData, SMALL).state;
    expect(off.reader.wrap).toBe(false);
    expect(readerLines(off.reader, SMALL.cols)).toHaveLength(1);
    expect(applyKey(off, 'w', longData, SMALL).state.reader.wrap).toBe(true);
  });

  it('searches inside the reader and jumps to matches with n and N', () => {
    const opened = applyKey(createState(), 'return', data, SIZE).state;
    let typed = applyKey(opened, '/', data, SIZE).state;
    expect(typed.reader.typing).toBe(true);
    for (const char of 'target') typed = applyKey(typed, char, data, SIZE).state;
    expect(readerMatches(typed.reader)).toEqual([40]);
    expect(applyKey(typed, 'return', data, SIZE).state.reader.typing).toBe(false);

    const jumped = applyKey(applyKey(typed, 'return', data, SIZE).state, 'n', data, SIZE).state;
    expect(jumped.reader.scroll).toBe(40);
    expect(applyKey(jumped, 'n', data, SIZE).state.reader.scroll).toBe(40);
    expect(applyKey(jumped, 'N', data, SIZE).state.reader.scroll).toBe(40);

    const cleared = applyKey(jumped, 'escape', data, SIZE).state;
    expect(cleared.reader.query).toBe('');
    expect(applyKey(cleared, 'escape', data, SIZE).state.mode).toBe('list');
  });

  it('cancels a reader search and keeps the reader open', () => {
    const opened = applyKey(createState(), 'return', data, SIZE).state;
    const typing = applyKey(opened, '/', data, SIZE).state;
    const cancelled = applyKey(applyKey(typing, 't', data, SIZE).state, 'escape', data, SIZE).state;
    expect(cancelled).toMatchObject({ mode: 'reader' });
    expect(cancelled.reader.query).toBe('');
    expect(applyKey(opened, 'n', data, SIZE).state.reader.scroll).toBe(0);
  });

  it('asks the terminal to open the playbook in $EDITOR', () => {
    expect(applyKey(createState(), 'o', DATA, SIZE).effect).toMatchObject({
      type: 'edit',
      path: 'sessions/114-public-roster.md',
    });
    const opened = applyKey(createState(), 'return', DATA, SIZE).state;
    expect(applyKey(opened, 'o', DATA, SIZE).effect).toMatchObject({ type: 'edit' });
    const noPlaybook = { entries: { backlog: [entry({ id: 9, title: 'No file' })], phases: [] }, readPlaybook: () => null };
    expect(applyKey(createState(), 'o', noPlaybook, SIZE).effect).toBe(null);
  });
});

describe('dependency view', () => {
  const CHAIN = {
    entries: {
      backlog: [
        entry({ id: 10, title: 'Base roster', status: 'done', phase: 'P1' }),
        entry({ id: 20, title: 'School offers', status: 'todo', needs: '10', phase: 'P1' }),
        entry({ id: 30, title: 'Public roster page', status: 'blocked', needs: '20, 99', phase: 'P2' }),
      ],
      phases: [],
    },
    readPlaybook: () => null,
  };

  it('lists the tasks that need a task, sorted by id', () => {
    expect(dependents(10, CHAIN).map((item) => item.id)).toEqual([20]);
    expect(dependents(20, CHAIN).map((item) => item.id)).toEqual([30]);
    // A missing prerequisite still counts as a recorded need of #30.
    expect(dependents(99, CHAIN).map((item) => item.id)).toEqual([30]);
    expect(dependents(10, CHAIN).map((item) => item.id)).not.toContain(30);
    expect(dependents(10, CHAIN)[0].title).toBe('School offers');
  });

  it('walks needs and blocks to the depth limit', () => {
    const up = dependencyGraph(CHAIN.entries.backlog[2], CHAIN);
    expect(up.needs.map((node) => [node.id, node.depth, node.repeated])).toEqual([
      [20, 1, false],
      [10, 2, false],
      [99, 1, false],
    ]);
    expect(up.blocks).toEqual([]);

    const down = dependencyGraph(CHAIN.entries.backlog[0], CHAIN);
    expect(down.needs).toEqual([]);
    expect(down.blocks.map((node) => [node.id, node.depth])).toEqual([[20, 1], [30, 2]]);

    const deep = {
      entries: {
        backlog: Array.from({ length: 8 }, (_, index) => (index === 0
          ? entry({ id: 1, title: 'one' })
          : entry({ id: index + 1, title: `task ${index + 1}`, needs: String(index) }))),
        phases: [],
      },
      readPlaybook: () => null,
    };
    const capped = dependencyGraph(deep.entries.backlog[7], deep, 2);
    expect(Math.max(...capped.needs.map((node) => node.depth))).toBe(2);
    expect(dependencyGraph(null, CHAIN)).toEqual({ needs: [], blocks: [] });
  });

  it('stops a cycle instead of looping', () => {
    const cycle = {
      entries: {
        backlog: [
          entry({ id: 1, title: 'one', needs: '2' }),
          entry({ id: 2, title: 'two', needs: '1' }),
        ],
        phases: [],
      },
      readPlaybook: () => null,
    };
    const graph = dependencyGraph(cycle.entries.backlog[0], cycle);
    expect(graph.needs.map((node) => [node.id, node.repeated])).toEqual([[2, false], [1, true]]);
    expect(graph.needs).toHaveLength(2);
  });

  it('opens with d, moves the cursor and closes with Escape', () => {
    const opened = applyKey({ ...createState(), cursor: 2 }, 'd', CHAIN, SIZE);
    expect(opened.state).toMatchObject({ mode: 'deps', deps: { id: 30, cursor: 0 } });
    const moved = applyKey(opened.state, 'j', CHAIN, SIZE).state;
    expect(moved.deps.cursor).toBe(1);
    expect(applyKey(moved, 'k', CHAIN, SIZE).state.deps.cursor).toBe(0);
    expect(applyKey(moved, 'k', CHAIN, SIZE).state.deps.cursor).toBe(0);
    expect(applyKey(moved, 'G', CHAIN, SIZE).state.deps.cursor).toBe(2);
    expect(applyKey(moved, 'g', CHAIN, SIZE).state.deps.cursor).toBe(0);
    expect(applyKey(opened.state, 'escape', CHAIN, SIZE).state).toMatchObject({ mode: 'list', deps: null });
    expect(applyKey(opened.state, 'q', CHAIN, SIZE).state.mode).toBe('list');
  });

  it('re-roots on d and opens the selected task with Enter', () => {
    const data = {
      entries: {
        backlog: [
          entry({ id: 10, title: 'Base roster', status: 'done', phase: 'P1' }),
          entry({ id: 20, title: 'School offers', status: 'todo', needs: '10', phase: 'P1' }),
        ],
        phases: [entry({ id: 111, title: 'Index only', status: 'todo' })],
      },
      readPlaybook: () => null,
    };
    const rooted = applyKey({ ...createState(), cursor: 1 }, 'd', data, SIZE).state;
    expect(rooted.deps.id).toBe(20);
    expect(applyKey(rooted, 'd', data, SIZE).state.deps).toMatchObject({ id: 10, cursor: 0 });

    // Re-root onto a downstream task: #10 blocks #20, which blocks #30.
    const base = applyKey(createState(), 'd', CHAIN, SIZE).state;
    const downstream = applyKey(base, 'j', CHAIN, SIZE).state;
    expect(downstream.deps.cursor).toBe(1);
    const rerooted = applyKey(downstream, 'd', CHAIN, SIZE).state;
    expect(rerooted.deps).toMatchObject({ id: 30, cursor: 0 });
    expect(renderFrame(rerooted, CHAIN, SIZE).join('\n')).toContain('Dependencies  ·  #30 Public roster page');

    const jumped = applyKey(rooted, 'return', data, SIZE).state;
    expect(jumped).toMatchObject({ mode: 'list', deps: null, cursor: 0, query: '', status: 'all' });

    const withIndex = {
      ...data,
      entries: {
        backlog: [entry({ id: 5, title: 'Needs the index task', needs: '111' })],
        phases: [entry({ id: 111, title: 'Index only', status: 'todo' })],
      },
    };
    const view = applyKey(createState(), 'd', withIndex, SIZE).state;
    const crossSource = applyKey(view, 'return', withIndex, SIZE).state;
    expect(crossSource).toMatchObject({ mode: 'list', source: 'phases', cursor: 0 });
  });

  it('renders both sections, the counts and an empty graph', () => {
    const opened = applyKey({ ...createState(), cursor: 2 }, 'd', CHAIN, SIZE).state;
    const text = renderFrame(opened, CHAIN, SIZE);
    expect(text).toHaveLength(SIZE.rows);
    expect(text.every((line) => displayWidth(line) <= SIZE.cols)).toBe(true);
    const joined = text.join('\n');
    expect(joined).toContain('Dependencies  ·  #30 Public roster page');
    // The frame draws the section labels as "Needs — …" / "Blocks — …".
    expect(joined).toContain('Needs — what this task waits for (3)');
    expect(joined).toContain('Blocks — what waits for this task (0)');
    expect(joined).toContain('#20');
    expect(joined).toContain('#99');
    expect(joined).toContain('└ #20');
  });

  it('says when a task has no prerequisites and nothing waits for it', () => {
    const lonely = {
      entries: { backlog: [entry({ id: 7, title: 'Alone' })], phases: [] },
      readPlaybook: () => null,
    };
    const opened = applyKey(createState(), 'd', lonely, SIZE).state;
    const joined = renderFrame(opened, lonely, SIZE).join('\n');
    expect(joined).toContain('#7 has no recorded prerequisites.');
    expect(joined).toContain('Nothing in the plan needs this task yet.');
    expect(applyKey(opened, 'j', lonely, SIZE).state.deps.cursor).toBe(0);
  });

  it('prints the dependency view as text for --deps', () => {
    const text = dependenciesOutput(CHAIN, 10);
    expect(text.split('\n')[0]).toBe('# #10 Base roster');
    expect(text).toContain('needs — what this task waits for (0)');
    expect(text).toContain('blocks — what waits for this task (2)');
    expect(text).toContain('└ #20 [○] todo  School offers');
    expect(text).toContain('└ #30 [!] blocked  Public roster page');
    expect(dependenciesOutput(CHAIN, 999)).toContain('not in the plan index');
  });
});

describe('id coverage 0-1000', () => {
  const SESSION_DATA = {
    entries: {
      backlog: [entry({ id: 20, title: 'School offers', status: 'todo', needs: '10' })],
      phases: [entry({ id: 20, title: 'School offers', status: 'todo' })],
      sessions: [
        entry({ id: 1, title: 'Local admin request counts', status: 'not indexed', stage: 'session file' }),
        entry({ id: 10, title: 'Base roster', status: 'not indexed', stage: 'session file' }),
      ],
    },
    readPlaybook: () => null,
  };

  it('reads a session id from the file name and a title from the heading', () => {
    const files = ['001-first.md', '001-second.md', '009_x.md', '114-name.md', 'eval-evidence', 'notes.txt'];
    const sessions = parseSessionFiles(files, (relative) => {
      if (relative.includes('114')) return '# Session 114: Show the confirmed roster\n\nbody';
      if (relative.includes('001')) return '# Session 1\n\nbody';
      return '# 9: Bare heading\n';
    });
    expect(sessions.map((item) => [item.id, item.title])).toEqual([
      [1, 'First'],
      [9, 'Bare heading'],
      [114, 'Show the confirmed roster'],
    ]);
    // No reader: the file name is the title source, and no file is opened.
    expect(parseSessionFiles(files).map((item) => item.title)).toEqual([
      'First',
      'X',
      'Name',
    ]);
  });

  it('names a dependency that exists only as a session file', () => {
    expect(dependencies(SESSION_DATA.entries.backlog[0], SESSION_DATA)).toEqual([
      { id: 10, status: 'not indexed', title: 'Base roster' },
    ]);
    expect(dependents(10, SESSION_DATA).map((item) => item.id)).toEqual([20]);
    const text = renderFrame(applyKey(createState(), 'd', SESSION_DATA, SIZE).state, SESSION_DATA, SIZE).join('\n');
    expect(text).toContain('#10 [○] not indexed');
    expect(text).toContain('Base roster');
  });

  it('counts indexed, session-file and absent ids in a range', () => {
    const small = coverage(SESSION_DATA, 0, 12);
    expect(small.total).toBe(13);
    expect(small.indexed).toEqual([]);
    expect(small.fileOnly).toEqual([1, 10]);
    expect(small.absent).toEqual([0, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12]);

    const wide = coverage(SESSION_DATA, 0, 25);
    expect(wide.indexed).toEqual([20]);
    expect(wide.indexed.length + wide.fileOnly.length + wide.absent.length).toBe(wide.total);
  });

  it('reports a gap in plain text', () => {
    const text = coverageOutput(SESSION_DATA, 0, 5);
    expect(text.split('\n')[0]).toBe('# Session ids 0-5 (6 ids)');
    expect(text).toContain('session file');
    expect(text).toContain('absent:');
  });

  it('still shows who needs an id that is absent', () => {
    const text = dependenciesOutput(SESSION_DATA, 500);
    expect(text).toContain('# #500 not in the plan index');
    expect(text).toContain('blocks — what waits for this task (0)');
    const unknown = applyKey(createState(), 'd', SESSION_DATA, SIZE).state;
    expect(renderFrame({ ...unknown, deps: { id: 500, cursor: 0 } }, SESSION_DATA, SIZE).join('\n'))
      .toContain('ids 0–1000');
  });

  realPlan('covers the whole 0-1000 range of the real plan', () => {
    const data = loadPlanData();
    const report = coverage(data);
    expect(report.total).toBe(1001);
    expect(report.indexed.length + report.fileOnly.length + report.absent.length).toBe(1001);
    expect(report.indexed).toContain(114);
    expect(report.fileOnly).toContain(1);
    expect(report.fileOnly.length).toBeGreaterThan(0);
    expect(report.fileOnly.every((id) => data.sessions.some((item) => item.id === id))).toBe(true);
    expect(report.absent).toContain(0);
    expect(report.absent.length).toBeGreaterThan(0);
    expect(data.sessions.length).toBeGreaterThan(400);
    expect(data.sessions.every((item) => item.title)).toBe(true);
  });
});

describe('park and unpark', () => {
  it('parks the selected task out of the list and back', () => {
    const parked = applyKey(createState(), 'p', DATA, SIZE).state;
    expect(parked.parked).toEqual([114]);
    expect(parked.notice).toContain('parked #114 · 1 parked · P shows');
    expect(visibleEntries(DATA, parked).map((item) => item.id)).toEqual([127, 126]);
    expect(renderFrame(parked, DATA, SIZE).join('\n')).toContain('1 parked hidden');

    const shown = applyKey(parked, 'P', DATA, SIZE).state;
    expect(shown.showParked).toBe(true);
    expect(visibleEntries(DATA, shown).map((item) => item.id)).toEqual([114, 127, 126]);
    const back = applyKey(shown, 'p', DATA, SIZE).state;
    expect(back.parked).toEqual([]);
    expect(back.notice).toContain('unparked #114');
  });

  it('marks a parked row and says so in the detail pane', () => {
    const parked = applyKey(createState(), 'p', DATA, SIZE).state;
    const shown = applyKey(parked, 'P', DATA, SIZE).state;
    const text = renderFrame(shown, DATA, SIZE).join('\n').replace(/\u001b\[[0-9;]*m/g, '');
    expect(text).toContain('#114~');
    expect(text).toContain('1 parked shown');
    expect(text).toContain('yes — P shows parked');
  });

  it('explains a list that only holds parked tasks', () => {
    const single = { entries: { backlog: [entry({ id: 9, title: 'Only' })], phases: [] }, readPlaybook: () => null };
    const parked = applyKey(createState(), 'p', single, SIZE).state;
    const text = renderFrame(parked, single, SIZE).join('\n');
    expect(text).toContain('No tasks shown — all are parked.');
    expect(text).toContain('Press P to show parked tasks.');
    // With every row hidden there is nothing to select, so P comes first.
    expect(applyKey(parked, 'p', single, SIZE).state.parked).toEqual([9]);
    const shown = applyKey(parked, 'P', single, SIZE).state;
    expect(applyKey(shown, 'p', single, SIZE).state.parked).toEqual([]);
  });

  it('unparks a task when the dependency view opens it', () => {
    const data = {
      entries: {
        backlog: [
          entry({ id: 10, title: 'Base', status: 'done' }),
          entry({ id: 20, title: 'Middle', status: 'todo', needs: '10' }),
        ],
        phases: [],
      },
      readPlaybook: () => null,
    };
    const parked = applyKey({ ...createState(), cursor: 1 }, 'p', data, SIZE).state;
    expect(parked.parked).toEqual([20]);
    const opened = applyKey({ ...createState(), cursor: 0 }, 'd', data, SIZE).state;
    const jumped = applyKey(opened, 'return', data, SIZE).state;
    expect(jumped.parked).toEqual([]);
    expect(visibleEntries(data, jumped)[jumped.cursor].id).toBe(20);
  });
});

describe('color', () => {
  it('colors the screen with ANSI and keeps the width exact', () => {
    const colored = renderFrame(createState(), DATA, SIZE);
    expect(colored.join('\n')).toContain('\u001b[');
    expect(colored.every((line) => displayWidth(line) === SIZE.cols)).toBe(true);
    const plain = renderFrame(createState({ color: false }), DATA, SIZE).join('\n');
    expect(plain).not.toContain('\u001b[');
  });

  it('colors the status, the headings, the deps view and the help', () => {
    const row = renderFrame(createState(), DATA, SIZE).join('\n');
    expect(row).toContain('\u001b[93m[◐]'); // in review glyph in the list
    const deps = applyKey({ ...createState(), cursor: 2 }, 'd', DATA, SIZE).state;
    expect(renderFrame(deps, DATA, SIZE).join('\n')).toContain('\u001b[96m');
    const help = applyKey(createState(), '?', DATA, SIZE).state;
    expect(renderFrame(help, DATA, SIZE).join('\n')).toContain('\u001b[1;97m');
    // 100 columns shows the detail pane, which is where the model field is cyan.
    expect(renderFrame(createState({ sort: 'model' }), DATA, { cols: 100, rows: 18 }).join('\n'))
      .toContain('\u001b[96m');
  });
});

describe('model group picker', () => {
  const GROUP_DATA = {
    entries: {
      backlog: [entry({ id: 114, title: 'Show the roster', status: 'in review', groups: ['design'] })],
      phases: [],
      sessions: [],
    },
    backlog: [{ id: 114, requested_model_groups: ['design'] }],
    modelGroups: new Map([['design', ['a/x']], ['economy', ['b/y', 'c/z']]]),
    readPlaybook: () => null,
  };

  it('lists the registered groups in name order', () => {
    expect(groupNames(GROUP_DATA)).toEqual(['design', 'economy']);
    expect(groupNames({})).toEqual([]);
    expect(taskGroups(GROUP_DATA, 114)).toEqual(['design']);
    expect(taskGroups(GROUP_DATA, 999)).toEqual([]);
  });

  it('opens the picker on the selected task and marks its group', () => {
    const opened = applyKey(createState(), 'm', GROUP_DATA, SIZE).state;
    expect(opened.mode).toBe('group');
    expect(opened.groupTask).toBe(114);
    expect(opened.groupCursor).toBe(0);
    const text = renderFrame(opened, GROUP_DATA, SIZE).join('\n').replace(/\u001b\[[0-9;]*m/g, '');
    expect(text).toContain('Model group · task 114');
    expect(text).toContain('design');
    expect(text).toContain('2 models');
    expect(text).toContain('● design');
    expect(text).toContain('c clear');
  });

  it('assigns the group under the cursor and clears it with c', () => {
    const opened = applyKey(createState(), 'm', GROUP_DATA, SIZE).state;
    const moved = applyKey(opened, 'j', GROUP_DATA, SIZE).state;
    expect(moved.groupCursor).toBe(1);
    const applied = applyKey(moved, 'return', GROUP_DATA, SIZE);
    expect(applied.effect).toEqual({ type: 'assign', id: 114, group: 'economy' });
    expect(applied.state.mode).toBe('list');
    const cleared = applyKey(opened, 'c', GROUP_DATA, SIZE);
    expect(cleared.effect).toEqual({ type: 'assign', id: 114, group: null });
    expect(applyKey(opened, 'escape', GROUP_DATA, SIZE).effect).toBe(null);
  });

  it('explains why the picker cannot open', () => {
    const bare = { entries: { backlog: [entry({ id: 5, title: 'Only' })], phases: [] }, modelGroups: new Map() };
    const none = applyKey(createState(), 'm', bare, SIZE).state;
    expect(none.mode).toBe('list');
    expect(none.notice).toContain('no model group is registered');
    const broken = applyKey(createState(), 'm', { entries: GROUP_DATA.entries, groupsError: 'bad registry' }, SIZE).state;
    expect(broken.notice).toContain('bad registry');
  });

  it('refuses a write when the plan files are missing', () => {
    const outcome = assignModelGroup({
      id: 114,
      group: 'design',
      groups: GROUP_DATA.modelGroups,
      claims: [],
      file: '/tmp/salsa-plan-missing-backlog.yaml',
    });
    expect(outcome.ok).toBe(false);
    expect(outcome.reason).toContain('backlog.yaml');
  });
});

describe('id list 0-1000', () => {
  const data = loadPlanData();

  it('holds one row for every id, in order', () => {
    expect(data.entries.ids).toHaveLength(1001);
    expect(data.entries.ids[0].id).toBe(0);
    expect(data.entries.ids[1000].id).toBe(1000);
    expect(data.entries.ids.every((item, index) => item.id === index)).toBe(true);
  });

  realPlan('names a known id and marks an absent one', () => {
    const known = data.entries.ids.find((item) => item.id === 114);
    expect(known.title).not.toBe('');
    expect(known.status).not.toBe('absent');
    const absent = data.entries.ids.find((item) => item.status === 'absent');
    expect(absent.status).toBe('absent');
    expect(absent.title).toBe('no task and no session file');
  });

  it('switches to the id list with 3 and opens the graph with Enter', () => {
    const switched = applyKey(createState(), '3', data, SIZE).state;
    expect(switched.source).toBe('ids');
    expect(visibleEntries(data, switched)).toHaveLength(1001);
    const moved = applyKey(applyKey(switched, 'G', data, SIZE).state, 'k', data, SIZE).state;
    expect(moved.cursor).toBe(999);
    const opened = applyKey(switched, 'return', data, SIZE).state;
    expect(opened.mode).toBe('deps');
    const text = renderFrame(switched, data, SIZE).join('\n');
    expect(text).toContain('IDs 0-1000');
    expect(text).toContain('1001 ids');
  });

  it('prints the id list as plain text', () => {
    const text = plainOutput(data, { source: 'ids' });
    expect(text.split('\n')[0]).toBe('# Session ids 0-1000 (1001 of 1001, document order)');
    expect(text).toContain('no task and no session file');
  });
});
