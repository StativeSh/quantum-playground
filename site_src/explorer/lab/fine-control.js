import { $, fmt } from "./ui.js";
import { nameOf } from "./equipment.js";
import { cm } from "./optics.js";
import { setValue } from "./controls.js";
import { paintScreen } from "./screen.js";

// Fine adjustments below the work surface operate the same parts as direct drags.
export function fineControls(api) {
  const strip = $("fineStrip");
  strip.innerHTML = `<div><strong id="fineTitle"></strong><select id="carriage" aria-label="Optical carriage"></select><output id="fineValue"></output></div>
 <button id="fineLess" aria-label="Decrease setting">−</button>
 <div class="fineTrack"><input id="fineRange" type="range"><div id="fineTicks"></div></div>
 <button id="fineMore" aria-label="Increase setting">+</button>
 <div id="nullGauge"><span></span><i></i><b></b><output></output></div>
 <button id="fineKey"></button>`;
  const slider = $("fineRange"),
    select = $("carriage"),
    gauge = $("nullGauge"),
    key = $("fineKey");
  const preview = $("projectedImage");
  let config,
    dragging = false;
  const apply = (value) => {
    if (!config) return;
    const { part, rail } = config;
    if (rail) part.x = Math.min(735, Math.max(65, Math.round(value * cm * 10) / 10));
    else setValue(part, value);
  };
  slider.oninput = () => {
    if (!dragging) api.checkpoint();
    dragging = true;
    apply(+slider.value);
    api.change();
  };
  slider.onchange = () => {
    dragging = false;
    api.render();
  };
  for (const sign of [-1, 1])
    $(sign < 0 ? "fineLess" : "fineMore").onclick = () => {
      api.checkpoint();
      apply(config.value + sign * config.step);
      api.render();
    };
  select.onchange = () => api.update();
  key.onclick = () => api.operate(config.key, "toggle");
  return (state, l, o, readings, enabled) => {
    const find = (t) => state.parts.find((a) => a.type === t);
    const bridge = l?.kind === "bridge" && find("bridge");
    const half = l?.kind === "half" && find("key") && find("shunt");
    const rail = o?.kind === "train" && find("bench");
    strip.hidden = !enabled || !(bridge || half || rail);
    preview.hidden = strip.hidden || !rail || !o.screen || o.returning;
    if (!preview.hidden) {
      const ctx = preview.getContext("2d");
      ctx.setTransform(2, 0, 0, 2, 88, 92);
      paintScreen(ctx, o, 88, 92);
    }
    if (strip.hidden) {
      config = null;
      dragging = false;
      return;
    }
    let part = bridge || half;
    if (rail) {
      const parts = [o.source, o.primary, o.inserted && o.secondary, !o.returning && o.screen].filter(Boolean);
      const stamp = parts.map((p) => p.id + p.type).join("/");
      if (stamp !== select.dataset.parts) {
        select.dataset.parts = stamp;
        select.replaceChildren(...parts.map((p) => new Option(nameOf(p.type), p.id)));
        select.value = parts.at(-1).id;
      }
      part = parts.find((p) => p.id === +select.value) || parts[0];
    }
    const value = rail ? part.x / cm : part.p[0],
      step = rail ? 0.1 : half ? 0.001 : 0.1;
    if (config?.part !== part) dragging = false;
    config = { part, rail, value, step, key: half && find("key") };
    $("fineTitle").hidden = !!rail;
    select.hidden = !rail;
    $("fineTitle").textContent = half ? "Shunt S" : "Jockey";
    key.hidden = !half;
    if (half) key.textContent = config.key.p[0] ? "Close key" : "Open key";
    $("fineValue").textContent = (half ? value.toFixed(3) : value.toFixed(1)) + (half ? " Ω" : " cm");
    slider.min = rail ? 65 / cm : half ? 0.001 : 0.1;
    if (!dragging) slider.max = rail ? 735 / cm : half ? Math.max(100, Math.ceil(value / 100) * 100) : 99.9;
    slider.step = rail ? "any" : step;
    slider.value = value;
    slider.setAttribute(
      "aria-label",
      rail ? nameOf(part.type) + " position (cm)" : half ? "Shunt (Ω)" : "Jockey contact (cm)",
    );
    gauge.hidden = !!rail;
    if (!rail) {
      const theta = readings[half ? "Deflection (div)" : "G (div)"];
      const target = half ? readings["Half target (div)"] : 0;
      const position = (t) => Math.min(100, Math.max(0, 50 + (t * 50) / 30)) + "%";
      gauge.querySelector("i").style.left = position(theta || 0);
      const marker = gauge.querySelector("b");
      marker.hidden = target == null;
      marker.style.left = position(target || 0);
      gauge.querySelector("output").textContent = half
        ? "θ/2  " + (target == null ? "—" : fmt(target))
        : "G  " + fmt(Math.abs(theta) < 1e-6 ? 0 : theta) + " div";
    }
  };
}
