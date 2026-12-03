/* Shared types for the profile pages. */

/** Owner-only call to action shown inside empty states. */
export type Cta = { label: string; to: string };

export type LevelName = "Beginner" | "Intermediate" | "Advanced";
export type Level = { name: LevelName; offered: boolean; note?: string };
export const LEVEL_NAMES: LevelName[] = ["Beginner", "Intermediate", "Advanced"];
