import { tr, read, write, storageWarning } from "./ui.js";
import { titleOf } from "./locale.js";
import { lessons } from "./lessons.js";

// The order of the Class XII practical file is independent of the syllabus
// order. In particular, parallel precedes series and half deflection is last.
export const practicalIndex = [0, 1, 3, 2, 9, 11, 12, 16, 4];
export const starLabel = tr("Starred", "तारांकित");
const saved = read("stars", null);
const initial = Array.isArray(saved) ? saved : practicalIndex;
const selected = new Set(initial.filter((id) => Number.isInteger(id) && lessons[id]));
export const starred = () =>
  [
    ...practicalIndex.filter((id) => selected.has(id)),
    ...[...selected].filter((id) => !practicalIndex.includes(id)),
  ].map((id) => lessons[id]);
export function restoreIndex() {
  for (const id of practicalIndex) selected.add(id);
  persist();
}
function persist() {
  if (!write("stars", [...selected])) storageWarning();
  window.dispatchEvent(new Event("labstars"));
}
export function bindStar(button, l, onChange) {
  const active = selected.has(l.id);
  const text = (active ? tr("Unstar ", "तारा हटाएं · ") : tr("Star ", "तारा लगाएं · ")) + titleOf(l);
  button.classList.add("star");
  button.setAttribute("aria-pressed", String(active));
  button.setAttribute("aria-label", text);
  button.title = text;
  button.innerHTML =
    '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path d="M12 2.7 15 8.8 21.8 9.8 16.9 14.6 18 21.3 12 18.1 6 21.3 7.1 14.6 2.2 9.8 9 8.8Z" stroke-linejoin="round" stroke-width="1.8" stroke="currentColor"/></svg>';
  button.onclick = () => {
    if (selected.has(l.id)) selected.delete(l.id);
    else selected.add(l.id);
    persist();
    bindStar(button, l, onChange);
    onChange?.();
  };
}
