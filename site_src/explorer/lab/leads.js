// At rest each patch lead follows a cubic in board coordinates. Choose a short
// arc that clears the instruments. Both renderers and the loupe share it.
export function route(a, b, parts) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const sx = dx < 0 ? -1 : 1,
    sy = dy < 0 ? -1 : 1;
  const turn = Math.min(96, Math.hypot(dx, dy) * 0.53);
  const ax = (a.side || sx) * turn,
    bx = (b.side || -sx) * turn;
  let best = Infinity,
    curve;
  function tryArc(ux, uy, vx, vy) {
    const p = { x: a.x + ux, y: a.y + uy },
      q = { x: b.x + vx, y: b.y + vy };
    let cost = 0,
      last = a;
    for (let i = 1; i <= 16; i++) {
      const t = i / 16,
        u = 1 - t;
      const coord = (k) => u * u * u * a[k] + 3 * u * u * t * p[k] + 3 * u * t * t * q[k] + t * t * t * b[k];
      const x = coord("x"),
        y = coord("y"),
        length = Math.hypot(x - last.x, y - last.y);
      cost += length;
      if (x < 6 || y < 6 || x > 794 || y > 592) cost += length * 30;
      for (const item of parts) {
        const rx = x - item.x,
          ry = y - item.y;
        if (Math.abs(rx) > 76 || Math.abs(ry) > 84) continue;
        const proximity = 1 - (rx / 68) ** 2 - (ry / 55) ** 2;
        if (proximity > 0) cost += length * proximity ** 2 * 32;
        if (Math.abs(rx) < 51 && ry > 45 && ry < 67) cost += length * 1.2;
      }
      if (cost >= best) return;
      last = { x, y };
    }
    if (cost < best) {
      best = cost;
      curve = [p, q];
    }
  }
  if (Math.abs(dy) < 60) tryArc(sx * 28, -46, -sx * 28, -46);
  else tryArc(ax * 0.85, sy * 48, bx * 0.85, -sy * 48);
  if (best > Math.hypot(dx, dy) * 1.17 + 34) {
    for (const sign of [-1, 1]) {
      for (const bend of [84, 166, 272]) {
        tryArc(sx * 40, sign * bend, -sx * 40, sign * bend);
        tryArc(sign * bend, sy * 40, sign * bend, -sy * 40);
        tryArc(ax, sign * bend, bx, sign * bend);
      }
    }
  }
  return curve;
}
