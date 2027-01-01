// The walls face inward, so the near wall disappears as the camera orbits
// outside the room. All the architecture stays out of the picking layer.
import * as T from "./vendor/three.module.min.js";

function texture(width, height, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d"));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
function wall(c, board) {
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const gradient = c.createLinearGradient(0, 0, 0, 864);
  gradient.addColorStop(0, "#dee9e6");
  gradient.addColorStop(1, "#afc4c6");
  rect(0, 0, 2048, 864, gradient);
  rect(0, 594, 2048, 270, "#87a5a9");
  rect(0, 590, 2048, 8, "#769499");
  rect(0, 821, 2048, 43, "#637d85");
  for (const x of board ? [102, 1578] : [175, 848, 1521]) {
    rect(x - 18, 86, 380, 445, "#96aeb1");
    rect(x - 12, 80, 368, 446, "#f5f8f7");
    const sky = c.createLinearGradient(0, 95, 0, 510);
    sky.addColorStop(0, "#a4d6e8");
    sky.addColorStop(0.65, "#e6f4f8");
    sky.addColorStop(1, "#c0dccc");
    for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) rect(x + 117 * j, 94 + 211 * i, 108, 202, sky);
    rect(x - 25, 527, 394, 9, "#819da1");
    rect(x - 25, 516, 394, 12, "#fafaf6");
  }
  if (board) {
    rect(589, 175, 870, 363, "#759596");
    rect(584, 164, 870, 363, "#b48e61");
    rect(595, 175, 848, 341, "#355e5a");
    rect(580, 513, 880, 15, "#dab887");
    rect(715, 506, 35, 7, "#f2ead5");
    c.strokeStyle = "#c5dcd4";
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(670, 359);
    c.lineTo(1050, 359);
    c.moveTo(860, 225);
    c.bezierCurveTo(815, 310, 815, 410, 860, 488);
    c.bezierCurveTo(905, 410, 905, 310, 860, 225);
    c.stroke();
    c.strokeStyle = "#f3dc9e";
    c.beginPath();
    c.moveTo(707, 359);
    c.lineTo(707, 286);
    c.lineTo(860, 286);
    c.lineTo(1013, 432);
    c.lineTo(1013, 359);
    c.moveTo(707, 286);
    c.lineTo(1013, 432);
    c.stroke();
    c.font = "italic 35px serif";
    c.fillStyle = "#e5ece0";
    c.fillText("1/f = 1/u + 1/v", 1110, 319);
    c.fillText("m = −v/u", 1150, 402);
  }
  for (const x of [40, 1338]) {
    rect(x, 627, 662, 237, "#647f87");
    for (let j = 0; j < 5; j++) {
      rect(x + 5 + j * 131, 642, 127, 201, "#abc1c3");
      rect(x + 42 + j * 131, 658, 55, 6, "#5d777c");
    }
    rect(x - 7, 615, 676, 20, "#596976");
    rect(x - 7, 610, 676, 6, "#8d9da2");
    for (let i = 0; i < 6; i++) {
      const bx = x + 67 + i * 47;
      rect(bx, 568, 33, 42, i % 3 === 2 ? "#9cb6b8" : "#af9474");
      rect(bx + 5, 554, 23, 14, "#87999c");
      rect(bx + 2, 550, 29, 9, "#536e78");
      rect(bx + 3, 579, 27, 14, "#f1eee1");
    }
  }
}
export function addRoom(scene) {
  const floorMap = texture(2048, 2048, (c) => {
    for (let j = 0; j < 16; j++)
      for (let i = 0; i < 16; i++) {
        c.fillStyle = (i + j) % 2 ? "#b9c9c9" : "#b7c6c6";
        c.fillRect(i * 128, j * 128, 128, 128);
        c.strokeStyle = "#aabbbb";
        c.lineWidth = 1.2;
        c.strokeRect(i * 128, j * 128, 128, 128);
      }
    c.translate(1024, 1024);
    c.scale(1, 0.77);
    const shade = c.createRadialGradient(0, 0, 110, 0, 0, 526);
    shade.addColorStop(0, "#172d4177");
    shade.addColorStop(1, "#172d4100");
    c.fillStyle = shade;
    c.fillRect(-530, -530, 1060, 1060);
  });
  const floor = new T.Mesh(new T.PlaneGeometry(3072, 3072), new T.MeshStandardMaterial({ map: floorMap }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -410;
  scene.add(floor);
  for (const x of [-380, 380])
    for (const z of [-270, 270]) {
      const leg = new T.Mesh(new T.BoxGeometry(47, 350, 47), new T.MeshStandardMaterial({ color: "#603c2e" }));
      leg.position.set(x, -235, z);
      scene.add(leg);
    }
  const walls = [true, false].map((board) => texture(2048, 864, (c) => wall(c, board)));
  for (let i = 0; i < 4; i++) {
    const map = walls[i % 2];
    const panel = new T.Mesh(new T.PlaneGeometry(3072, 1296), new T.MeshBasicMaterial({ map }));
    panel.rotation.y = (i * Math.PI) / 2;
    panel.position.set(-1536 * Math.sin(panel.rotation.y), 238, -1536 * Math.cos(panel.rotation.y));
    scene.add(panel);
  }
}
