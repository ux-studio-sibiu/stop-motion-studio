// When a key press belongs to whatever has the keyboard, not to a studio shortcut. One place, so
// the shortcuts can't drift apart (they did once: Ctrl+Z ignored the speed slider, step 16).

const NOT_TEXT = ["range", "checkbox", "radio", "button", "submit", "reset", "color", "file", "image"];

// A field you type in. It has its own editing keys and its own undo, so Ctrl+Z is left to it.
export function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLInputElement) return !NOT_TEXT.includes(target.type);
  return target.isContentEditable || target instanceof HTMLTextAreaElement;
}

// Where the keyboard goes when Tab takes a picture (useCapture): the screen's own root
// (data-keyboard-home, tabIndex -1, no focus ring), not a button or tab, and not nowhere: with
// nothing focused, some browser extensions take Tab for themselves (HARPA AI opens its panel).
export function parkKeyboard(): void {
  const home = document.querySelector<HTMLElement>("[data-keyboard-home]");
  if (home) home.focus({ preventScroll: true });
  else (document.activeElement as HTMLElement | null)?.blur?.();
}

// The buttons of a wireless remote, which take a picture. A presenter's clicker sends Page Down for
// "next" (and Tab for its link button, useCapture); a phone's Bluetooth camera remote (a selfie
// button) sends Volume Up, or Enter, depending on the model. Volume keys reach the page only where
// the browser passes them on (Android Chrome does; iPhone browsers keep them).
export const CLICKER_KEYS: readonly string[] = ["PageDown"];
export const PHONE_REMOTE_KEYS: readonly string[] = ["Enter", "AudioVolumeUp", "AudioVolumeDown", "VolumeUp", "VolumeDown"];

// Elements that do something with Space or Enter themselves: a button presses, a link is followed.
const PRESSABLE = ["BUTTON", "A", "SUMMARY"];

// Anything that already does something with Space or Enter: a text field, or a button, link,
// menu or other input (Space presses a button, Enter follows a link), or a widget that handles its
// own keys (role="application": the stage's editing layers, where Enter starts typing in a
// bubble, step 23). Play (Enter) leaves those keys to it.
export function ownsKey(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return isTextEntry(target) || ["INPUT", "SELECT", ...PRESSABLE].includes(target.tagName) || target.getAttribute("role") === "application";
}

// The same, for the keys that take a picture (Space, a remote's buttons: useCapture), except a
// button (or a checkbox: a picture's skip tick) that got the keyboard by being clicked or tapped: it keeps the keyboard, but the key is
// a picture, or Play, clicked earlier, would start playing when Space is meant for the camera.
// A button reached with the keyboard keeps the key: Space presses it. (Not :focus-visible:
// Chrome turns that on for a clicked button as soon as a key is pressed on it.)
export function keyIsTheirs(target: EventTarget | null): boolean {
  if (!ownsKey(target)) return false;
  const pressable = target instanceof HTMLElement && (PRESSABLE.includes(target.tagName) || (target instanceof HTMLInputElement && (target.type === "checkbox" || target.type === "radio")));
  return !pressable || target !== pointerFocused;
}

// Keeps track of the element that last got the keyboard from a click or tap (a pointer press just
// before it), for keyIsTheirs. Started by the views that take pictures (useCapture); once is enough.
let pointerFocused: EventTarget | null = null;
let watching = false;
export function watchPointerFocus(): void {
  if (watching || typeof document === "undefined") return;
  watching = true;
  let pressedAt = -Infinity;
  document.addEventListener("pointerdown", () => { pressedAt = performance.now(); }, true);
  document.addEventListener("focusin", (event) => { pointerFocused = performance.now() - pressedAt < 500 ? event.target : null; }, true);
}
