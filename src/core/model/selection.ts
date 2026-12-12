// Selecting pictures on the timeline. Selections are kept in timeline order, so "the last
// selected picture" is always the rightmost one.

// Everything between `anchor` (where a Shift+click range started) and `target`, both included.
// Without an anchor in the order, just the target.
export function selectRange(order: readonly string[], anchor: string | undefined, target: string): string[] {
  const from = anchor === undefined ? -1 : order.indexOf(anchor);
  const to = order.indexOf(target);
  if (to < 0) return [];
  if (from < 0) return [target];
  return order.slice(Math.min(from, to), Math.max(from, to) + 1);
}

// Ctrl/Cmd+click: adds the picture, or takes it out if it was selected. Result in timeline order.
export function toggleInSelection(order: readonly string[], selection: readonly string[], id: string): string[] {
  const selected = new Set(selection);
  if (selected.has(id)) selected.delete(id); else selected.add(id);
  return inOrder(order, selected);
}

export function inOrder(order: readonly string[], ids: Iterable<string>): string[] {
  const wanted = new Set(ids);
  return order.filter((id) => wanted.has(id));
}

// Where the next picture goes: right after the rightmost selected picture, or at the end.
// The picture the stage shows when not playing: the rightmost selected one, or the last. -1 if
// there are none.
export function shownIndex(order: readonly string[], selection: readonly string[]): number {
  const id = inOrder(order, selection).at(-1) ?? order.at(-1);
  return id ? order.indexOf(id) : -1;
}

export function insertIndexAfter(order: readonly string[], selection: readonly string[]): number {
  const selected = new Set(selection);
  const last = order.findLastIndex((id) => selected.has(id));
  return last < 0 ? order.length : last + 1;
}

// The arrow keys' walk along the timeline (and the previous / next buttons'): from picture
// `current` (-1: none), the next one along that isn't skipped (Frame.skipped). With nothing
// current, forwards starts at the first, backwards at the last. `wrap`: past an end, round to the
// other; otherwise it stops at the last one along. -1 when no picture can be reached.
export function stepAlong(order: readonly string[], current: number, direction: -1 | 1, skipped: (id: string) => boolean, wrap = false): number {
  const count = order.length;
  if (count === 0) return -1;
  let index = current < 0 ? (direction > 0 ? -1 : count) : current;
  for (let i = 0; i < count; i++) {
    index += direction;
    if (index < 0 || index >= count) {
      if (!wrap) break;
      index = (index + count) % count;
    }
    if (!skipped(order[index])) return index;
  }
  return current >= 0 && current < count ? current : -1;
}
