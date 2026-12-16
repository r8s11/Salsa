/**
 * Copy-desk proof marks. The hanging margin of every listing carries one,
 * so a column of marks reads vertically as the state of the whole week
 * before a single word is read.
 *
 * Drawn as geometry rather than glyphs: these are marks, not characters,
 * and they must hold their weight against agate type at 13px.
 */

import { DESK_STATE_LABEL, type DeskState } from "./deskModel";
import { MarginMarkArt } from "./MarginMarkArt";

interface MarginMarkProps {
  state: DeskState;
  /**
   * Marks are redundant with adjacent text on most rows. Keep them out of
   * the accessibility tree there, and label them only where the mark is the
   * sole carrier of state.
   */
  labelled?: boolean;
}

export default function MarginMark({ state, labelled = false }: MarginMarkProps) {
  const label = DESK_STATE_LABEL[state];

  return <MarginMarkArt labelled={labelled} label={label} state={state} />;
}
