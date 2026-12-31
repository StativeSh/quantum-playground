import { $, plot, fitLine, measureTable } from "../core.js";
import { gear, item } from "./equipment.js";
import { lessons, layout } from "./lessons.js";
import { art } from "./art.js";
import { simulate, check } from "./physics.js";

const icons = {
  cube: "M12 2 2 7v10l10 5 10-5V7ZM2 7l10 5 10-5M12 12v10",
  book: "M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15",
  save: "M4 3h13l4 4v14H3V3ZM8 3v6h8V3M7 21v-8h10v8",
  folder: "M2 5h8l2 3h10v12H2Z",
  notes: "M5 3h15v18H5ZM2 7h5M2 12h5M2 17h5M10 8h6M10 12h6",
  list: "M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13",
  undo: "M9 4 3 10l6 6M3 10h11q7 0 7 9",
  redo: "M15 4l6 6-6 6m6-6H10q-7 0-7 9",
  trash: "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  plus: "M12 4v16M4 12h16",
};
for (const b of document.querySelectorAll("[data-icon]")) {
  b.insertAdjacentHTML(
    "afterbegin",
    `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[b.dataset.icon]}"/></svg>`,
  );
}
const fmt = (v) => +v.toPrecision(5) + "";
const empty = () => ({ parts: [], wires: [], rows: [], notes: "" });
let index = 0,
  guided = true,
  state = layout(lessons[0]),
  selected = null,
  pending = null;
let undo = [],
  redo = [],
  zoom = 1,
  result,
  readings,
  warning,
  timer;
const lesson = () => lessons[index];
const current = () => state.parts.find((a) => a.id === selected);
const label = (a) => gear[a.type].name + " " + (a.id + 1);
function notify(s) {
  $("notice").textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => ($("notice").textContent = ""), 2600);
}
function snapshot() {
  return structuredClone({ state, index, guided });
}
function checkpoint() {
  undo.push(snapshot());
  if (undo.length > 60) undo.shift();
  redo = [];
}
function restore(data) {
  ({ state, index, guided } = data);
  selected = pending = null;
  shelf();
  render();
}
$("undo").onclick = () => {
  if (undo.length) {
    redo.push(snapshot());
    restore(undo.pop());
  }
};
$("redo").onclick = () => {
  if (redo.length) {
    undo.push(snapshot());
    restore(redo.pop());
  }
};
$("reset").onclick = () => {
  checkpoint();
  state = empty();
  selected = pending = null;
  render();
};
$("free").onclick = () => {
  guided = false;
  $("category").selectedIndex = 0;
  shelf();
  render();
};
$("guided").onclick = () => {
  guided = true;
  render();
};
function scale(v) {
  zoom = Math.min(2.5, Math.max(0.5, v));
  $("bench").style.width = 100 * zoom + "%";
  $("bench").style.height = 100 * zoom + "%";
  $("fit").textContent = Math.round(100 * zoom) + "%";
}
$("plus").onclick = () => scale(zoom + 0.25);
$("minus").onclick = () => scale(zoom - 0.25);
$("fit").onclick = () => scale(1);

const groups = [...new Set(Object.values(gear).map((g) => g.group))];
$("category").innerHTML = ["All equipment", "For this experiment", ...groups]
  .map((g) => "<option>" + g + "</option>")
  .join("");
function shelf() {
  const category = $("category").selectedIndex,
    s = $("search").value.toLowerCase();
  const keys = Object.keys(gear).filter((k) => {
    const g = gear[k];
    return (
      (!category || (category === 1 ? lesson().kit.includes(k) : g.group === groups[category - 2])) &&
      (g.name + " " + g.group + " " + g.settings.map((a) => a[0]).join(" ")).toLowerCase().includes(s)
    );
  });
  $("count").textContent = keys.length;
  $("items").innerHTML =
    keys
      .map(
        (k) =>
          `<button draggable="true" data-part="${k}" title="Add ${gear[k].name}"><svg viewBox="-62 -43 124 86" aria-hidden="true">${art(item(k, 0))}</svg>${gear[k].name}</button>`,
      )
      .join("") || "No equipment found";
}
$("category").onchange = $("search").oninput = shelf;
function add(type, pos) {
  if (!Object.hasOwn(gear, type)) return;
  if (!pos) {
    for (let y = 108; y < 570 && !pos; y += 142)
      for (let x = 98; x < 755; x += 150)
        if (!state.parts.some((a) => Math.abs(a.x - x) < 125 && Math.abs(a.y - y) < 110)) {
          pos = { x, y };
          break;
        }
  }
  checkpoint();
  selected = Math.max(-1, ...state.parts.map((a) => a.id)) + 1;
  state.parts.push(item(type, selected, pos?.x ?? 400, pos?.y ?? 300));
  pending = null;
  render();
  $("right").scrollTop = 0;
}
$("items").onclick = (e) => {
  const b = e.target.closest("button");
  if (b) add(b.dataset.part);
};
$("items").ondragstart = (e) => e.dataTransfer.setData("text/plain", e.target.closest("button").dataset.part);

const bench = $("bench");
function point(e) {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(bench.getScreenCTM().inverse());
  return { x: Math.round(Math.max(65, Math.min(735, p.x))), y: Math.round(Math.max(64, Math.min(535, p.y))) };
}
bench.ondragover = (e) => e.preventDefault();
bench.ondrop = (e) => {
  e.preventDefault();
  add(e.dataTransfer.getData("text/plain"), point(e));
};
function pins(a) {
  const ports = gear[a.type].ports;
  return ports.map((name, i) => {
    const angle = (a.rotation * Math.PI) / 180;
    const flipped = ["dc", "battery", "cell", "rheo", "wire", "volt"].includes(a.type);
    const x = ports.length === 3 ? (i - 1) * 52 : (i % 2 ? 52 : -52) * (flipped ? -1 : 1);
    const y = ports.length === 4 && i < 2 ? -26 : 27;
    return {
      id: a.id + "abcd"[i],
      side: Math.sign(x),
      name,
      x: Math.round(a.x + x * Math.cos(angle) - y * Math.sin(angle)),
      y: Math.round(a.y + y * Math.cos(angle) + x * Math.sin(angle)),
    };
  });
}
function draw() {
  const points = Object.fromEntries(state.parts.flatMap(pins).map((p) => [p.id, p]));
  let html = result.lines
    .map((l) => `<line x1="${l.x}" x2="${l.X}" y1="${l.y}" y2="${l.Y}" stroke="${l.color}" stroke-width="2"/>`)
    .join("");
  if (!state.parts.length)
    html +=
      '<text x="400" y="300" text-anchor="middle" fill="var(--muted)" font-size="20">Choose equipment to begin</text>';
  state.wires.forEach(([u, v], i) => {
    const a = points[u],
      b = points[v];
    const color = a.name === "−" && b.name === "−" ? "#546b80" : "#df5749";
    const side = a.x < b.x ? 1 : -1;
    const bend = (p, other) => p.side * 65 || (p.x < other.x ? 60 : -60);
    const d =
      Math.abs(b.y - a.y) < 60
        ? `M${a.x} ${a.y} C${a.x + side * 20} ${a.y - 44} ${b.x - side * 20} ${b.y - 44} ${b.x} ${b.y}`
        : `M${a.x} ${a.y} C${a.x + bend(a, b)} ${a.y + 55} ${b.x + bend(b, a)} ${b.y - 55} ${b.x} ${b.y}`;
    html += `<g data-wire="${i}" role="button" tabindex="0" aria-label="Remove lead ${i + 1}" style="cursor:pointer"><title>Remove lead</title><path d="${d}" fill="none" stroke="transparent" stroke-width="16"/><path d="${d}" fill="none" stroke="${color}" stroke-width="4.5"/></g>`;
  });
  const axis = state.parts.find((a) => ["convex", "concave", "cm", "vm"].includes(a.type));
  if (axis && state.parts.some((a) => ["candle", "needle"].includes(a.type))) {
    html += '<path d="M10 ' + axis.y + 'h780" stroke="var(--muted)" stroke-dasharray="6 5" opacity=".5"/>';
    for (const x of [axis.x - axis.p[0] * 6, axis.x + axis.p[0] * 6])
      html +=
        '<circle cx="' +
        x +
        '" cy="' +
        axis.y +
        '" r="4" fill="var(--accent)"/><text x="' +
        x +
        '" y="' +
        (axis.y - 10) +
        '" text-anchor="middle" fill="var(--accent)">F</text>';
  }
  for (const a of state.parts) {
    const g = gear[a.type],
      data = result.out[a.id] || {},
      value =
        a.type === "led" || a.type === "bulb"
          ? data["I (A)"] > 1e-6
            ? 1
            : 0
          : (data["Angle (°)"] ?? Object.values(data)[0] ?? 0);
    const focused = selected === a.id;
    html += `<g data-id="${a.id}" role="button" tabindex="0" aria-label="${label(a)}" transform="translate(${a.x} ${a.y})" style="touch-action:none;cursor:grab">
      <rect x="-65" y="-49" width="130" height="119" rx="12" fill="${focused ? "var(--tint)" : "transparent"}" stroke="${focused ? "var(--accent)" : "none"}" stroke-dasharray="5 3"/>
      <g transform="rotate(${a.rotation})" style="filter:drop-shadow(0px 4px 2px #192f451a)">${art(a, value)}</g>
      <text y="61" text-anchor="middle" font-weight="600" fill="var(--fg)" font-size="14">${g.name}</text></g>`;
  }
  for (const a of state.parts.filter((a) => a.type === "screen")) {
    const data = result.out[a.id];
    const height = data?.["Image height (cm)"];
    if (height != null) {
      const blur = Math.min(8, Math.abs(data["Focus error (cm)"]) * 0.8);
      const scale = Math.max(-1, Math.min(1, height / 6));
      html +=
        '<g pointer-events="none" style="filter:blur(' +
        blur +
        'px)" transform="translate(' +
        a.x +
        " " +
        (a.y - 6) +
        ") scale(1 " +
        scale +
        ')"><rect x="-5" y="-10" width="10" height="29" fill="#e57c2d"/><path d="M0 -9Q-10 -14 0 -23Q10 -14 0 -9" fill="#ffc300"/></g>';
    }
    const slit = state.parts.find((b) => b.type === "slit");
    const width = result.out[slit?.id]?.["Central width (mm)"];
    if (width) {
      for (let j = -30; j <= 30; j++) {
        const phase = (Math.PI * j) / (width * 1.5);
        const glow = j === 0 ? 1 : Math.min(1, 4 * (Math.sin(phase) / phase) ** 2);
        html +=
          '<rect pointer-events="none" x="' +
          (a.x + j) +
          '" y="' +
          (a.y - 28) +
          '" width="1.2" height="41" fill="rgb(' +
          Math.round(40 + 210 * glow) +
          ',25,32)"/>';
      }
    }
  }
  for (const a of state.parts)
    for (const p of pins(a)) {
      html += `<g role="button" tabindex="0" data-pin="${p.id}" aria-label="${label(a)} terminal ${p.name}" transform="translate(${p.x} ${p.y})" style="cursor:crosshair">
      <circle r="16" fill="transparent"/><circle r="10" fill="${pending === p.id ? "#00ac94" : p.name.includes("−") ? "#223247" : "#db493d"}" stroke="white" stroke-width="2"/>
      <text text-anchor="middle" y="4" font-size="12" fill="white" font-weight="bold">${p.name}</text></g>`;
    }
  bench.innerHTML = html;
}
function connect(pin) {
  if (pending && pending !== pin && !state.wires.some((w) => w.includes(pin) && w.includes(pending))) {
    checkpoint();
    state.wires.push([pending, pin]);
    pending = null;
  } else pending = pending ? null : pin;
  render();
}
function remove() {
  if (!current()) return;
  checkpoint();
  state.parts = state.parts.filter((a) => a.id !== selected);
  state.wires = state.wires.filter((w) => !w.some((pin) => parseInt(pin) === selected));
  selected = pending = null;
  render();
}
let drag;
bench.onpointerdown = (e) => {
  const target = e.target.closest("[data-id]");
  if (!target) {
    if (e.target === bench) {
      selected = pending = null;
      render();
    }
    return;
  }
  e.preventDefault();
  selected = +target.dataset.id;
  pending = null;
  const a = current(),
    p = point(e);
  drag = { dx: a.x - p.x, dy: a.y - p.y, moved: false };
  bench.setPointerCapture(e.pointerId);
  render();
  $("right").scrollTop = 0;
};
bench.onpointermove = (e) => {
  if (!drag) return;
  if (!drag.moved) {
    checkpoint();
    drag.moved = true;
  }
  const a = current(),
    p = point(e);
  a.x = Math.max(65, Math.min(735, p.x + drag.dx));
  a.y = Math.max(64, Math.min(535, p.y + drag.dy));
  update();
};
bench.onpointerup = bench.onpointercancel = () => {
  if (drag) {
    drag = null;
    render();
  }
};
function activate(el) {
  const d = el.closest("[data-pin],[data-wire],[data-id]")?.dataset;
  if (d?.pin) return connect(d.pin);
  if (d?.wire != null) {
    checkpoint();
    state.wires.splice(+d.wire, 1);
  }
  if (d?.id != null) {
    selected = +d.id;
    $("right").scrollTop = 0;
  } else if (!d) selected = pending = null;
  render();
}
bench.onclick = (e) => {
  if (e.target !== bench || !e.detail) activate(e.target);
};
bench.onkeydown = (e) => {
  const el = e.target.closest("[data-pin],[data-wire],[data-id]");
  if (!el) return;
  if (["Enter", " "].includes(e.key)) {
    e.preventDefault();
    const pin = el.dataset.pin;
    activate(el);
    if (pin) bench.querySelector('[data-pin="' + pin + '"]')?.focus();
    else if (el.dataset.id) $("dismiss").focus();
    return;
  }
  if (!el.dataset.id) return;
  selected = +el.dataset.id;
  if (e.key === "Delete") return remove();
  if (!e.key.startsWith("Arrow")) return;
  e.preventDefault();
  checkpoint();
  const a = current(),
    step = e.shiftKey ? 10 : 1;
  a.x = Math.min(735, Math.max(65, a.x + step * ((e.key === "ArrowRight") - (e.key === "ArrowLeft"))));
  a.y = Math.min(535, Math.max(64, a.y + step * ((e.key === "ArrowDown") - (e.key === "ArrowUp"))));
  render();
  bench.querySelector('[data-id="' + selected + '"]').focus();
};
function inspect() {
  const a = current(),
    panel = $("inspector");
  panel.innerHTML = "";
  if (!a) return;
  const g = gear[a.type];
  panel.innerHTML = `<div class="row"><h2>${label(a)}</h2><button id="dismiss" aria-label="Deselect">✕</button></div>
  <p>${g.description}<br>${g.ports.length ? "Select two terminals to wire." : "Drag or use arrow keys to position."}</p>
  <div id="outputs"></div>`;
  if (g.ports.length) {
    const leads = state.wires.filter((pair) => pair.some((pin) => parseInt(pin) === a.id));
    for (const pair of leads) {
      const link = document.createElement("button");
      link.className = "wide";
      link.textContent =
        "Disconnect " +
        pair
          .map((pin) => {
            const b = state.parts.find((x) => x.id === parseInt(pin));
            return label(b) + " " + gear[b.type].ports["abcd".indexOf(pin.at(-1))];
          })
          .join(" ↔ ");
      link.onclick = () => {
        checkpoint();
        state.wires.splice(state.wires.indexOf(pair), 1);
        render();
      };
      panel.append(link);
    }
  }
  const settings = [...g.settings, ["X position", a.x, 65, 735, 1], ["Y position", a.y, 64, 535, 1]];
  settings.forEach(([name, , min, max, step, names], i) => {
    const obj = i < a.p.length ? a.p : a,
      k = i < a.p.length ? i : i === a.p.length ? "x" : "y";
    const field = document.createElement("label");
    field.append(name);
    const input = document.createElement(names ? "select" : "input");
    if (names) names.forEach((v, j) => input.add(new Option(v, j)));
    else Object.assign(input, { type: "number", min, max, step });
    input.value = obj[k];
    field.append(input);
    panel.append(field);
    let range;
    if (!names) {
      range = document.createElement("input");
      Object.assign(range, { type: "range", min, max, step, value: obj[k] });
      range.setAttribute("aria-label", name + " slider");
      range.onpointerdown = checkpoint;
      range.oninput = () => {
        input.value = range.value;
        obj[k] = +range.value;
        update();
      };
      range.onchange = () => {
        render();
        $("inspector")
          .querySelectorAll("input[type=range]")
          [settings.slice(0, i).filter((s) => !s[5]).length]?.focus({ preventScroll: true });
      };
      panel.append(range);
    }
    input.onchange = () => {
      checkpoint();
      obj[k] = Math.min(max, Math.max(min, +input.value));
      render();
    };
  });
  panel.insertAdjacentHTML(
    "beforeend",
    '<div class="row"><button id="rotate">↻ Rotate</button><button id="remove">Remove</button></div>',
  );
  $("rotate").onclick = () => {
    checkpoint();
    a.rotation = (a.rotation + 90) % 360;
    render();
  };
  $("remove").onclick = remove;
  $("dismiss").onclick = () => {
    selected = null;
    render();
  };
}
function instructions() {
  const l = lesson(),
    panel = $("guide");
  const refOpen = panel.querySelector("details")?.open;
  if (!guided) {
    panel.innerHTML =
      '<h2>Free lab</h2><p>Add equipment from the shelf. Drag to arrange it, select two terminals to connect them, or select a wire to remove it. Select an instrument to adjust its settings.</p><button class="wide" id="blank">Start with a blank bench</button><p>Optical scale · 6 units = 1 cm. Keep sources on the left. Align optics horizontally.</p>';
    $("blank").onclick = $("reset").onclick;
    return;
  }
  const step = warning?.startsWith("Add ") ? 0 : warning ? 1 : state.rows.length ? 3 : 2;
  const lines = [
    ["Gather equipment", l.kit.map((t) => gear[t].name).join(", ") + "."],
    ["Set up the experiment", warning || "Setup checked. Select any part to change its settings."],
    ["Take readings", l.method],
    ["Analyse results", state.rows.length + " saved observations. Open Notebook to graph and calculate."],
  ];
  const example = layout(l);
  const needed = warning?.startsWith("Add ") ? l.kit.find((t) => "Add " + gear[t].name === warning) : null;
  const available = [...state.parts];
  const matched = example.parts.map((a) => {
    const i = available.findIndex((b) => a.type === b.type);
    return i < 0 ? a : available.splice(i, 1)[0];
  });
  const terminal = (p) => {
    const a = matched[parseInt(p)];
    return label(a) + " " + gear[a.type].ports["abcd".indexOf(p.at(-1))];
  };
  panel.innerHTML = `<div class="row"><h2>Experiment guide</h2><span class="tag">${step + 1} / 4</span></div>
  ${lines.map(([title, body], i) => `<div class="step ${step === i ? "now" : step > i ? "done" : ""}"><span>${step > i ? "✓" : i + 1}</span><div><b>${title}</b><p>${body}</p></div></div>`).join("")}
  <button class="wide" id="example">Show setup</button>
  <div class="formula">${l.theory}</div>
  <details><summary>Assembly reference</summary>Place parts in the listed order. ${example.wires.length ? example.wires.map((w) => "<p>" + w.map(terminal).join(" → ") + "</p>").join("") : "Align optical centres horizontally. Position the source left of the optics. Six position units = 1 cm."}</details>
  <details><summary>Precautions & viva</summary>Check zero and scale before reading. Disconnect power before rewiring. Avoid parallax. <p>${l.viva}</p></details>
  <a class="hint" href="https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Physics_SecP2_2026-27.pdf" target="_blank" rel="noopener">CBSE Physics · 2026–27 ↗</a>`;
  if (refOpen) panel.querySelector("details").open = true;
  if (needed) {
    const next = document.createElement("button");
    next.textContent = warning;
    next.className = "wide primary";
    next.onclick = () => {
      selected = null;
      add(needed);
      selected = null;
      render();
    };
    panel.querySelector(".step.now>div").append(next);
  }
  if (guided && state.parts.length) {
    const blank = document.createElement("button");
    blank.className = "wide";
    blank.textContent = "Build from scratch";
    blank.onclick = $("reset").onclick;
    $("example").after(blank);
  }
  $("example").onclick = () => {
    checkpoint();
    Object.assign(state, { parts: example.parts, wires: example.wires });
    selected = pending = null;
    render();
  };
}
function update() {
  result = simulate(state);
  warning = guided ? check(state, lesson(), result) : result.warnings[0];
  draw();
  const data = (a) => result.out[a.id] || {};
  if (current() && $("outputs"))
    $("outputs").innerHTML = Object.entries(data(current()))
      .map(([k, v]) => `<div class="row hint">${k}<b>${fmt(v)}</b></div>`)
      .join("");
  readings = {};
  const find = (t) => state.parts.find((a) => a.type === t);
  const A = find("amp"),
    V = find("volt"),
    W = find("wire"),
    G = find("gal"),
    B = find("bridge"),
    box = find("box");
  if (A && V) {
    const i = data(A)["I (A)"],
      v = data(V)["V (V)"];
    Object.assign(readings, { "Current (A)": i, "Voltage (V)": v });
    if (i && Math.abs(i) > 1e-8) {
      readings["Resistance (Ω)"] = v / i;
      if (W) readings["ρ (µΩ m)"] = ((v / i) * Math.PI * (W.p[1] / 2) ** 2 * 100) / W.p[0];
    }
  }
  if (B && G && box)
    Object.assign(readings, {
      "Balance (cm)": B.p[0],
      "G (div)": data(G)["Deflection (div)"],
      "X at null (Ω)": (box.p[0] * B.p[0]) / (100 - B.p[0]),
    });
  if (guided && lesson().kind === "iv" && find("diode")) {
    const diode = data(find("diode"));
    readings = { "Diode voltage (V)": diode["V (V)"], "Diode current (mA)": 1000 * diode["I (A)"], ...readings };
  }
  if (G && guided && find("dc")) {
    const [r, k] = G.p,
      I = 30 * k * 1e-6,
      S = find("shunt")?.p[0];
    if (lesson().kind === "half" && box && S) {
      const angle = data(G)["Deflection (div)"];
      const open = find("key")?.p[0];
      readings["Deflection (div)"] = angle;
      if (open) readings["Initial θ"] = angle;
      else {
        const before = state.rows.findLast((row) => row["Initial θ"]);
        if (before && Math.abs(2 * angle - before["Initial θ"]) < 0.1) {
          const resistance = (box.p[0] * S) / (box.p[0] - S);
          readings["G at half (Ω)"] = resistance;
          readings["k (µA/div)"] = (1e6 * find("dc").p[0]) / ((box.p[0] + resistance) * before["Initial θ"]);
        }
      }
    }
    if (lesson().kind === "convertA" && S) readings["Range (A)"] = I * (1 + r / S);
    if (lesson().kind === "convertV" && box) readings["Range (V)"] = I * (r + box.p[0]);
  }
  if (guided && lesson().kit.includes("cell") && A && find("cell")) {
    readings = {
      "Load current (A)": data(A)["I (A)"],
      "Terminal voltage (V)": data(find("cell"))["V (V)"],
      ...readings,
    };
  }
  if (guided && find("slab") && find("scope")) {
    const slab = find("slab"),
      depth = find("scope").p[0];
    readings = {
      "Thickness (cm)": slab.p[2],
      "Focus (cm)": depth,
      "Measured index": slab.p[2] / depth,
      ...readings,
    };
  }
  if (guided && find("concave") && find("convex") && find("screen")) {
    const lens = data(find("concave"));
    readings = {
      "u₂ (cm)": lens["u₂ (cm)"],
      "v₂ (cm)": lens["v₂ (cm)"],
      "f₂ (cm)": 1 / (1 / lens["u₂ (cm)"] + 1 / lens["v₂ (cm)"]),
      ...readings,
    };
  }
  if (guided && find("vm") && find("convex")) {
    const mirror = data(find("vm"));
    readings = {
      "Distance (cm)": mirror["Mirror to image (cm)"],
      "Return error (cm)": mirror["Return error (cm)"],
      "f at return (cm)": mirror["Mirror to image (cm)"] / 2,
      ...readings,
    };
  }
  if (guided && find("pot") && V)
    readings = { "Length (cm)": find("pot").p[0], "Drop (V)": data(V)["V (V)"], ...readings };
  if (guided && find("transformer") && V && find("ac")) {
    const [np, ns] = find("transformer").p;
    readings = {
      "Ns / Np": ns / np,
      "Vs / Vp": data(V)["V (V)"] / data(find("ac"))["V (V)"],
      "Vs (V)": data(V)["V (V)"],
      ...readings,
    };
  }
  const priority =
    "hollow liquid prism slab slit sono balls compass tg convex cm concave vm multi gal ldr coil pot volt amp wire".split(
      " ",
    );
  const sorted = [...state.parts].sort(
    (a, b) => (priority.indexOf(a.type) + 1 || 99) - (priority.indexOf(b.type) + 1 || 99),
  );
  for (const a of sorted) {
    const prefix =
      gear[a.type].name + (state.parts.filter((b) => b.type === a.type).length > 1 ? " " + (a.id + 1) : "");
    for (const [k, v] of Object.entries(data(a))) readings[prefix + " · " + k] = v;
    if (gear[a.type].group === "Optics") readings[prefix + " · X (cm)"] = a.x / 6;
    gear[a.type].settings.forEach(([key], i) => (readings[prefix + " · set " + key] = a.p[i]));
  }
  for (const k in readings) if (!Number.isFinite(readings[k])) delete readings[k];
  $("values").innerHTML =
    Object.entries(readings)
      .slice(0, 3)
      .map(([k, v]) => `<div>${k.split(" · ").at(-1)}<b>${fmt(v)}</b></div>`)
      .join("") || "Select an instrument to measure";
  if (warning && warning.startsWith("Add "))
    $("category").title = "Choose For this experiment to filter equipment";
  $("tip").textContent = pending
    ? "Choose another terminal to connect"
    : warning || "Drag to move · Select terminals to wire · Click a part to edit";
  if (current() && !warning && !pending && innerWidth <= 860)
    $("tip").textContent = label(current()) + " · Edit settings below Equipment";
  $("tip").className = warning && !pending ? "warn" : "";
  $("record").disabled = !Object.keys(readings).length || !!warning;
  $("undo").disabled = !undo.length;
  $("redo").disabled = !redo.length;
}
function render() {
  $("section").textContent = guided ? lesson().section : "Open workbench";
  $("title").textContent = guided ? lesson().title : "Free lab";
  $("free").classList.toggle("active", !guided);
  $("guided").classList.toggle("active", guided);
  $("free").setAttribute("aria-pressed", !guided);
  $("guided").setAttribute("aria-pressed", guided);
  inspect();
  update();
  instructions();
}
$("record").onclick = () => {
  checkpoint();
  state.rows.push({ ...readings });
  instructions();
  update();
  notify("Reading " + state.rows.length + " added to Notebook");
};
const modal = $("modal"),
  content = $("content");
function show(title) {
  $("heading").textContent = title;
  content.replaceChildren();
  modal.showModal();
  modal.scrollTop = 0;
}
$("close").onclick = () => modal.close();
modal.onclose = () => {
  if (!modal.open) content.replaceChildren();
};
$("choose").onclick = () => {
  show("Class XII · Experiments");
  let section;
  lessons.forEach((l, i) => {
    if (section !== l.section) {
      section = l.section;
      content.insertAdjacentHTML("beforeend", "<h3>" + section + "</h3>");
    }
    const b = document.createElement("button");
    b.className = "entry";
    b.textContent = l.title;
    b.append(" →");
    b.onclick = () => {
      checkpoint();
      index = i;
      guided = true;
      state = empty();
      if (l.kind === "repair") {
        state = layout(l);
        state.parts[1].p[0] = 1;
        state.wires = state.wires.map((w) => w.map((p) => (p === "2a" ? "2b" : p === "2b" ? "2a" : p)));
      }
      selected = pending = null;
      modal.close();
      $("category").selectedIndex = 1;
      $("search").value = "";
      shelf();
      render();
      $("right").scrollTop = 0;
    };
    content.append(b);
  });
};
const key = "qplay.lab.v1";
function library() {
  return JSON.parse(localStorage.getItem(key) || "[]");
}
$("save").onclick = () => {
  try {
    const entries = library();
    entries.unshift({ ...snapshot(), date: new Date().toLocaleString() });
    localStorage.setItem(key, JSON.stringify(entries));
    notify("Saved on this device");
  } catch {
    notify("Storage unavailable or full. Export your notebook.");
  }
};
$("saved").onclick = () => {
  show("Saved labs");
  try {
    const entries = library();
    if (!entries.length) content.textContent = "No labs saved on this device yet.";
    entries.forEach((s, i) => {
      const row = document.createElement("div"),
        open = document.createElement("button"),
        del = document.createElement("button");
      open.textContent = (s.guided ? lessons[s.index].title : "Free lab") + " · " + s.date;
      open.onclick = () => {
        checkpoint();
        restore(s);
        shelf();
        modal.close();
      };
      del.textContent = "Delete";
      del.onclick = () => {
        if (!confirm("Delete this saved lab?")) return;
        entries.splice(i, 1);
        localStorage.setItem(key, JSON.stringify(entries));
        $("saved").click();
      };
      row.append(open, del);
      content.append(row);
    });
  } catch {
    content.textContent = "Cannot access saved labs.";
  }
};
$("book").onclick = () => {
  show("Practical notebook");
  const rows = state.rows,
    keys = [...new Set(rows.flatMap(Object.keys))];
  content.innerHTML = `<h2>${$("title").textContent}</h2><p>${guided ? lesson().theory : ""}</p><p class="hint">${state.parts.map((a) => gear[a.type].name).join(", ")}</p>
  <h3>Observations · ${rows.length}</h3><div class="scroll" id="table"></div>
  <div id="chart"><div class="row"><label>X axis<select id="x"></select></label><label>Y axis<select id="y"></select></label></div>
  <canvas aria-label="Observation graph"></canvas><p id="fitText"></p></div>
  <label>Diagram, calculations and conclusion<textarea id="notes"></textarea></label>
  <button id="csv">Export CSV</button><button id="print">Print report</button><button id="clear">Clear readings</button>`;
  if (state.parts.length) {
    const diagram = bench.cloneNode(true);
    diagram.removeAttribute("id");
    diagram.removeAttribute("style");
    diagram.classList.add("diagram");
    diagram.querySelectorAll("[tabindex]").forEach((g) => {
      for (const attr of ["tabindex", "role", "data-id", "data-wire", "data-pin"]) g.removeAttribute(attr);
    });
    content.querySelector("h3").before(diagram);
  }
  $("notes").value = state.notes;
  $("notes").oninput = (e) => (state.notes = e.target.value);
  $("print").onclick = () => {
    const notes = $("notes");
    notes.style.height = notes.scrollHeight + 10 + "px";
    window.print();
  };
  $("clear").onclick = () => {
    checkpoint();
    state.rows = [];
    modal.close();
    render();
  };
  $("csv").disabled = !rows.length;
  $("chart").hidden = keys.length < 2;
  if (!rows.length) {
    $("table").textContent = "Record a reading on the bench to begin.";
    return;
  }
  const table = measureTable({ columns: keys });
  rows.forEach((r) => table.addRow(keys.map((k) => (r[k] == null ? "" : fmt(r[k])))));
  $("table").append(table.element);
  $("csv").onclick = () => {
    const csv = [keys, ...rows.map((r) => keys.map((k) => r[k] ?? ""))]
      .map((row) => row.map((c) => '"' + c + '"').join(","))
      .join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" }));
    a.download = "observations.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  if (keys.length < 2) return;
  for (const id of ["x", "y"]) keys.forEach((k) => $(id).add(new Option(k, k)));
  $("y").selectedIndex = 1;
  function graph() {
    const x = $("x").value,
      y = $("y").value;
    const points = rows
      .filter((r) => x in r && y in r)
      .map((r) => [r[x], r[y]])
      .sort((a, b) => a[0] - b[0]);
    const series = points.map((p) => ({ points: [p] }));
    $("fitText").textContent = "Record three distinct settings to fit a line.";
    if (points.length >= 3 && new Set(points.map((p) => p[0])).size >= 3) {
      const { gradient, intercept } = fitLine(
        points.map((p) => p[0]),
        points.map((p) => p[1]),
      );
      series.push({ points: [points[0][0], points.at(-1)[0]].map((t) => [t, t * gradient + intercept]) });
      $("fitText").textContent = "Linear fit · slope " + fmt(gradient) + " · intercept " + fmt(intercept);
    }
    if (guided && lesson().kind === "rho" && x === "Current (A)" && y === "Voltage (V)" && points.length >= 3) {
      const sample = rows[0];
      const d = "Resistance wire · set Diameter (mm)",
        l = "Resistance wire · set Length (cm)";
      if (
        sample[d] &&
        sample[l] &&
        rows.every((r) => r[d] === sample[d] && r[l] === sample[l]) &&
        new Set(points.map((p) => p[0])).size >= 3
      ) {
        const { gradient } = fitLine(
          points.map((p) => p[0]),
          points.map((p) => p[1]),
        );
        $("fitText").textContent +=
          " · ρ = " + fmt((gradient * Math.PI * (sample[d] / 2) ** 2 * 100) / sample[l]) + " µΩ m";
      }
    }
    plot(content.querySelector("canvas"), { xLabel: x, yLabel: y, series });
  }
  $("x").onchange = $("y").onchange = graph;
  graph();
};
shelf();
render();
