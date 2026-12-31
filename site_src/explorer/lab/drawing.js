export const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
export const dark = "#223644",
  silver = "url(#steel)",
  brass = "url(#brass)",
  ink = "#2c3c47";
export const box = (x, y, w, h, fill, rx = 3) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${rx}"/>`;
export const disc = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
export const path = (d, c = ink, w = 2, fill = "none") =>
  `<path d="${d}" fill="${fill}" stroke="${c}" stroke-linecap="round" stroke-linejoin="round" stroke-width="${w}"/>`;
export const text = (x, y, str, size = 8, c = ink) =>
  `<text x="${x}" y="${y}" fill="${c}" font-size="${size}" font-family="system-ui,sans-serif" font-weight="700" text-anchor="middle">${str}</text>`;
export const screw = (x, y) => disc(x, y, 2.2, silver) + path(`M${x - 1} ${y + 1}l2 -2`, dark, 0.7);
export const action = (control, body) =>
  `<g data-control="${control}" style="cursor:${control === "slide" ? "ew-resize" : control === "knob" ? "ns-resize" : "pointer"}">${body}</g>`;
export const wood =
  box(-53, 11, 106, 18, "#754629") + box(-53, 7, 106, 16, "url(#walnut)") + screw(-45, 12) + screw(45, 12);
export const stand = box(-33, 29, 66, 7, dark) + box(-31, 27, 62, 5, silver) + box(-3, -30, 6, 59, silver);
export const rail = box(-52, 20, 104, 9, dark) + box(-50, 18, 100, 5, silver);
export const glass = box(-24, -28, 48, 60, "url(#glass)", 6);
export const ruler = (x, y, n = 21, spacing = 4) =>
  range(n, (i) => box(x + i * spacing, y, 0.8, i % 5 ? 4 : 8, ink, 0));
export const gradients = {
  steel: ["#647781", "#f4f6f4", "#a0acb2", "#e8ebef", "#617685"],
  brass: ["#875526", "#f8d38a", "#d69b4b", "#ffe19a", "#774819"],
  glass: ["#72a1ae88", "#fbffffbb", "#bddfe566", "#e2fcff99", "#6394a488"],
  casing: ["#50606d", "#3e4d58", "#253644", "#182633"],
  walnut: ["#e5b37a", "#c38c52", "#d6a064", "#a76834"],
  bakelite: ["#50616b", "#172938", "#192a37", "#0f1920"],
  lacquer: ["#6b291d", "#ff8460", "#ce452b", "#8e261d"],
  enamel: ["#192637", "#526a7e", "#304253", "#112331"],
  optic: ["#3b8a9bce", "#aeedfad6", "#ffffffbe", "#88d7ebac", "#438999de"],
  ivory: ["#cca060", "#fff6cb", "#ffedbd", "#e3b56b"],
  ceramic: ["#a47543", "#f3d9a6", "#e4ba78", "#9d692d"],
  blade: ["#748490", "#f2fcff", "#bbcacf", "#687781"],
  copper: ["#7b3a18", "#f6b663", "#bc5929", "#794028"],
};
export const defs = `<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs>${Object.entries(
  gradients,
)
  .map(
    ([id, colors]) =>
      `<linearGradient id="${id}" ${["casing", "walnut", "copper", "ceramic", "enamel", "blade", "lacquer"].includes(id) ? 'x2="0" y2="1"' : ""}>${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient>`,
  )
  .join(
    "",
  )}<radialGradient id="lampLight"><stop stop-color="#fff8a4"/><stop offset=".5" stop-color="#ffb725" stop-opacity=".65"/><stop offset="1" stop-color="#ffb725" stop-opacity="0"/></radialGradient><radialGradient id="diodeGlow"><stop stop-color="#fffaba"/><stop offset=".32" stop-color="#ff672e" stop-opacity=".98"/><stop offset="1" stop-color="#f9241c" stop-opacity="0"/></radialGradient><radialGradient id="bulbGlass" cx=".28" cy=".22" r=".8"><stop stop-color="#ffffffec"/><stop offset=".38" stop-color="#e4fbff4c"/><stop offset=".88" stop-color="#9ac7dd5c"/><stop offset="1" stop-color="#f6ffffdc"/></radialGradient></defs></svg>`;
