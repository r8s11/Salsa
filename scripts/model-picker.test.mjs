import { describe, expect, it } from "vitest";
import { parseModelGroupRegistry } from "./check-plan.mjs";
import {
  PICKER_PAGE,
  createPicker,
  pickerKey,
  pickerMatches,
  pickerView,
  runModelPicker,
} from "./model-picker.mjs";
import { parseAssignmentInput } from "./plan-review.mjs";

const GROUPS = parseModelGroupRegistry({
  version: 1,
  aliases: {
    sol: "openai/gpt-6.2-sol",
    opus: "anthropic/claude-opus-5-5",
    astra: "openai/gpt-6.2-astra",
  },
  groups: {
    design: ["openai/gpt-6.2-astra", "anthropic/claude-opus-5-5"],
    engineering: ["openai/gpt-6.2-sol", "opencode-go/gpt-6.2-sol"],
    economy: ["opencode/deepseek-v4.1-flash-free"],
  },
});

const COMMANDS = ["model", "models", "group", "groups", "prefer", "manual", "clear", "none", "any"];

const press = (str = "", name) => ({ str, key: name ? { name } : {} });
const type = (state, text) => [...text].reduce((current, char) => pickerKey(current, press(char)), state);
const open = (options = {}) => createPicker({ modelGroups: GROUPS, commandHeads: COMMANDS, ...options });

describe("picker search", () => {
  it("searches by model name, alias and provider", () => {
    expect(pickerMatches("gpt-6.2-sol", GROUPS).map(({ id }) => id)).toContain("openai/gpt-6.2-sol");
    expect(pickerMatches("opus", GROUPS).map(({ id }) => id)[0]).toBe("anthropic/claude-opus-5-5");
    expect(pickerMatches("anthropic", GROUPS).map(({ id }) => id)).toEqual(["anthropic/claude-opus-5-5"]);
    expect(pickerMatches("design", GROUPS).map(({ id }) => id)).toEqual(
      expect.arrayContaining(["openai/gpt-6.2-astra", "anthropic/claude-opus-5-5"]),
    );
    expect(pickerMatches("ghost", GROUPS)).toEqual([]);
  });

  it("keeps favorites first and tags favorites and recents", () => {
    const matches = pickerMatches("gpt-6.2-sol", GROUPS, {
      favorites: ["opencode-go/gpt-6.2-sol"],
      recent: ["openai/gpt-6.2-sol"],
    });
    expect(matches.map(({ id }) => id)).toEqual(["opencode-go/gpt-6.2-sol", "openai/gpt-6.2-sol"]);
    expect(matches[0].favorite).toBe(true);
    expect(matches[1].recent).toBe(true);
    // Ordering never adds or drops an identity.
    expect(matches.map(({ id }) => id).sort())
      .toEqual(pickerMatches("gpt-6.2-sol", GROUPS).map(({ id }) => id).sort());
  });
});

describe("picker keyboard", () => {
  it("moves with arrows and j/k, wrapping at the ends", () => {
    let state = open();
    const first = pickerView(state).matches[0].id;
    state = pickerKey(state, press("", "down"));
    const second = pickerView(state).matches[1].id;
    expect(pickerView(state).lines[0]).toBe('Search: ""');
    expect(pickerView(state).lines.find((line) => line.startsWith("> "))).toContain(second);
    state = pickerKey(state, press("", "up"));
    expect(pickerView(state).lines.find((line) => line.startsWith("> "))).toContain(first);
    // Up from the first row wraps to the last row.
    state = pickerKey(state, press("", "up"));
    const last = pickerView(state).matches.at(-1).id;
    expect(pickerView(state).lines.find((line) => line.startsWith("> "))).toContain(last);
    expect(pickerView(state).lines.length).toBeLessThanOrEqual(2 + PICKER_PAGE + 2);
  });

  it("selects several models with space and shows a preview", () => {
    let state = open();
    state = pickerKey(state, press(" "));
    const first = pickerView(state).matches[0].id;
    state = pickerKey(state, press("", "down"));
    state = pickerKey(state, press(" "));
    const second = pickerView(state).matches[1].id;

    const view = pickerView(state);
    expect(view.selected).toEqual([first, second]);
    expect(view.lines).toContain(`Selected (2): ${first}, ${second}`);

    state = pickerKey(state, press("", "return"));
    expect(state.done).toEqual({ models: [first, second] });
  });

  it("toggles a selection off again", () => {
    let state = pickerKey(open(), press(" "));
    const first = pickerView(state).matches[0].id;
    state = pickerKey(state, press(" "));
    expect(pickerView(state).selected).toEqual([]);
    expect(pickerView(state).lines).toContain("Selected (0): none");
    expect(first).toBeTruthy();
  });

  it("confirms the model under the cursor when nothing is selected", () => {
    const state = pickerKey(open(), press("", "return"));
    expect(state.done).toEqual({ models: [pickerView(open()).matches[0].id] });
  });

  it("cancels with escape and ctrl+c", () => {
    expect(pickerKey(open(), press("", "escape")).done).toEqual({ cancelled: true });
    expect(pickerKey(open(), { str: "c", key: { name: "c", ctrl: true } }).done)
      .toEqual({ cancelled: true });
  });

  it("types a search, deletes it, and never treats typing as a command prefix", () => {
    let state = type(open(), "anthropic");
    expect(pickerView(state).matches.map(({ id }) => id)).toEqual(["anthropic/claude-opus-5-5"]);
    state = pickerKey(state, press("", "backspace"));
    expect(pickerView(state).lines[0]).toBe('Search: "anthropi"');
  });

  it("hands policy text back to the caller so existing commands remain available", () => {
    const state = type(open(), "group design");
    const view = pickerView(state);
    expect(view.command).toBe("group design");
    expect(view.lines).toContain("» Text command ready: group design · enter applies it");
    expect(pickerKey(state, press("", "return")).done).toEqual({ command: "group design" });

    // The handed-back line still goes through the existing parser.
    expect(parseAssignmentInput("group design").assignment).toEqual({
      policy: "groups", groups: ["design"],
    });
  });
});

describe("runModelPicker interaction", () => {
  const keys = (items) => {
    const queue = [...items];
    return async () => queue.shift() ?? press("", "escape");
  };

  it("renders the list, previews the selection and returns it after confirmation", async () => {
    const written = [];
    const questions = [];
    const result = await runModelPicker({
      modelGroups: GROUPS,
      favorites: ["opencode/deepseek-v4.1-flash-free"],
      recent: ["openai/gpt-6.2-sol"],
      commandHeads: COMMANDS,
      readKey: keys([press(" "), press("", "return")]),
      write: (line) => written.push(line),
      confirm: async (question) => { questions.push(question); return true; },
    });

    expect(result).toEqual({ models: ["opencode/deepseek-v4.1-flash-free"] });
    expect(written).toContainEqual(expect.stringContaining("opencode/deepseek-v4.1-flash-free ★ favorite"));
    expect(written).toContain("Selected (1): opencode/deepseek-v4.1-flash-free");
    expect(questions).toEqual(["Assign opencode/deepseek-v4.1-flash-free?"]);
  });

  it("cancels without applying anything when the owner declines or escapes", async () => {
    const written = [];
    const declined = await runModelPicker({
      modelGroups: GROUPS,
      readKey: keys([press(" ", "space"), press("", "return")]),
      write: (line) => written.push(line),
      confirm: async () => false,
    });
    expect(declined).toEqual({ cancelled: true });
    expect(written.at(-1)).toBe("Cancelled; no model selected.");

    const escaped = await runModelPicker({
      modelGroups: GROUPS,
      readKey: keys([press("", "escape")]),
      write: () => {},
      confirm: async () => true,
    });
    expect(escaped).toEqual({ cancelled: true });
  });

  it("returns a policy command instead of models", async () => {
    const result = await runModelPicker({
      modelGroups: GROUPS,
      commandHeads: COMMANDS,
      readKey: keys([...[..."models Sol,Opus"].map((char) => press(char)), press("", "return")]),
      write: () => {},
      confirm: async () => true,
    });
    expect(result).toEqual({ command: "models Sol,Opus" });
    expect(parseAssignmentInput(result.command).assignment)
      .toEqual({ policy: "models", models: ["Sol", "Opus"] });
  });
});
