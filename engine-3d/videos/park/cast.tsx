// Hai nhân vật là tấm 2D phẳng đứng trong công viên 3D. Hình vẽ lấy từ rig chibi của studio (studio/src/engine/chibi.tsx)
// với vẻ ngoài trong cast.ts của dự án: mỗi trạng thái (nét mặt, miệng, chớp mắt, tay) được vẽ thành SVG, nạp thành ảnh một
// lần rồi dán lên tấm. Toạ độ tấm theo engine: canvas 600 x 1000 đơn vị thiết kế, chân ở y = 975, 1000 đơn vị = 2,16 m.
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Chibi, ChibiLook, ArmPose } from "../../../studio/src/engine/chibi";
import type { Stage } from "../../engine/draw/cards";
import { fxContact } from "../../engine/draw/toon";

export const CHIBI_S = 1.3; // cỡ rig trên tấm: người lớn cao khoảng 1,4 m
export type Look = { face: string; talk: number; blink: boolean; armL?: ArmPose; armR?: ArmPose; look: number; back?: boolean; wind?: number };
/** một tấm cần vẽ: id phân biệt người (và tập), look là vẻ ngoài, st là trạng thái ở khung này */
export type Want = { id: string; look: ChibiLook; st: Look; x: number; z: number; k: number };

const keyOf = (w: Want) => {
  const s = w.st, a = (p?: ArmPose) => (p ? `${Math.round(p.a)},${Math.round(p.b)}` : "-");
  return `${w.id}|${s.face}|${Math.round(s.talk * 3)}|${s.blink ? 1 : 0}|${a(s.armL)}|${a(s.armR)}|${s.look.toFixed(1)}|${s.back ? 1 : 0}|${s.wind ?? 0}|${w.k}`;
};
const svgOf = (w: Want) => {
  const s = w.st;
  const body = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="-300 -975 600 1000" width={600 * w.k} height={1000 * w.k}>
      <Chibi id={w.id.replace(/[^a-z0-9]/gi, "")} look={w.look} pose={{ x: 0, y: 0, s: CHIBI_S, face: s.face, talk: Math.round(s.talk * 3) / 3, blink: s.blink ? 1 : 0, look: s.look, armL: s.armL, armR: s.armR, back: s.back, wind: s.wind }} />
    </svg>,
  );
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(body);
};

// ảnh đã nạp, theo khoá trạng thái
const images = new Map<string, HTMLImageElement>();
const loading = new Map<string, Promise<void>>();
const load = (w: Want) => {
  const key = keyOf(w);
  if (images.has(key)) return null;
  let p = loading.get(key);
  if (!p) {
    p = new Promise<void>((ok) => {
      const im = new Image();
      im.onload = () => {
        images.set(key, im);
        if (images.size > 300) for (const k of [...images.keys()].slice(0, 100)) { images.delete(k); loading.delete(k); } // giữ bộ nhớ gọn khi xuất video dài
        ok();
      };
      im.onerror = () => ok();
      im.src = svgOf(w);
    });
    loading.set(key, p);
  }
  return p;
};
/** nạp trước mọi hình khung này cần (pack.prepare) */
export const prepareCast = (wants: Want[]) => {
  const ps = wants.map(load).filter((p): p is Promise<void> => !!p);
  return ps.length ? Promise.all(ps).then(() => undefined) : null;
};
/** đặt các tấm vào sân khấu của khung hình */
export const placeCast = (st: Stage, wants: Want[]) => {
  for (const w of wants) {
    const key = keyOf(w), im = images.get(key), size: [number, number, number] = [Math.round(600 * w.k), Math.round(1000 * w.k), w.k];
    st.places.push({ key: `${key}|${im ? 1 : 0}`, size, x: w.x, y: 0.02, z: w.z, draw: (p) => { if (im) p.g.drawImage(im, 0, 0, 600, 1000); } });
    st.fx.push({ key: "blob|contact|#3a3a45", cw: 128, ch: 128, draw: (p) => fxContact(p, "#3a3a45"), x: w.x, y: 0.03, z: w.z, w: 1.25, h: 0.5, flat: true });
  }
};
