import { action, content, fmt, tr, show } from "./ui.js";
import { t } from "./locale.js";
import { indication, dialSvg } from "./instruments.js";
import { isAmmeter } from "./equipment.js";
import { art } from "./art.js";
import { range, box, path, text } from "./drawing.js";

const steel = "url(#blade)",
  ink = "#182b3e",
  red = "#b13621";
function vernier(v) {
  // 10 divisions of this vernier span exactly 9 mm on the main scale.
  const start = Math.max(0, Math.floor(v) - 3),
    offset = 65 + (v - start) * 26;
  const main = range(
    16,
    (i) => path(`M${65 + i * 26} 100V${i % 5 ? 77 : 69}`, ink, 1.3) + text(65 + i * 26, 59, start + i, 11),
  );
  const ticks = range(
    11,
    (i) => path(`M${offset + i * 23.4} 101v${i % 5 ? 20 : 26}`, ink, 1.2) + text(offset + i * 23.4, 140, i, 11),
  );
  return (
    box(22, 28, 476, 76, steel, 5) +
    box(38, 40, 444, 60, "#fff8de", 0) +
    main +
    box(offset - 8, 100, 253, 58, "#c7dddd", 4) +
    path("M38 100H482", ink, 1.5) +
    ticks +
    text(65, 139, "mm", 14)
  );
}
function gauge(v) {
  const main = Math.floor((v + 1e-8) * 2) / 2,
    edge = 231.5 + (v - main) * 78;
  const sleeve = range(6, (i) => {
    const mm = main - (5 - i) * 0.5,
      x = 230 - (5 - i) * 39,
      onTop = Math.abs(mm % 1) < 1e-8;
    if (mm < 0) return "";
    return path(`M${x} 100v${onTop ? -26 : 19}`, ink, 1.4) + (onTop ? text(x, 63, mm, 13) : "");
  });
  const ticks = range(13, (i) => {
    const y = 100 + (i - 6) * 11,
      k = (Math.round(v * 100) - i + 6 + 500) % 50;
    return path(`M${edge} ${y}h${k % 5 ? 14 : 29}`, ink, 1.3) + (k % 5 ? "" : text(edge + 43, y + 4, k, 12));
  });
  return (
    box(12, 46, 293, 104, steel) +
    box(17, 51, 268, 94, "#f8eed7") +
    sleeve +
    path("M17 100H340", red, 1.3) +
    text(74, 134, "mm", 11) +
    path(`M${edge} 35L${edge + 72} 21H481V179H${edge + 72}L${edge} 165Z`, ink, 1.2, steel) +
    ticks +
    range(18, (i) => box(353 + 7 * i, 23, 2.6, 154, "#131e314a", 1))
  );
}
function explanation(a, r, v) {
  if (a.type === "gauge") {
    const base = Math.floor((v + 1e-8) * 2) / 2,
      k = Math.round((v - base) * 100);
    return fmt(base) + " + " + k + " × 0.01 = " + fmt(v) + " mm";
  }
  if (a.type === "vernier") {
    const base = Math.floor(v),
      k = Math.round((v - base) * 10);
    return base + " + " + k + " × 0.1 = " + fmt(v) + " mm";
  }
  return t(r.key) + " = " + fmt(v);
}
export function magnify(a, label, result, state) {
  const r = indication(a, result.out[a.id] || {}, state);
  show(label, "instrumentReading");
  if (!r) {
    content.textContent = tr("Connect the instrument to read the scale.", "माप के लिए उपकरण जोड़ें।");
    return;
  }
  const { value, step, offset } = r;
  const rounded = +(Math.round(value / step) * step).toPrecision(10);
  const dial = isAmmeter(a.type) || a.type === "volt" || a.type === "gal";
  const v = a.type === "gauge" || a.type === "vernier" ? rounded : value;
  const scale = a.type === "gauge" ? gauge(v) : a.type === "vernier" ? vernier(v) : "";
  const tip =
    a.type === "gauge"
      ? tr(
          "Read the last visible half-millimetre on the sleeve. Add the thimble count × 0.01 mm. Pitch is 0.5 mm per 50 divisions.",
          "मुख्य पैमाने पर अंतिम आधा मिलीमीटर पढ़ें। वृत्तीय पैमाने का पाठ्यांक × 0.01 mm जोड़ें। पिच 0.5 mm और 50 खाने हैं।",
        )
      : a.type === "vernier"
        ? tr(
            "Read the main scale just before the vernier zero. Add 0.1 mm for each division up to the line that coincides.",
            "वर्नियर शून्य से ठीक पहले मुख्य पैमाना पढ़ें। संपाती रेखा तक हर खाने का 0.1 mm जोड़ें।",
          )
        : dial
          ? tr("Read at the needle tip and round to the nearest division.", "सुई की नोक पर निकटतम खाने तक पढ़ें।")
          : tr(
              "The lower scale enlarges the area around the pointer. Each small tick is one division.",
              "नीचे सूचक का भाग बड़ा है। हर छोटी रेखा एक खाना है।",
            );
  const svg = dial
    ? `<svg class="meterPractice" viewBox="-56 -40 112 84">${art(a, value, result.out[a.id])}</svg>`
    : scale
      ? `<svg class="instrumentFace" viewBox="0 0 500 200">${scale}</svg>`
      : dialSvg(r, fmt);
  content.innerHTML = `${svg}<p class="formula">${tr("Least count", "अल्पतमांक")} · ${fmt(step)} &nbsp; ${tr("Zero error", "शून्य त्रुटि")} · ${fmt(offset)}</p>
 <p>${tip}</p><div class="readLine"><label>${tr("Your reading", "आपका पाठ्यांक")} · ${t(r.key)}<input id="readScale" inputmode="decimal" type="number" step="any"></label>
 <button class="primary" id="testReading">${tr("Check reading", "पाठ्यांक जाँचें")}</button></div><p role="status" id="readResult"></p>`;
  const field = content.querySelector("input"),
    feedback = content.querySelector("#readResult");
  const answer =
    explanation(a, r, rounded) +
    (offset ? " · " + tr("Corrected", "संशोधित") + " = " + fmt(rounded - offset) : "");
  const check = content.querySelector("#testReading");
  check.onclick = () => {
    if (!Number.isFinite(field.valueAsNumber)) {
      field.focus();
      return;
    }
    const right = Math.abs(field.valueAsNumber - value) <= step * 0.50001;
    feedback.textContent = right
      ? tr("Correct. ", "सही। ") + answer
      : tr("Try again. Check the scale and units.", "फिर प्रयास करें। पैमाना और इकाई जाँचें।");
  };
  field.onkeydown = (e) => {
    if (e.key === "Enter") check.click();
  };
  action(content, tr("Show reading", "पाठ्यांक दिखाएं"), () => (feedback.textContent = answer), "link");
}
