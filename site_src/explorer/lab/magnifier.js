import { $, tr, notify } from "./ui.js";

// Follow the real SVG transform, including the letterboxing introduced by
// preserveAspectRatio. The glass never consumes a click, drag or scroll.
export function magnifier(tile, view) {
  const stage = $("stage"),
    button = $("loupe");
  const glass = document.createElement("div");
  glass.id = "magnifyingGlass";
  glass.hidden = true;
  glass.setAttribute("aria-hidden", "true");
  glass.innerHTML = `<div class="lens"><svg><use href="#benchScene"/></svg><canvas hidden></canvas><i></i><b></b></div>`;
  stage.append(glass);
  const lens = glass.firstElementChild,
    svg = glass.querySelector("svg"),
    canvas = glass.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const caption = glass.querySelector("b");
  let enabled = false,
    pointer = null,
    magnification = 3,
    needsPaint = false;
  button.setAttribute("aria-pressed", "false");
  button.title = tr("Magnifying glass (M)", "आवर्धक लेंस (M)");
  button.setAttribute("aria-label", button.title);
  function position() {
    if (!enabled || !pointer) {
      glass.hidden = true;
      return;
    }
    const r = stage.getBoundingClientRect(),
      x = pointer.x - r.left,
      y = pointer.y - r.top;
    if (x < 0 || y < 0 || x > r.width || y > r.height) {
      glass.hidden = true;
      return;
    }
    const size = Math.round(Math.min(244, r.width * 0.44, r.height * 0.57));
    const offsetY = y < r.height / 2 ? 1 : -1;
    const radius = size / 2;
    const cx = Math.max(radius + 11, Math.min(r.width - radius - 11, x));
    const cy = Math.max(radius + 11, Math.min(r.height - radius - 11, y + offsetY * 18));
    glass.hidden = false;
    glass.style.setProperty("--diameter", size + "px");
    glass.style.transform = `translate(${cx - radius - 7}px,${cy - radius - 7}px)`;
    glass.classList.toggle("leftHandle", cx > r.width * 0.66);
    const three = !!view();
    canvas.hidden = !three;
    svg.style.display = three ? "none" : "block";
    caption.textContent = magnification + "×";
    if (three) {
      needsPaint = true;
      view().redraw();
      return;
    }
    const matrix = $("bench").getScreenCTM();
    if (!matrix) return;
    const p = new DOMPoint(pointer.x, pointer.y).matrixTransform(matrix.inverse());
    const span = size / (matrix.a * magnification);
    svg.setAttribute("viewBox", [p.x - span / 2, p.y - span / 2, span, span].join(" "));
    const texture = stage.classList.contains("wood");
    lens.style.backgroundImage = texture ? "var(--maple)" : "radial-gradient(var(--dots) 3px,transparent 3.4px)";
    const w = texture ? tile.width : 20,
      h = texture ? tile.height : 20;
    lens.style.backgroundSize = `${w * magnification}px ${h * magnification}px`;
    lens.style.backgroundPosition = `${radius - (x - (r.width - w) / 2) * magnification}px ${radius - (y - (r.height - h) / 2) * magnification}px`;
  }
  function toggle() {
    enabled = !enabled;
    button.setAttribute("aria-pressed", enabled);
    button.classList.toggle("active", enabled);
    stage.classList.toggle("magnifying", enabled);
    if (enabled) {
      const r = stage.getBoundingClientRect();
      pointer = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      notify(
        tr(
          "Move over a scale · [ and ] change magnification · M closes",
          "पैमाने पर ले जाएँ · [ और ] से आकार बदलें · M से बंद करें",
        ),
      );
    }
    position();
  }
  button.onclick = toggle;
  stage.addEventListener(
    "pointermove",
    (e) => {
      if (!enabled) return;
      if (e.target.closest("#tools,#zoom")) {
        glass.hidden = true;
        return;
      }
      pointer = { x: e.clientX, y: e.clientY };
      position();
    },
    { passive: true },
  );
  stage.addEventListener("pointerleave", () => {
    if (enabled) {
      pointer = null;
      glass.hidden = true;
    }
  });
  $("viewport").addEventListener("scroll", position, { passive: true });
  window.addEventListener("resize", position);
  window.addEventListener("keydown", (e) => {
    if (
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.repeat ||
      $("modal").open ||
      e.target.matches("input,select,textarea,[contenteditable]")
    )
      return;
    if (e.key.toLowerCase() === "m" || (enabled && e.key === "Escape")) {
      toggle();
      return;
    }
    if (enabled && ["[", "]"].includes(e.key)) {
      magnification = Math.min(6, Math.max(2, magnification + (e.key === "]" ? 1 : -1)));
      position();
    }
  });
  return {
    position,
    render3D(renderer, camera, scene) {
      const source = renderer.domElement;
      if (!enabled || glass.hidden || !pointer || !needsPaint) return;
      needsPaint = false;
      const r = source.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const size = lens.clientWidth;
      const px = Math.round(size * dpr);
      if (canvas.width !== px) canvas.width = canvas.height = px;
      // Render a separate narrow camera frustum. Enlarging the final browser
      // bitmap instead would leave the fine divisions of a scale illegible.
      const renderSize = Math.min(r.width, r.height, Math.round(size * 1.5));
      const edge = size / magnification;
      const u = pointer.x - r.left,
        v = pointer.y - r.top;
      camera.setViewOffset(r.width, r.height, u - edge / 2, v - edge / 2, edge, edge);
      renderer.setViewport(0, 0, renderSize, renderSize);
      try {
        renderer.render(scene, camera);
        const side = Math.floor(renderSize * renderer.getPixelRatio());
        ctx.drawImage(source, 0, source.height - side, side, side, 0, 0, px, px);
      } finally {
        camera.clearViewOffset();
        renderer.setViewport(0, 0, r.width, r.height);
      }
    },
  };
}
