// The finite aperture spreads each point into a defocus disc. Approximate its
// intensity by a Gaussian with the same RMS width on each transverse axis.
export function paintScreen(g, o, w, h) {
  g.save();
  g.fillStyle = "#252322";
  g.fillRect(-w / 2, -h / 2, w, h);
  const bg = g.createRadialGradient(0, 0, 2, 0, 0, w * 0.7);
  bg.addColorStop(0, "#625a49");
  bg.addColorStop(1, "#282623");
  g.fillStyle = bg;
  g.fillRect(-w / 2, -h / 2, w, h);
  g.fillStyle = "#ebded399";
  for (const s of [-1, 1]) g.fillRect(s * (w / 2 - 4) - 3, -0.45, 6, 0.9);
  const p = o?.projection;
  if (p) {
    g.save();
    g.translate(o.screen.y - o.axis, 0);
    const blur = Math.min(p.radius / 2, 40);
    g.filter = "blur(" + Math.max(0.1, blur * g.getTransform().a) + "px)";
    const glow = g.createRadialGradient(0, -p.height, 0, 0, -p.height, 14);
    glow.addColorStop(0, "#fffbbae8");
    glow.addColorStop(1, "#ff831100");
    g.fillStyle = glow;
    g.fillRect(-15, -p.height - 15, 30, 30);
    if (o.h) {
      const scale = Math.max(0.05, Math.abs(p.height / o.h));
      g.scale(scale, Math.sign(p.height) * scale);
      g.fillStyle = "#fcd39b";
      g.fillRect(-4, -o.h * 0.72, 8, o.h * 0.72);
      g.fillStyle = "#ff9d21";
      g.beginPath();
      g.moveTo(0, -o.h - 5);
      g.bezierCurveTo(-14, -o.h + 12, 12, -o.h + 12, 0, -o.h - 5);
      g.fill();
      g.fillStyle = "#fffce2";
      g.beginPath();
      g.ellipse(0, -o.h + 2, 1.9, 4, 0, 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillStyle = "#ffdbad";
      g.beginPath();
      g.arc(0, 0, 2.5, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
  g.restore();
}
