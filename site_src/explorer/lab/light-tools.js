import { $, tr, fmt, show, content, modal, action, write } from "./ui.js";
import { advice, nameOf, t } from "./locale.js";
import { gear } from "./equipment.js";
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
  if (o.tir) return tr("Total internal reflection", "पूर्ण आंतरिक परावर्तन");
  if (o.kind === "prism")
    return (
      "δ = " +
      degrees(o.deviation) +
      "  ·  " +
      (Math.abs(o.e - o.i) < 0.01 ? tr("Symmetric path", "सममित पथ") : "i − e = " + degrees(o.i - o.e))
    );
  if (o.kind === "slab") return tr("Parallel rays", "समांतर किरणें") + " · r = " + degrees(o.r);
  if (o.kind === "diffraction") return tr("Bright band", "केंद्रीय पट्टी") + " · " + fmt(o.width) + " mm";
  if (o.infinite) return tr("Image at infinity", "अनंत पर प्रतिबिंब");
  if (o.returning || o.kind === "liquid") {
    if (!Number.isFinite(o.returnError)) return tr("Check the object position", "वस्तु की स्थिति जाँचें");
    return Math.abs(o.returnError) < 0.17
      ? tr("Coincidence", "संपात")
      : tr("Return error", "वापसी त्रुटि") + " · " + length(o.returnError);
  }
  if (o.kind === "microscope") return tr("Focus error", "फोकस त्रुटि") + " · " + length(o.focusError);
  if (o.virtual) return tr("Virtual image · no projection", "आभासी प्रतिबिंब · पर्दे पर नहीं बनेगा");
  if (!Number.isFinite(o.imageX)) return tr("Align the apparatus", "उपकरण संरेखित करें");
  if (o.imageX < 65 || o.imageX > 735) return tr("Image beyond the rail", "प्रतिबिंब रेल से बाहर");
  if (!o.screen) return tr("Real image", "वास्तविक प्रतिबिंब") + " · v = " + length(o.imageDistance);
  if (Math.abs(o.focusError) <= 0.17)
    return (
      tr("In focus", "स्पष्ट प्रतिबिंब") +
      (o.h ? (o.imageH < 0 ? tr(" · inverted", " · उल्टा") : tr(" · upright", " · सीधा")) : "")
    );
  return tr("Screen", "पर्दा") + " " + (o.focusError < 0 ? "→" : "←") + " " + length(Math.abs(o.focusError));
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
      [tr("Thickness", "मोटाई"), length(o.primary.p[2])],
      [tr("Focus", "फोकस"), length(o.scope.p[0])],
    ];
  if (o.kind === "liquid")
    return [
      ["n", fmt(o.fluid.p[0])],
      ["u", length(o.u)],
      [tr("Return error", "वापसी त्रुटि"), length(o.returnError)],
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
      [tr("Spacing", "अंतर"), length(o.distance)],
    ];
  return [
    ["u", length(o.u)],
    ["v", o.infinite ? "∞" : length(o.imageDistance)],
    ["m", fmt(o.magnification)],
    [tr("Height", "ऊँचाई"), length(o.imageH / cm)],
  ];
}
export function setupLightTools(api) {
  const strip = $("lightStrip");
  const menu = $("opticalDetail"),
    lift = $("liftElement"),
    rays = $("rayToggle"),
    align = $("alignOptics");
  rays.textContent = tr("Rays", "किरणें");
  align.textContent = tr("Align", "संरेखित करें");
  menu.textContent = tr("Ray diagram", "किरण आरेख");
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
    if (!o.secondary.parked)
      return o.secondary.type === "vm" ? tr("Lift mirror", "दर्पण हटाएँ") : tr("Lift lens", "लेंस हटाएँ");
    if (canMark(o)) return tr("Mark I₁ & insert", "I₁ अंकित कर लगाएँ");
    return o.secondary.type === "vm" ? tr("Insert mirror", "दर्पण लगाएँ") : tr("Insert lens", "लेंस लगाएँ");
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
    $("opticStatus").textContent = exam ? tr("Optical bench", "प्रकाशीय बेंच") : status(o);
    menu.textContent =
      o?.kind === "diffraction" ? tr("Fringe pattern", "विवर्तन चित्र") : tr("Ray diagram", "किरण आरेख");
    menu.disabled = !o || !!exam;
    if (!$("opticalGraph") || !modal.open) return;
    $("opticalGraph").innerHTML = diagram(result);
    $("lightMetrics").innerHTML = (o ? measurements(o) : [])
      .map(([k, v]) => `<span>${k}<b>${v}</b></span>`)
      .join("");
    $("lightMessage").textContent = o ? status(o) : advice(warning);
    $("lightMessage").classList.toggle("problem", !!warning && !o?.secondary?.parked);
    $("lightRecord").disabled = $("record").disabled;
    $("lightRecord").textContent = tr("Record", "दर्ज करें") + " · " + state.rows.length;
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
      ? advice(warning)
      : o?.p
        ? o.kind === "prism"
          ? tr(
              "Record several angles on both sides of the minimum. Open Notebook to read the i–δ graph.",
              "न्यूनतम के दोनों ओर कई कोण दर्ज करें। नोटबुक में i–δ ग्राफ देखें।",
            )
          : tr(
              "The two normals are parallel. Vary the thickness to compare the shift.",
              "दोनों अभिलंब समांतर हैं। विस्थापन के लिए मोटाई बदलें।",
            )
        : o?.kind === "diffraction"
          ? tr(
              "The dashed lines mark the first dark bands. Brightness follows the single-slit intensity profile.",
              "टूटी रेखाएँ पहले अदीप्त बैंड बताती हैं। तीव्रता एकल झिरी के अनुसार है।",
            )
          : o?.kind === "microscope"
            ? tr("Match the focus line to the apparent mark.", "फोकस रेखा को आभासी चिह्न से मिलाएँ।")
            : o?.kind === "liquid"
              ? tr("Move the object until the return error vanishes.", "वापसी त्रुटि शून्य होने तक वस्तु खिसकाएँ।")
              : (o?.mark
                  ? tr("The marked I₁ is used in your readings. ", "दर्ज माप में चिह्नित I₁ का प्रयोग है। ")
                  : "") +
                (o?.returning
                  ? tr(
                      "The teal rays travel back through the lens. Adjust the mirror until O′ meets O.",
                      "हरे रंग की किरणें लेंस से लौटती हैं। O′ को O से मिलाएँ।",
                    )
                  : tr(
                      "Dashed blue rays are extensions. A virtual image cannot be caught on the screen.",
                      "नीली टूटी रेखाएँ विस्तार हैं। पर्दे पर आभासी प्रतिबिंब नहीं मिलता।",
                    ));
  }
  function open() {
    const o = info();
    if (!o || api.read().exam) return;
    show(menu.textContent, "lightDetail");
    content.innerHTML = `<div class="lightLayout"><section>
    <div id="opticalGraph"></div><div id="lightMetrics"></div>
    <p id="lightMessage" role="status"></p><p id="lightHelp"></p>
    </section><aside><div id="lightControls"></div><div id="lightActions"></div></aside></div>`;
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
      slider(t(label), "opt-" + part.id + "-" + k, min, max, step, part.p[k], (n) => (part.p[k] = n));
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
      action(
        buttons,
        o.returning || o.kind === "liquid" ? tr("Find coincidence", "संपात पाएँ") : tr("Find focus", "फोकस पाएँ"),
        focus,
      ).id = "findFocus";
    action(buttons, tr("Record", "दर्ज करें"), () => $("record").click(), "primary").id = "lightRecord";
    action(buttons, tr("Notebook", "नोटबुक"), () => $("book").click());
    display();
  }
  menu.onclick = open;
  return { display, swap };
}
