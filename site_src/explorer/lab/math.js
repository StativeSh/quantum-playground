// The lab, print view and PDF share the same local LaTeX-to-SVG renderer.
// Keep the solver, saved readings and exports independent of display markup.
const cache = new Map();
const pending = new WeakMap();
let engine;
const delimiters = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\((.+?)\\\)|\$([^\n$]+?)\$/g;
const commands = new Set(
  (
    "ell frac dfrac tfrac sqrt left right overline bar hat vec dot ddot text mathrm mathbf mathit " +
    "mathcal operatorname sin cos tan cot sec csc arcsin arccos arctan sinh cosh exp log ln min max lim sum int prod " +
    "alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi pi rho sigma tau " +
    "upsilon phi varphi chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega " +
    "circ angle perpendicular perp parallel degree times div cdot pm mp approx simeq propto equiv ne neq le leq ge geq " +
    "infty to rightarrow Rightarrow implies textstyle displaystyle quad qquad ldots dots partial nabla binom " +
    "lvert rvert vert abs boxed"
  ).split(" "),
);

function compile(tex, display, renderer) {
  const key = Number(display) + tex;
  if (cache.has(key)) return cache.get(key);
  // Only mathematical commands. In particular, no macros, links, styles,
  // package loading or arbitrary HTML from notes or imported class files.
  if (tex.length > 500 || !tex.trim() || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(tex)) return;
  for (const [, name] of tex.matchAll(/\\([a-zA-Z]+)/g)) if (!commands.has(name)) return;
  let depth = 0;
  for (const c of tex) {
    if (c === "{" && ++depth > 20) return;
    if (c === "}" && --depth < 0) return;
  }
  if (depth) return;
  try {
    const svg = renderer.renderTeX(tex, display);
    const box = svg
      .match(/viewBox="([^"]+)"/)?.[1]
      .split(" ")
      .map(Number);
    if (!box || !box.every(Number.isFinite) || box[2] <= 0 || box[3] <= 0 || svg.includes("merror")) return;
    const [, , w, h] = box;
    const graphic = svg
      .replace(/width="[^"]+" height="[^"]+"/, `width="${Math.ceil(w * 0.06)}" height="${Math.ceil(h * 0.06)}"`)
      .replaceAll("currentColor", "#202723");
    const item = {
      src: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(graphic),
      width: w / 1000,
      height: h / 1000,
      drop: (box[1] + h) / 1000,
    };
    if (cache.size >= 120) cache.delete(cache.keys().next().value);
    cache.set(key, item);
    return item;
  } catch {
    return;
  }
}

export async function mathParts(source) {
  const matches = [...source.matchAll(delimiters)];
  if (!matches.length) return [{ text: source }];
  engine ??= import("./vendor/mathjax.js");
  const renderer = await engine;
  const parts = [];
  let i = 0;
  for (const match of matches.slice(0, 50)) {
    if (match.index > i) parts.push({ text: source.slice(i, match.index) });
    const tex = match
        .slice(1)
        .find((x) => x !== undefined)
        .trim(),
      display = match[1] != null || match[2] != null;
    const item = compile(tex, display, renderer);
    parts.push(item ? { ...item, tex, display, text: match[0] } : { text: match[0] });
    i = match.index + match[0].length;
  }
  if (i < source.length) parts.push({ text: source.slice(i) });
  return parts;
}

export async function typeset(el, source, plain = source) {
  const token = {};
  pending.set(el, token);
  el.textContent = plain;
  if (!source.includes("$") && !source.includes("\\")) return;
  try {
    const parts = await mathParts(source);
    if (pending.get(el) !== token || !parts.some((p) => p.src)) return;
    const fragment = document.createDocumentFragment();
    for (const p of parts) {
      if (!p.src) {
        fragment.append(p.text);
        continue;
      }
      const img = new Image();
      img.className = p.display ? "labTex displayTex" : "labTex";
      img.title = p.tex;
      img.alt = p.tex;
      img.style.width = p.width + "em";
      if (!p.display) img.style.verticalAlign = -p.drop + "em";
      img.src = p.src;
      fragment.append(img);
    }
    // Preserve the original verbal reading for screen readers and text search.
    if (plain !== source) {
      const label = document.createElement("span"),
        visual = document.createElement("span");
      label.className = "mathTranscript";
      label.textContent = plain;
      visual.className = "mathLayout";
      visual.setAttribute("aria-hidden", "true");
      visual.append(fragment);
      el.replaceChildren(label, visual);
    } else el.replaceChildren(fragment);
  } catch {
    // An unavailable renderer must never prevent a measurement or note edit.
  }
}
