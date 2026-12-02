// Công viên ven hồ ở Sài Gòn (thử cho kênh tuổi trẻ): lối đi lát gạch chạy thẳng vào xa (trục -z), bãi cỏ hai bên,
// hồ bên phải có bờ đá, hàng dừa, cây tán tròn, ghế đá, đèn đường, chung cư cao tầng ở xa. Đơn vị: mét.
// Hai nhân vật đứng trên lối đi quanh gốc toạ độ, máy nhìn về -z.
import * as THREE from "three";
import { Batch, V, boxGeo, lam, prop } from "../../engine/world/build";
import { ctex, rep, grassHD, jit } from "../../engine/world/paint";
import { NOINK } from "../../engine/render/ink";

// ---------------- buổi tối: đèn đường sáng, vũng sáng dưới cột đèn, cửa sổ chung cư lên đèn (bật bằng setEvening) ----------------
const evening = new THREE.Group();
const lampGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color("#f3ecd8"), fog: false });
const LAMP_DAY = new THREE.Color("#f3ecd8"), LAMP_NIGHT = new THREE.Color(3.4, 2.5, 1.3);
/** vũng sáng ấm trên mặt đất (cộng sáng, không ghi chiều sâu) */
const poolTex = () => ctex("cv-lampPool", 256, 256, (g) => {
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, "rgba(255,200,120,0.55)"); gr.addColorStop(0.45, "rgba(255,180,100,0.22)"); gr.addColorStop(1, "rgba(255,170,90,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
});
/** cửa sổ sáng đèn: khoảng 40% ô cửa vàng ấm, còn lại trong suốt (cùng lưới 32 px với mặt tiền) */
const litWindows = (key: string) => ctex("cv-lit" + key, 256, 256, (g, r) => {
  g.clearRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 32) {
    if (r() > 0.42) continue;
    g.fillStyle = r() < 0.75 ? "#ffd58a" : "#fff0c8"; g.fillRect(x + 4, y + 5, 24, 20);
  }
});
/** sao: chấm nhỏ trên vòm trời phía trên đường chân trời, chỉ hiện về đêm */
const stars = (() => {
  const pos: number[] = [];
  let r = 7;
  const rnd = () => { r = (r * 16807) % 2147483647; return (r - 1) / 2147483646; };
  for (let i = 0; i < 700; i++) {
    const az = rnd() * Math.PI * 2, el = 0.12 + Math.pow(rnd(), 0.7) * 1.3, R = 1000;
    pos.push(Math.cos(el) * Math.cos(az) * R, Math.sin(el) * R, Math.cos(el) * Math.sin(az) * R);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color(1.4, 1.4, 1.6), size: 2.2, sizeAttenuation: false, fog: false, depthWrite: false }));
  p.layers.set(NOINK); p.frustumCulled = false; p.renderOrder = -0.8;
  return p;
})();
/** "off" ban ngày / chiều; "dusk" chập tối: đèn lên; "night" đêm muộn: đèn lên + sao (vòm sao đi theo máy) */
export const setEvening = (mode: "off" | "dusk" | "night", cam?: THREE.Vector3) => {
  const on = mode !== "off";
  evening.visible = on;
  lampGlow.color.copy(on ? LAMP_NIGHT : LAMP_DAY);
  stars.visible = mode === "night";
  if (cam) stars.position.copy(cam);
};

export const PATH_W = 4.2; // bề rộng lối đi

// ---------------- vải vẽ (texture) riêng của công viên ----------------
/** gạch lát lối đi: viên chữ nhật xám ấm xen hồng nhạt, mạch vữa sáng (kiểu gạch con sâu / gạch block công viên) */
const pavers = () => ctex("cv-pavers", 1024, 1024, (g, r) => {
  g.fillStyle = "#9c8e80"; g.fillRect(0, 0, 1024, 1024);
  const cols = ["#c9b8a6", "#bfae9c", "#c7a99a", "#b5a493", "#cdbfb0", "#b99a8c"];
  const bw = 128, bh = 64;
  for (let row = 0; row < 1024 / bh; row++) for (let i = -1; i < 1024 / bw + 1; i++) {
    const x = i * bw + (row % 2 ? bw / 2 : 0), y = row * bh;
    g.fillStyle = jit(r, cols[Math.floor(r() * cols.length)], 0.05, 3, 0.1);
    g.fillRect(x + 4, y + 4, bw - 8, bh - 8);
    g.fillStyle = "rgba(255,255,255,0.08)"; g.fillRect(x + 4, y + 4, bw - 8, 6);
  }
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(90,70,60,${0.04 + r() * 0.05})`; g.fillRect(r() * 1024, r() * 1024, 2 + r() * 3, 2 + r() * 3); }
});
/** mặt hồ: xanh ngọc, gợn sóng ngang sáng nhạt */
const lake = () => ctex("cv-lake", 512, 512, (g, r) => {
  g.fillStyle = "#4fa9bb"; g.fillRect(0, 0, 512, 512);
  for (let k = 0; k < 140; k++) {
    const x = r() * 512, y = r() * 512, w = 20 + r() * 70;
    g.fillStyle = `rgba(230,250,255,${0.18 + r() * 0.25})`; g.fillRect(x, y, w, 3);
    g.fillStyle = `rgba(20,70,95,${0.12 + r() * 0.12})`; g.fillRect(x + 10, y + 5, w * 0.7, 2);
  }
});
/** vỏ thân dừa: nâu xám, vòng ngấn ngang */
const palmBark = () => ctex("cv-palmBark", 128, 256, (g, r) => {
  g.fillStyle = "#9a8670"; g.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 16) { g.fillStyle = jit(r, "#7d6a57", 0.08); g.fillRect(0, y, 128, 5); g.fillStyle = "rgba(255,240,220,0.12)"; g.fillRect(0, y + 6, 128, 3); }
});
/** tàu dừa: gân giữa + các lá chét nhỏ chĩa về phía ngọn (nền trong suốt, cắt bằng alphaTest) */
const frondTex = () => ctex("cv-frond", 256, 1024, (g, r) => {
  g.clearRect(0, 0, 256, 1024);
  for (let v = 30; v < 1000; v += 13) {
    const u = v / 1024, len = 118 * Math.sin(Math.PI * Math.min(1, u * 1.05)) + 8;
    for (const s of [-1, 1]) {
      g.strokeStyle = jit(r, u < 0.5 ? "#4f9a3c" : "#5fae46", 0.12, 4, 0.1);
      g.lineWidth = 7 + 5 * (1 - u); g.lineCap = "round";
      g.beginPath(); g.moveTo(128, v); g.lineTo(128 + s * len, v + 26 + len * 0.18); g.stroke();
    }
  }
  g.strokeStyle = "#6f8a3a"; g.lineWidth = 7; g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 1024); g.stroke();
});
/** mặt tiền chung cư: tường kem, ô cửa kính xanh xám, ban công kẻ ngang (lặp theo tầng) */
const tower = (key: string, wall: string, glass: string) => ctex("cv-tower" + key, 256, 256, (g, r) => {
  g.fillStyle = wall; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 32) {
    g.fillStyle = jit(r, glass, 0.12, 4, 0.1); g.fillRect(x + 4, y + 5, 24, 20);
    g.fillStyle = "rgba(255,255,255,0.25)"; g.fillRect(x + 6, y + 6, 20, 3);
  }
  for (let y = 0; y < 256; y += 32) { g.fillStyle = "rgba(60,60,70,0.25)"; g.fillRect(0, y + 25, 256, 3); }
});

// ---------------- dựng hình ----------------
const M = (x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")), V(1, 1, 1));

/** một tàu dừa: dải cong rủ xuống, hơi gấp hình chữ V dọc gân */
const frondGeo = (L: number) => {
  const N = 10, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= N; j++) {
    const u = j / N, w = 0.62 * Math.sin(Math.PI * Math.min(1, u * 1.08)) + 0.05;
    const z = L * u * 0.92, y = L * (0.42 * Math.sin(Math.PI * u * 0.55) - 0.62 * u * u);
    pos.push(-w, y - 0.07, z, 0, y, z, w, y - 0.07, z);
    uv.push(0, 1 - u, 0.5, 1 - u, 1, 1 - u);
    if (j < N) { const a = j * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g.toNonIndexed();
};
const palm = (b: Batch, x: number, z: number, h: number, lean: number, dir: number, seed: number) => {
  const bark = lam("cv-palmBark", () => ({ map: rep(palmBark(), 1, 6) }));
  const leaf = lam("cv-frond", () => ({ map: frondTex(), alphaTest: 0.5, side: THREE.DoubleSide }));
  const P = (t: number) => V(x + Math.cos(dir) * lean * h * t * t, h * t, z + Math.sin(dir) * lean * h * t * t);
  const S = 9;
  for (let i = 0; i < S; i++) {
    const a = P(i / S), c = P((i + 1) / S), len = a.distanceTo(c), r0 = 0.2 - 0.06 * (i / S), r1 = 0.2 - 0.06 * ((i + 1) / S);
    const geo = new THREE.CylinderGeometry(r1, r0, len * 1.04, 12).translate(0, len / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), c.clone().sub(a).normalize());
    b.add(geo, bark, new THREE.Matrix4().compose(a, q, V(1, 1, 1)));
  }
  const top = P(1), n = 11;
  b.add(new THREE.SphereGeometry(0.26, 12, 8), lam("cv-crown", () => ({ color: "#7a6a3e" })), M(top.x, top.y - 0.05, top.z));
  for (let i = 0; i < n; i++) {
    const ry = (i / n) * Math.PI * 2 + seed, tilt = 0.25 + 0.25 * ((i * 7 + seed * 3) % 5) / 5;
    b.add(frondGeo(2.4 + 0.5 * ((i * 3) % 4) / 3), leaf, M(top.x, top.y, top.z, ry, -tilt));
  }
};
const bench = (b: Batch, x: number, z: number, ry: number) => {
  const granite = lam("cv-granite", () => ({ color: "#b8b2aa" })), dark = lam("cv-graniteDark", () => ({ color: "#8f8a84" }));
  const m = M(x, 0, z, ry);
  b.add(boxGeo(V(-0.9, 0.38, -0.22), V(0.9, 0.46, 0.22)), granite, m);
  for (const s of [-0.7, 0.7]) b.add(boxGeo(V(s - 0.1, 0, -0.18), V(s + 0.1, 0.38, 0.18)), dark, m);
};
const lamp = (b: Batch, x: number, z: number) => {
  const pole = lam("cv-pole", () => ({ color: "#2f3a36" }));
  b.add(new THREE.CylinderGeometry(0.06, 0.09, 3.6, 10).translate(0, 1.8, 0), pole, M(x, 0, z));
  b.add(new THREE.CylinderGeometry(0.16, 0.2, 0.12, 12), pole, M(x, 3.62, z));
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), lampGlow);
  bulb.position.set(x, 3.86, z); lampsRoot?.add(bulb);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ map: poolTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.05, z); pool.layers.set(NOINK); evening.add(pool);
};
let lampsRoot: THREE.Object3D | null = null;

export const buildPark = (root: THREE.Object3D) => {
  const b = new Batch();
  lampsRoot = root; evening.clear(); root.add(evening); evening.visible = false; root.add(stars); stars.visible = false;
  // mặt đất: cỏ
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), lam("cv-grass", () => ({ map: rep(grassHD(), 180, 180), color: "#8eab7e" })));
  grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; root.add(grass);
  // lối đi lát gạch + viền đá hai bên
  const path = new THREE.Mesh(new THREE.PlaneGeometry(PATH_W, 330), lam("cv-pavers", () => ({ map: rep(pavers(), PATH_W / 2.4, 330 / 2.4) })));
  path.rotation.x = -Math.PI / 2; path.position.set(0, 0.02, -75); path.receiveShadow = true; root.add(path);
  const curb = lam("cv-curb", () => ({ color: "#d8d2c6" }));
  for (const s of [-1, 1]) b.add(boxGeo(V(s * PATH_W / 2 - 0.12, 0, -240), V(s * PATH_W / 2 + 0.12, 0.1, 90)), curb);
  // hồ bên phải: mặt nước + bờ đá
  const water = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), lam("cv-water", () => ({ map: rep(lake(), 40, 40) })));
  water.rotation.x = -Math.PI / 2; water.position.set(136, 0.03, -40); root.add(water);
  b.add(boxGeo(V(5.6, 0, -170), V(6.2, 0.32, 90)), lam("cv-rim", () => ({ color: "#cfc6b6" })));
  // hàng dừa dọc bờ hồ và bên trái lối đi
  palm(b, 4.6, -3, 7.5, 0.06, 0.3, 1); palm(b, 5.0, -14, 8.6, 0.05, -0.4, 2); palm(b, 4.7, -27, 7.8, 0.07, 0.6, 3);
  palm(b, 5.1, -42, 9.0, 0.04, 0.2, 4); palm(b, 4.8, 8, 8.0, 0.06, -0.2, 7); palm(b, 5.0, 21, 8.8, 0.05, 0.5, 8); palm(b, 4.6, 35, 7.6, 0.07, -0.6, 9); palm(b, -6.0, -10, 8.2, 0.06, 2.8, 5); palm(b, -5.4, -33, 7.4, 0.05, 3.3, 6);
  // cây tán tròn và bụi ở bãi cỏ bên trái, hàng rào cây thấp viền lối đi
  const K = {};
  for (const [x, z, h] of [[-14, -18, 7], [-20, -30, 8], [-12, -46, 6.5], [-26, -55, 9], [-16, -70, 7.5], [-30, -85, 9], [-9, -95, 7]]) prop(b, K, "tree_oak", x, 0, z, h);
  for (const [x, z, h] of [[-9, -6, 6], [-11, -12, 7.5], [-8, -24, 6.5], [-9, 7, 6.5], [-14, 15, 8], [-10, 27, 7], [-19, 38, 9], [-24, 6, 8.5], [-30, 24, 9]]) prop(b, K, "tree_oak", x, 0, z, h);
  for (let z = 42; z > -90; z -= 4.5) for (const s of [-1, 1]) {
    if (s > 0 && z > -8) continue;
    if (s < 0 && Math.abs(z + 2.2) < 2.5) continue; // chừa chỗ ghế đá
    prop(b, K, "plant_bushLarge", s * (PATH_W / 2 + 0.9 + ((z * 7) % 3) * 0.15), 0, z + s * 1.3, 0.8 + (((z * 13) % 5) + 5) % 5 * 0.12);
  }
  // ghế đá, đèn đường
  bench(b, -3.3, -2.2, Math.PI / 2); bench(b, 3.4, -12, -Math.PI / 2);
  lamp(b, -2.7, -7); lamp(b, -2.7, 14); lamp(b, 2.7, -24); lamp(b, -2.7, -41);
  // chung cư cao tầng ở xa, sau hồ và sau rặng cây
  const T = [tower("a", "#e9dcc6", "#4f6a82"), tower("b", "#d9e2e6", "#46617c"), tower("c", "#ecd2b8", "#5a7590")];
  let k = 0;
  for (const [x, z, w, h] of [[-90, -170, 26, 48], [-55, -200, 22, 74], [-20, -185, 26, 56], [25, -210, 24, 92], [70, -180, 28, 54], [115, -205, 24, 70], [160, -175, 26, 46], [-130, -190, 24, 60], [205, -200, 26, 64], [-190, -60, 28, 66], [-200, 10, 26, 90], [-185, 80, 30, 58], [-150, 150, 26, 74], [290, -60, 30, 80], [300, 30, 26, 60], [280, 120, 28, 96], [60, 230, 30, 70], [-40, 240, 26, 84]]) {
    const t = T[k++ % 3];
    b.add(boxGeo(V(x - w / 2, 0, z - w / 2), V(x + w / 2, h, z + w / 2), 20), lam("cv-tower" + (k % 3), () => ({ map: t })));
    b.add(boxGeo(V(x - w / 2 - 0.5, h, z - w / 2 - 0.5), V(x + w / 2 + 0.5, h + 1.2, z + w / 2 + 0.5)), lam("cv-roofTop", () => ({ color: "#d9d4ca" })));
    const lit = new THREE.Mesh(boxGeo(V(x - w / 2 - 0.08, 0, z - w / 2 - 0.08), V(x + w / 2 + 0.08, h, z + w / 2 + 0.08), 20),
      new THREE.MeshBasicMaterial({ map: litWindows(String(k % 3)), transparent: true, alphaTest: 0.5, color: new THREE.Color(1.5, 1.35, 1.1), fog: true }));
    lit.layers.set(NOINK); evening.add(lit);
  }
  b.build(root);
};
