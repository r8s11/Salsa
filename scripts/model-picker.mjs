// Keyboard model picker for plan:review. It only chooses identifiers: every
// choice comes from the existing registry through searchModels, favorites and
// recents only change order, and the caller applies the selection through the
// existing validated assignment path. No assignment rule or registry lives here.
import { searchModels } from './check-plan.mjs';
import { orderChoices } from './plan-preferences.mjs';

export const PICKER_PAGE = 8;

/** Ranked matches with the favorite/recent tags the picker shows. */
export function pickerMatches(query, modelGroups, { favorites = [], recent = [] } = {}) {
  const favoriteSet = new Set(favorites);
  const recentSet = new Set(recent);
  return orderChoices(searchModels(query, modelGroups), favorites).map((model) => ({
    id: model.id,
    aliases: model.aliases,
    groups: model.groups,
    ...(favoriteSet.has(model.id) && { favorite: true }),
    ...(recentSet.has(model.id) && { recent: true }),
  }));
}

/**
 * Picker state. `commandHeads` keeps the existing text commands reachable: a
 * query that starts with one of them is treated as that command, not a search.
 */
export function createPicker({ modelGroups, favorites = [], recent = [], commandHeads = [] } = {}) {
  return {
    modelGroups,
    favorites: [...favorites],
    recent: [...recent],
    commandHeads: [...commandHeads],
    query: '',
    cursor: 0,
    selected: [],
    done: null,
  };
}

function matchesOf(state) {
  return pickerMatches(state.query, state.modelGroups, state);
}

export function pickerCommand(state) {
  const [head, ...rest] = state.query.trim().split(/\s+/);
  const command = (head ?? '').toLowerCase();
  if (!command || !state.commandHeads.includes(command)) return null;
  return [command, ...rest].join(' ');
}

function clamp(state) {
  const length = matchesOf(state).length;
  state.cursor = length ? Math.min(state.cursor, length - 1) : 0;
  return state;
}

/** The visible window of choices, cursor marked, plus the selection preview. */
export function pickerView(state) {
  const matches = matchesOf(state);
  const command = pickerCommand(state);
  const lines = [];
  lines.push(`Search: "${state.query}"`);
  if (command) {
    lines.push(`» Text command ready: ${command} · enter applies it`);
  }
  if (!matches.length) {
    lines.push(command ? 'No model search active.' : 'No model matches this search.');
  } else {
    const start = Math.max(0, Math.min(state.cursor - Math.floor(PICKER_PAGE / 2), matches.length - PICKER_PAGE));
    for (const [offset, choice] of matches.slice(start, start + PICKER_PAGE).entries()) {
      const position = start + offset;
      lines.push(`${position === state.cursor ? '>' : ' '} ${choice.id}`
        + `${choice.favorite ? ' ★ favorite' : ''}${choice.recent ? ' · recent' : ''}`
        + ` · aliases: ${choice.aliases.join(', ') || '—'}`
        + ` · groups: ${choice.groups.join(', ') || '—'}`);
    }
  }
  const selected = state.selected.length
    ? `Selected (${state.selected.length}): ${state.selected.join(', ')}`
    : 'Selected (0): none';
  lines.push(selected);
  lines.push('↑/↓ move · space select · enter confirm · esc cancel · type to search');
  return { lines, matches, command, selected: [...state.selected] };
}

/**
 * Apply one keypress. Returns the same state plus a `done` result once the
 * picker confirms ({ models }), cancels ({ cancelled: true }) or hands a text
 * command back to the caller ({ command }).
 */
export function pickerKey(state, press = {}) {
  const { str = '', key = {} } = press;
  if (key.ctrl && key.name === 'c') return { ...state, done: { cancelled: true } };
  const name = key.name;
  if (name === 'escape') return { ...state, done: { cancelled: true } };

  if (name === 'up' || str === 'k') {
    const length = matchesOf(state).length;
    return clamp({ ...state, cursor: length ? (state.cursor - 1 + length) % length : 0 });
  }
  if (name === 'down' || str === 'j') {
    const length = matchesOf(state).length;
    return clamp({ ...state, cursor: length ? (state.cursor + 1) % length : 0 });
  }
  if (name === 'return' || name === 'enter') {
    const command = pickerCommand(state);
    if (command) return { ...state, done: { command } };
    const matches = matchesOf(state);
    if (state.selected.length) return { ...state, done: { models: [...state.selected] } };
    const choice = matches[state.cursor];
    return choice ? { ...state, done: { models: [choice.id] } } : state;
  }
  if (str === ' ' || name === 'space') {
    // A policy command needs the space inside its text, so it is typed there
    // instead of toggling; everywhere else space selects.
    const typingCommand = state.commandHeads.includes(
      (state.query.trim().split(/\s+/)[0] ?? '').toLowerCase(),
    );
    if (typingCommand) return clamp({ ...state, query: `${state.query} `, cursor: 0 });
    const choice = matchesOf(state)[state.cursor];
    if (!choice) return state;
    const selected = state.selected.includes(choice.id)
      ? state.selected.filter((id) => id !== choice.id)
      : [...state.selected, choice.id];
    return { ...state, selected };
  }
  if (name === 'backspace') {
    return clamp({ ...state, query: state.query.slice(0, -1), cursor: 0 });
  }
  // Printable text appends to the search; a paste arrives as one multi-character string.
  if (str && !key.ctrl && !/[\x00-\x1f]/.test(str)) {
    return clamp({ ...state, query: `${state.query}${str}`, cursor: 0 });
  }
  return state;
}

/**
 * Interactive loop. IO is injected so an interaction test can drive keys and
 * see exactly what the owner sees without a terminal.
 */
export async function runModelPicker({
  modelGroups,
  favorites = [],
  recent = [],
  commandHeads = [],
  readKey,
  write,
  confirm,
} = {}) {
  let state = createPicker({ modelGroups, favorites, recent, commandHeads });
  const render = () => {
    for (const line of pickerView(state).lines) write(line);
  };
  render();
  for (;;) {
    const press = await readKey();
    state = pickerKey(state, press);
    if (state.done) break;
    render();
  }
  if (state.done.cancelled) {
    write('Cancelled; no model selected.');
    return { cancelled: true };
  }
  if (state.done.command) return { command: state.done.command };
  const models = state.done.models;
  write(`Selected (${models.length}): ${models.join(', ')}`);
  const accepted = confirm
    ? await confirm(`Assign ${models.length === 1 ? models[0] : `${models.length} models`}?`)
    : true;
  if (!accepted) {
    write('Cancelled; no model selected.');
    return { cancelled: true };
  }
  return { models };
}
