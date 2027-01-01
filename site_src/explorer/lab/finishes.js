import * as T from "./vendor/three.module.min.js";

// A small equirectangular studio map gives the steel rails, lacquered
// housings and polished glass actual reflections, including when offline.
export function reflections() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d");
  const sky = g.createLinearGradient(0, 0, 0, 256);
  for (const [stop, color] of [
    [0, "#9eaeb9"],
    [0.38, "#748592"],
    [0.5, "#23282b"],
    [0.54, "#675341"],
    [1, "#9b846c"],
  ])
    sky.addColorStop(stop, color);
  g.fillStyle = sky;
  g.fillRect(0, 0, 512, 256);
  g.fillStyle = "#fffaf0";
  for (let i = 0; i < 4; i++) g.fillRect(60 + 23 * i, 54, 20, 61);
  g.fillRect(236, 45, 122, 12);
  g.fillRect(395, 84, 28, 43);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.mapping = T.EquirectangularReflectionMapping;
  return map;
}

export function finishes(tile) {
  const cache = new Map();
  function cached(key, generate) {
    if (!cache.has(key)) {
      const asset = generate();
      asset.userData.reuse = true;
      cache.set(key, asset);
    }
    return cache.get(key);
  }
  // A radiused footprint and rolled edges catch light at grazing angles.
  function casing(w, h, d, r) {
    return cached([w, h, d, r].join("/"), () => {
      const shape = new T.Shape(),
        x = w / 2 - 1,
        y = d / 2 - 1;
      shape.moveTo(-x + r, -y);
      shape.lineTo(x - r, -y);
      shape.quadraticCurveTo(x, -y, x, -y + r);
      shape.lineTo(x, y - r);
      shape.quadraticCurveTo(x, y, x - r, y);
      shape.lineTo(-x + r, y);
      shape.quadraticCurveTo(-x, y, -x, y - r);
      shape.lineTo(-x, -y + r);
      shape.quadraticCurveTo(-x, -y, -x + r, -y);
      const geometry = new T.ExtrudeGeometry(shape, {
        depth: h - 2,
        bevelSegments: 3,
        bevelThickness: 1,
        bevelSize: 1,
        curveSegments: 5,
      });
      geometry.rotateX(-Math.PI / 2);
      geometry.center();
      return geometry;
    });
  }
  function knurl(teeth) {
    return cached("grip" + teeth, () => {
      const g = new T.CylinderGeometry(1, 1, 1, teeth * 2, 1);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i),
          z = pos.getZ(i);
        const depth = Math.cos(teeth * Math.atan2(x, z)) < 0 ? 0.9 : 1;
        pos.setXYZ(i, x * depth, pos.getY(i), z * depth);
      }
      const ridges = g.toNonIndexed();
      ridges.computeVertexNormals();
      g.dispose();
      return ridges;
    });
  }
  const grain = new T.CanvasTexture(tile);
  grain.colorSpace = T.SRGBColorSpace;
  grain.anisotropy = 4;
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.repeat.set(0.0036, 0.0029);
  grain.offset.set(0.5, 0.45);
  const walnut = cached(
    "wood",
    () =>
      new T.MeshStandardMaterial({
        color: "#d59161",
        map: grain,
        bumpMap: grain,
        bumpScale: 0.28,
        roughness: 0.38,
      }),
  );
  return {
    casing,
    knurl,
    walnut,
    dispose() {
      grain.dispose();
      for (const resource of cache.values()) resource.dispose();
    },
  };
}
