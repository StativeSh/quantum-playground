import { isSocket } from "./trainer-sockets.js";

// Pointer capture stays on the stage while the SVG is rebuilt and the camera moves.
// Dropping outside a socket cancels the gesture without creating a floating net.
export function bindPatching(stage, actions) {
  let active;
  function sockets() {
    return [...stage.querySelectorAll("[data-pin],[data-port],.pnBoard [data-pn]")].flatMap((el) => {
      const id = el.dataset.pin ?? el.dataset.port ?? el.dataset.pn;
      if (!isSocket(id)) return [];
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return [];
      return [
        {
          id,
          el,
          x: r.left + r.width / 2,
          y: r.top + r.height / 2,
          radius: Math.min(35, Math.max(19, r.width * 0.66)),
        },
      ];
    });
  }
  function begin(e, id) {
    if (active || e.button !== 0) return;
    const ports = sockets(),
      from = ports.find((p) => p.id === id);
    if (!from) return;
    e.preventDefault();
    e.stopPropagation();
    stage.setPointerCapture(e.pointerId);
    active = { pointer: e.pointerId, from, ports, startX: e.clientX, startY: e.clientY };
  }
  stage.addEventListener(
    "pointerdown",
    (e) => {
      const key = e.target.closest("[data-pin],[data-port],[data-pn]")?.dataset;
      const id = key?.pin ?? key?.port ?? key?.pn;
      if (isSocket(id)) begin(e, id);
    },
    true,
  );
  function move(e) {
    if (!active || active.pointer !== e.pointerId) return;
    const { from, ports, startX, startY } = active;
    if (!active.svg && Math.hypot(e.clientX - startX, e.clientY - startY) < 4) return;
    if (!active.svg) {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.classList.add("patchDrag");
      svg.innerHTML = `<path stroke="#150e0e55" stroke-width="10" transform="translate(1 3)"/>
        <path stroke="#bc3024" stroke-width="8"/><path stroke="#ff9182" stroke-width="2" transform="translate(0 -2)"/>
        <circle r="9" fill="#bd3827" stroke="#ffe6bc" stroke-width="3"/>`;
      stage.append(svg);
      active.svg = svg;
      from.el.classList.add("snapFrom");
    }
    let best = Infinity,
      target;
    for (const p of ports) {
      const gap = Math.hypot(e.clientX - p.x, e.clientY - p.y);
      if (p.id !== from.id && gap <= p.radius && gap < best) {
        best = gap;
        target = p;
      }
    }
    active.target?.el.classList.remove("snapTo");
    active.target = target;
    target?.el.classList.add("snapTo");
    const rect = stage.getBoundingClientRect();
    const x = from.x - rect.left,
      y = from.y - rect.top,
      X = (target?.x ?? e.clientX) - rect.left,
      Y = (target?.y ?? e.clientY) - rect.top;
    const dx = X - x,
      dy = Y - y,
      sag = Math.min(92, Math.hypot(dx, dy) * 0.38 + 12);
    const d = `M${x} ${y} C${x + dx * 0.12 - dy * 0.18} ${y + sag} ${X - dx * 0.12 - dy * 0.18} ${Y + sag} ${X} ${Y}`;
    for (const path of active.svg.querySelectorAll("path")) path.setAttribute("d", d);
    const plug = active.svg.lastElementChild;
    plug.setAttribute("cx", X);
    plug.setAttribute("cy", Y);
    plug.setAttribute("fill", target ? "#007961" : "#bd3827");
  }
  stage.addEventListener("pointermove", move);
  function end(e) {
    if (!active || active.pointer !== e.pointerId) return;
    if (e.type === "pointerup") move(e);
    const { svg, from, target } = active;
    active = null;
    svg?.remove();
    from.el.classList.remove("snapFrom");
    target?.el.classList.remove("snapTo");
    if (e.type !== "pointerup" || !stage.contains(from.el)) return;
    if (!svg) actions.choose(from.id);
    else if (target) actions.patch(from.id, target.id);
  }
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) stage.addEventListener(name, end);
  return begin;
}
