import { theory } from "./equations.js";
import { typeset } from "./math.js";
import { $, fmt, show, content, modal, action, write } from "./ui.js";
import { nameOf, gear } from "./equipment.js";
import { cm, railParts } from "./optics.js";
import { diagram } from "./ray-diagram.js";

const degrees = (a) => fmt((a * 180) / Math.PI) + "°";
const bounded = (x) => Math.min(735, Math.max(65, x));
const length = (x) => fmt(x) + " cm";
const removable = (o) => !!o && o.primary.type === "convex" && ["vm", "concave"].includes(o.secondary?.type);
const canMark = (o) =>
  o.screen &&
  !o.virtual &&
  !o.infinite &&
  Math.abs(o.focusError) <= 0.5 &&
  Math.abs(o.screen.y - o.axis) <= 8 &&
  o.screen.rotation % 180 === 0;
const position = (o, part) =>
  (part && part === o?.secondary && part.parked) || (part?.type === "screen" && o?.returning);
export function onAxis(part, parts, prefs) {
  if (!part || prefs.snap === false) return;
  const optics = railParts.includes(part.type) ? railParts : ["prism", "slab", "hollow", "ray"];
  if (!optics.includes(part.type)) return;
  const nearest = parts
    .filter((a) => a !== part && optics.includes(a.type))
    .sort((a, b) => Math.abs(a.y - part.y) - Math.abs(b.y - part.y))[0];
  if (nearest && Math.abs(nearest.y - part.y) <= 10) part.y = nearest.y;
}
function status(o) {
  if (!o) return "";
  if (o.tir) return "Total internal reflection";
  if (o.kind === "prism")
    return (
      "δ = " +
      degrees(o.deviation) +
      "  ·  " +
      (Math.abs(o.e - o.i) < 0.01 ? "Symmetric path" : "i − e = " + degrees(o.i - o.e))
    );
  if (o.kind === "slab") return "Parallel rays" + " · r = " + degrees(o.r);
  if (o.kind === "diffraction") return "Bright band" + " · " + fmt(o.width) + " mm";
  if (o.infinite) return "Image at infinity";
  if (o.returning || o.kind === "liquid") {
    if (!Number.isFinite(o.returnError)) return "Check the object position";
    return Math.abs(o.returnError) < 0.17 ? "Coincidence" : "Return error" + " · " + length(o.returnError);
  }
  if (o.kind === "microscope") return "Focus error" + " · " + length(o.focusError);
  if (o.virtual) return "Virtual image · no projection";
  if (!Number.isFinite(o.imageX)) return "Align the apparatus";
  if (o.imageX < 65 || o.imageX > 735) return "Image beyond the rail";
  if (!o.screen) return "Real image" + " · v = " + length(o.imageDistance);
  if (Math.abs(o.focusError) <= 0.17)
    return "In focus" + (o.h ? (o.imageH < 0 ? " · inverted" : " · upright") : "");
  return "Screen" + " " + (o.focusError < 0 ? "→" : "←") + " " + length(Math.abs(o.focusError));
}
function measurements(o) {
  if (o.p)
    return [
      ["i", degrees(o.i)],
      ["r₁", degrees(o.r)],
      ...(o.kind === "prism" ? [["r₂", degrees(o.r2)]] : []),
      ["e", o.tir ? "—" : degrees(o.e)],
      ["δ", o.tir ? "—" : degrees(o.deviation)],
    ];
  if (o.kind === "diffraction")
    return [
      ["λ", o.source.p[0] + " nm"],
      ["a", o.primary.p[0] + " mm"],
      ["D", length(o.distance)],
      ["2λD/a", fmt(o.width) + " mm"],
    ];
  if (o.kind === "microscope")
    return [
      ["Thickness", length(o.primary.p[2])],
      ["Focus", length(o.scope.p[0])],
    ];
  if (o.kind === "liquid")
    return [
      ["n", fmt(o.fluid.p[0])],
      ["u", length(o.u)],
      ["Return error", length(o.returnError)],
    ];
  if (o.returning)
    return [
      ["O", length(o.source.x / cm)],
      ["P", length(o.secondary.x / cm)],
      ["I₁", length((o.mark ?? o.firstX) / cm)],
      ["R", length(((o.mark ?? o.firstX) - o.secondary.x) / cm)],
    ];
  if (o.inserted)
    return [
      ["u₂", length(o.mark == null ? o.virtualObject : (o.mark - o.secondary.x) / cm)],
      ["v₂", length(o.imageDistance)],
      ["m", fmt(o.magnification)],
      ["Spacing", length(o.distance)],
    ];
  return [
    ["u", length(o.u)],
    ["v", o.infinite ? "∞" : length(o.imageDistance)],
    ["m", fmt(o.magnification)],
    ["Height", length(o.imageH / cm)],
  ];
}
export function setupLightTools(api) {
  const strip = $("lightStrip");
  const menu = $("opticalDetail"),
    lift = $("liftElement"),
    rays = $("rayToggle"),
    align = $("alignOptics");
  rays.textContent = "Rays";
  align.textContent = "Align";
  menu.textContent = "Ray diagram";
  const info = () => api.read().result.optics;
  const move = (fn) => {
    api.checkpoint();
    fn();
    api.render();
  };
  function alignAll() {
    const { state, result } = api.read(),
      o = result.optics;
    const a =
      o?.primary ||
      state.parts.find((a) =>
        ["convex", "concave", "cm", "vm", "slit", "prism", "hollow", "slab"].includes(a.type),
      );
    if (!a) return;
    move(() => {
      const set = railParts.includes(a.type) ? railParts : ["ray", "prism", "hollow", "slab"];
      for (const p of state.parts) {
        if (set.includes(p.type)) {
          p.y = a.y;
          p.rotation = 0;
        }
        if (p.type === "bench") {
          p.x = 400;
          p.y = Math.min(534, a.y + 110);
          p.rotation = 0;
        }
      }
    });
  }
  align.onclick = alignAll;
  function swap() {
    const o = info();
    if (!removable(o)) return;
    move(() => {
      if (!o.secondary.parked) delete api.read().state.imageMark;
      if (o.secondary.parked && canMark(o)) {
        api.read().state.imageMark = { object: o.source.x, lens: o.primary.x, f: o.F, x: o.screen.x };
      }
      o.secondary.parked = !o.secondary.parked;
    });
    if ($("opticalGraph")) open();
  }
  lift.onclick = swap;
  rays.onclick = () => {
    const { prefs } = api.read();
    prefs.rays = prefs.rays === false;
    write("prefs", prefs);
    api.render();
  };
  function focus() {
    const o = info();
    move(() => {
      if (o.kind === "microscope") {
        o.scope.p[0] = +o.depth.toFixed(2);
        return;
      }
      if (o.kind === "liquid") o.source.x = bounded(+o.targetX.toFixed(2));
      else if (o.returning) o.secondary.x = bounded(+o.targetX.toFixed(2));
      else if (o.screen && Number.isFinite(o.imageX)) {
        o.screen.x = bounded(+o.imageX.toFixed(2));
        o.screen.y = o.axis;
      }
    });
    if ($("opticalGraph")) open();
  }
  function caption(o) {
    if (!o.secondary.parked) return o.secondary.type === "vm" ? "Lift mirror" : "Lift lens";
    if (canMark(o)) return "Mark I₁ & insert";
    return o.secondary.type === "vm" ? "Insert mirror" : "Insert lens";
  }
  function display() {
    const { result, state, prefs, warning, exam } = api.read(),
      o = result.optics;
    const optical =
      state.parts.some((a) =>
        ["convex", "concave", "cm", "vm", "laser", "slit", "ray", "prism", "hollow", "slab", "bench"].includes(
          a.type,
        ),
      ) && !state.parts.some((a) => a.type === "surface");
    strip.hidden = !optical;
    if (strip.hidden) return;
    const on = prefs.rays !== false;
    rays.setAttribute("aria-pressed", on);
    rays.classList.toggle("active", on);
    lift.hidden = !removable(o);
    if (!lift.hidden) lift.textContent = caption(o);
    align.hidden = o?.kind === "microscope";
    $("opticStatus").textContent = exam ? "Optical bench" : status(o);
    menu.textContent = o?.kind === "diffraction" ? "Fringe pattern" : "Ray diagram";
    menu.disabled = !o || !!exam;
    if (!$("opticalGraph") || !modal.open) return;
    $("opticalGraph").innerHTML = diagram(result);
    $("lightMetrics").innerHTML = (o ? measurements(o) : [])
      .map(([k, v]) => `<span>${k}<b>${v}</b></span>`)
      .join("");
    $("lightMessage").textContent = o ? status(o) : warning;
    $("lightMessage").classList.toggle("problem", !!warning && !o?.secondary?.parked);
    $("lightRecord").disabled = $("record").disabled;
    $("lightRecord").textContent = "Record" + " · " + state.rows.length;
    const btn = $("findFocus");
    if (btn) {
      const dest = o?.returning || o?.kind === "liquid" ? o?.targetX : o?.imageX;
      btn.disabled =
        !o ||
        (o.kind !== "microscope" &&
          ((o.virtual && !o.returning) ||
            !Number.isFinite(dest) ||
            dest < 65 ||
            dest > 735 ||
            (o.returning && dest <= o.primary.x)));
    }
    if ($("detailLift") && removable(o)) $("detailLift").textContent = caption(o);
    const msg = $("lightHelp");
    msg.textContent = warning
      ? warning
      : o?.p
        ? o.kind === "prism"
          ? "Record several angles on both sides of the minimum. Open Notebook to read the i–δ graph."
          : "The two normals are parallel. Vary the thickness to compare the shift."
        : o?.kind === "diffraction"
          ? "The dashed lines mark the first dark bands. Brightness follows the single-slit intensity profile."
          : o?.kind === "microscope"
            ? "Match the focus line to the apparent mark."
            : o?.kind === "liquid"
              ? "Move the object until the return error vanishes."
              : (o?.mark ? "The marked I₁ is used in your readings. " : "") +
                (o?.returning
                  ? "The teal rays travel back through the lens. Adjust the mirror until O′ meets O."
                  : "Dashed blue rays are extensions. A virtual image cannot be caught on the screen.");
  }
  function open() {
    const o = info();
    if (!o || api.read().exam) return;
    show(menu.textContent, "lightDetail");
    content.innerHTML = `<div class="lightLayout"><section>
    <div id="opticalGraph"></div><div id="lightMetrics"></div>
    <p id="lightMessage" role="status"></p><p id="lightHelp"></p><div id="lightFormula" class="formula" hidden></div>
    </section><aside><div id="lightControls"></div><div id="lightActions"></div></aside></div>`;
    const {lesson}=api.read();
    if(lesson&&!api.read().exam){
      $("lightFormula").hidden=false;
      typeset($("lightFormula"),theory(lesson),lesson.theory);
    }
    const controls = $("lightControls");
    function slider(label, id, min, max, step, value, set) {
      const field = document.createElement("label");
      field.innerHTML = `<span>${label}<output></output></span><input type="range" id="${id}" aria-label="${label}">`;
      const el = field.querySelector("input"),
        output = field.querySelector("output");
      Object.assign(el, { min, max, step, value });
      output.textContent = fmt(value);
      el.onpointerdown = api.checkpoint;
      el.onkeydown = (e) => {
        if (!e.repeat && e.key !== "Tab") api.checkpoint();
      };
      el.oninput = () => {
        output.textContent = fmt(+el.value);
        set(+el.value);
        api.render();
      };
      controls.append(field);
    }
    const setting = (part, k = 0) => {
      const [label, , min, max, step] = gear[part.type].settings[k];
      slider(label, "opt-" + part.id + "-" + k, min, max, step, part.p[k], (n) => (part.p[k] = n));
    };
    const x = (part, min = 65, max = 735) => {
      if (!part || position(o, part) || max < min) return;
      slider(
        nameOf(part.type) + " (cm)",
        "opt-x-" + part.id,
        Math.ceil((min * 10) / cm) / 10,
        Math.floor((max * 10) / cm) / 10,
        0.1,
        part.x / cm,
        (n) => (part.x = +(n * cm).toFixed(4)),
      );
    };
    if (o.p) {
      setting(o.primary);
      if (o.primary.type === "hollow" && api.read().state.parts.some((p) => p.type === "liquid"))
        setting(api.read().state.parts.find((a) => a.type === "liquid"));
      else setting(o.primary, 1);
      setting(o.primary, 2);
    } else if (o.kind === "diffraction") {
      setting(o.source);
      setting(o.primary);
      x(o.screen, o.primary.x + 20);
    } else if (o.kind === "microscope") {
      setting(o.scope);
      setting(o.primary, 1);
      setting(o.primary, 2);
    } else {
      x(o.source, 65, o.primary.x - 12);
      if (o.kind === "liquid") setting(o.fluid);
      else {
        if (o.secondary) x(o.secondary, o.primary.x + 18);
        else setting(o.primary);
        x(o.screen);
        if (o.source.type === "candle") setting(o.source);
      }
    }
    const buttons = $("lightActions");
    if (removable(o)) action(buttons, caption(o), swap).id = "detailLift";
    if (
      (o.kind === "microscope" || o.kind === "liquid" || (o.kind === "train" && o.screen)) &&
      !api.read().assigned
    )
      action(buttons, o.returning || o.kind === "liquid" ? "Find coincidence" : "Find focus", focus).id =
        "findFocus";
    action(buttons, "Record", () => $("record").click(), "primary").id = "lightRecord";
    action(buttons, "Notebook", () => $("book").click());
    display();
  }
  menu.onclick = open;
  return { display, swap };
}
