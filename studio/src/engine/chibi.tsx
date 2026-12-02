import React from 'react';

// Rig chibi kiểu cắt giấy (thử cho kênh tuổi trẻ). Vẽ hoàn toàn bằng code: cùng một nhân vật giống hệt nhau ở mọi cảnh.
// Gốc toạ độ ở giữa hai bàn chân; đơn vị là pixel ở scale 1 (người lớn cao khoảng 450).
// Đầu chữ U, mắt hạnh nhân có lòng trắng + đốm sáng, mũi một nét móc, má hồng loang, tóc khối có đuôi lởm chởm và vệt bóng.

/** Hiện đại: crop (French crop), comma (tóc dấu phẩy), twoblock, layered (dài tỉa lớp + mái bay), lob (ngang vai uốn cụp + mái thưa),
 *  ponytail (đuôi ngựa cao + tóc mai), bun (búi cao rối), perm (xoăn ngắn của bà). Kiểu cũ cho cảnh hồi tưởng: bowl, long, short, scarf. */
/** Trend 2026 (tra cứu 17/11/2026): nam downperm (dấu phẩy + ép phồng kiểu Hàn), mullet (rẽ giữa, gáy dài), flow (rẽ giữa uốn sóng);
 *  nữ hush (hush cut tỉa lớp + mái thưa), wolf (wolf cut), bob (old money bob rẽ lệch), ccurl (dài uốn C-curl + money piece). */
export type HairStyle = 'quiff' | 'downperm' | 'mullet' | 'flow' | 'hush' | 'wolf' | 'bob' | 'ccurl' | 'crop' | 'comma' | 'twoblock' | 'layered' | 'lob' | 'ponytail' | 'bun' | 'perm' | 'long' | 'bowl' | 'scarf' | 'short';
export type ChibiLook = {
  skin: string; skinShade: string; line: string; blush: number;
  hair: string; hairSheen: string; hairStyle: HairStyle; scarf?: string;
  /** màu sáng ở ngọn (balayage) và hai lọn trước (money piece) */ hairHi?: string;
  top: 'baba' | 'tank' | 'shirt' | 'offshoulder' | 'tee' | 'hoodie' | 'cardigan' | 'uniform' | 'floral'; topColor: string; topShade: string; button?: string;
  /** màu điểm: hình in trên áo phông, dây mũ hoodie, khăn quàng, hoa trên đồ bộ */ accent?: string;
  /** màu áo trong (áo khoác len mặc ngoài áo phông) */ inner?: string;
  bottom: 'pants' | 'shorts' | 'jeans' | 'skirt' | 'jogger'; bottomColor: string; feet: 'bare' | 'sandal' | 'sneaker'; shoe?: string;
  build: 'kid' | 'adult';
  /** nam: không mi cong, mày dày thẳng, cằm vuông hơn, vai rộng hơn */ male?: boolean;
  /** áo phông / hoodie của nam mặc rộng (oversize) trừ khi chọn 'fitted' */ fit?: 'oversize' | 'fitted';
  /** nâng tuổi (người 18-30): đầu nhỏ lại, chân dài, mắt nhỏ và cao, cằm dài, tay nhỏ, nữ eo thon */ grown?: boolean;
  underEye?: number; wrinkles?: boolean; ghost?: number;
};
/** half: mí sụp (chán, khinh), squint: nheo (giận), tiny: tròng nhỏ (sững sờ), teary: rưng rưng, squeeze: nhắm tịt >< (nấc) */
export type EyeKind = 'open' | 'down' | 'closed' | 'wide' | 'arc' | 'half' | 'squint' | 'tiny' | 'teary' | 'squeeze';
export type MouthKind = 'line' | 'soft' | 'smile' | 'grin' | 'laugh' | 'frown' | 'cry' | 'o' | 'smirk' | 'wavy' | 'grit' | 'pout' | 'bite';
/** Ký hiệu cảm xúc kiểu manga: vein (gân giận), sweat (giọt mồ hôi), gloom (vạch u ám trên trán), shock (tia sốc quanh đầu) */
export type FaceFx = 'vein' | 'sweat' | 'gloom' | 'shock';
export type ChibiFace = { eye: EyeKind; sad: number; angry?: number; raise?: number; mouth: MouthKind; tear?: boolean; look?: number; blush?: number;
  /** nhướng một bên mày (+: mày bên phải khung hình lên, bên kia xuống) */ skew?: number; fx?: FaceFx[] };
export const FACES: Record<string, ChibiFace> = {
  smirk: { eye: 'half', sad: 0, raise: 0.1, skew: 0.9, mouth: 'smirk', look: 0.3 },
  scoff: { eye: 'half', sad: 0, angry: 0.35, skew: 0.6, mouth: 'line', look: -0.8 },
  annoyed: { eye: 'half', sad: 0, angry: 0.6, mouth: 'wavy', fx: ['vein'] },
  furious: { eye: 'squint', sad: 0, angry: 1.3, mouth: 'grit', fx: ['vein'] },
  determined: { eye: 'open', sad: 0, angry: 0.55, mouth: 'line' },
  doubt: { eye: 'half', sad: 0.1, skew: 1, mouth: 'pout', look: 0.4 },
  stunned: { eye: 'tiny', sad: 0, raise: 1.1, mouth: 'line', fx: ['shock'] },
  flustered: { eye: 'open', sad: 0.6, raise: 0.3, mouth: 'wavy', fx: ['sweat'], blush: 0.2 },
  hurt: { eye: 'teary', sad: 1, mouth: 'bite', look: -0.4 },
  teary: { eye: 'teary', sad: 0.8, raise: 0.2, mouth: 'wavy' },
  plead: { eye: 'teary', sad: 0.7, raise: 0.5, mouth: 'soft' },
  sob: { eye: 'squeeze', sad: 1.3, mouth: 'cry', tear: true },
  gloom: { eye: 'down', sad: 1, mouth: 'line', fx: ['gloom'] },
  sigh: { eye: 'half', sad: 0.6, mouth: 'o', look: -0.5 },
  neutral: { eye: 'open', sad: 0, raise: 0.15, mouth: 'soft' },
  smile: { eye: 'open', sad: 0, raise: 0.35, mouth: 'smile' },
  happy: { eye: 'arc', sad: 0, raise: 0.5, mouth: 'grin', blush: 0.15 },
  laugh: { eye: 'arc', sad: -0.2, raise: 0.8, mouth: 'laugh', blush: 0.2 },
  shy: { eye: 'open', sad: 0.3, raise: 0.2, mouth: 'soft', look: 0.8, blush: 0.35 },
  sad: { eye: 'down', sad: 1, mouth: 'frown' },
  worried: { eye: 'open', sad: 0.9, raise: 0.3, mouth: 'frown', look: -0.6 },
  cry: { eye: 'closed', sad: 1.2, mouth: 'cry', tear: true },
  shock: { eye: 'wide', sad: 0, raise: 1, mouth: 'o' },
  angry: { eye: 'open', sad: 0, angry: 1, mouth: 'frown' },
};
export type ArmPose = { a: number; b: number }; // a: góc tay trên so với thẳng đứng (+ dang ra), b: gập khuỷu
export type BodyKind = 'chibi' | 'slim' | 'stick';
export type ChibiPose = { x: number; y: number; s: number; face: string; body?: BodyKind;
  /** 0..1 miệng mở khi nói (talkAt) */ talk?: number; /** 0..1 chớp mắt */ blink?: number; /** -1..1 liếc mắt, đè lên nét mặt */ look?: number; armL?: ArmPose; armR?: ArmPose; tilt?: number; headTilt?: number; flip?: boolean;
  /** quay lưng (góc qua vai): không vẽ mặt, tóc phủ kín sau đầu */ back?: boolean;
  /** gió (khoảng -3..3): vài sợi tóc mảnh ở mép lay nhẹ; khối tóc đứng yên */ wind?: number };

const D = (deg: number) => (deg * Math.PI) / 180;

export const Chibi: React.FC<{ look: ChibiLook; pose: ChibiPose; id: string }> = ({ look: L, pose: p, id }) => {
  const kid = L.build === 'kid';
  const G = !!L.grown && !kid;
  const M = !!L.male;
  const F = !M && !kid; // nữ trưởng thành
  const legH = kid ? 54 : G ? 118 : M ? 84 : 70, torsoH = kid ? 118 : G ? 172 : M ? 170 : 156;
  const wt = kid ? 118 : G ? (M ? 158 : 116) : M ? 160 : 122, wb = kid ? 128 : G ? (M ? 140 : 124) : M ? 150 : 150;
  const OS = M && !kid && (L.top === 'tee' || L.top === 'hoodie' || L.top === 'shirt') && L.fit !== 'fitted';
  const HS = G ? 0.84 : 1; // tỉ lệ đầu
  const bY = -legH, tY = bY - torsoH;
  const body: BodyKind = p.body ?? 'chibi';
  const thin = body !== 'chibi';
  const hipY = kid ? -118 : -150, neckY = kid ? -222 : -278;
  const hc = thin ? { x: 0, y: neckY - 90 } : { x: 0, y: tY - (G ? 96 : 88) };
  const neck = { x: hc.x, y: hc.y + (G ? 104 : 96) };
  const headT = `translate(${neck.x} ${neck.y}) scale(${HS}) translate(${-neck.x} ${-neck.y})`;
  const f = FACES[p.face] ?? FACES.neutral;
  const lw = 3.6;
  const sleeve = L.top === 'tank' ? L.skin : L.topColor;
  const shortSleeve = L.top === 'tee' || L.top === 'uniform' || L.top === 'offshoulder' || (L.top === 'shirt' && OS);
  const acc = L.accent ?? '#E2574C';

  // tay áo rộng (nam, áo phông / sơ mi oversize): ống tay thon dần từ vai, phủ phần trên cánh tay rồi dừng trước khuỷu.
  // Gốc tay áo nằm lấn vào góc vai của thân áo, được gộp với thân thành một khối (viền chung) và tô cùng một dải màu.
  const sleeveGeo = (sx: number, ap: ArmPose, side: number) => {
    const up = kid ? 52 : G ? 72 : 62, w = kid ? 26 : 32;
    const a1 = D(ap.a * side), dx = Math.sin(a1), dy = Math.cos(a1), nx = Math.cos(a1), ny = -Math.sin(a1);
    const sh = { x: sx - side * 4, y: tY + 30 }, len = up * 0.84, ws = w + 42, we = w + 24;
    const en = { x: sh.x + dx * len, y: sh.y + dy * len };
    const P = (b: { x: number; y: number }, k: number) => `${b.x + nx * k} ${b.y + ny * k}`;
    const hem = { x: en.x - dx * 9, y: en.y - dy * 9 };
    return {
      d: `M ${P(sh, ws / 2)} L ${P(en, we / 2)} Q ${en.x + dx * 5} ${en.y + dy * 5} ${P(en, -we / 2)} L ${P(sh, -ws / 2)} Z`,
      hem: `M ${P(hem, we / 2 - 2)} Q ${hem.x + dx * 3} ${hem.y + dy * 3} ${P(hem, -we / 2 + 2)}`,
    };
  };
  const sleeveD = (sx: number, ap: ArmPose, side: number) => sleeveGeo(sx, ap, side).d;
  /** cẳng tay + bàn tay vẽ đè lên thân áo khi tay gập vào trong (chống nạnh, đặt lên ngực), để không bị áo che mất */
  const foreFront = (sx: number, ap: ArmPose, side: number) => {
    if (ap.a + ap.b > -20) return null;
    const up = kid ? 52 : G ? 72 : 62, lo = kid ? 46 : G ? 66 : 56, w = kid ? 26 : 32;
    const a1 = D(ap.a * side), a2 = D((ap.a + ap.b) * side);
    const e = { x: sx + Math.sin(a1) * up, y: tY + 24 + Math.cos(a1) * up };
    const h = { x: e.x + Math.sin(a2) * lo, y: e.y + Math.cos(a2) * lo };
    const d = `M ${e.x} ${e.y} L ${h.x} ${h.y}`;
    return (
      <g key={`ff${side}`}>
        <path d={d} stroke={L.line} strokeWidth={w + lw * 2} fill="none" strokeLinecap="round" />
        <path d={d} stroke={L.skin} strokeWidth={w} fill="none" strokeLinecap="round" />
        <circle cx={h.x} cy={h.y + 6} r={kid ? 14 : G ? 12.5 : F ? 14 : 17} fill={L.skin} stroke={L.line} strokeWidth={lw} />
      </g>
    );
  };
  const limb = (sx: number, ap: ArmPose, side: number) => {
    const up = kid ? 52 : G ? 72 : 62, lo = kid ? 46 : G ? 66 : 56;
    const a1 = D(ap.a * side), a2 = D((ap.a + ap.b) * side);
    const e = { x: sx + Math.sin(a1) * up, y: tY + 24 + Math.cos(a1) * up };
    const h = { x: e.x + Math.sin(a2) * lo, y: e.y + Math.cos(a2) * lo };
    const d = `M ${sx} ${tY + 24} L ${e.x} ${e.y} L ${h.x} ${h.y}`;
    const w = kid ? 26 : 32;
    return (
      <g key={side}>
        <path d={d} stroke={L.line} strokeWidth={w + lw * 2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {OS && L.top === 'hoodie' ? <path d={d} stroke={L.line} strokeWidth={w + 12 + lw * 2} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
        <path d={d} stroke={shortSleeve ? L.skin : sleeve} strokeWidth={OS && L.top === 'hoodie' ? w + 12 : w} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {OS && (L.top === 'tee' || L.top === 'shirt') ? null : shortSleeve ? (
          <g>
            <path d={`M ${sx} ${tY + 24} L ${sx + Math.sin(a1) * up * 0.55} ${tY + 24 + Math.cos(a1) * up * 0.55}`} stroke={L.line} strokeWidth={w + 10 + lw * 2} strokeLinecap="round" />
            <path d={`M ${sx} ${tY + 24} L ${sx + Math.sin(a1) * up * 0.55} ${tY + 24 + Math.cos(a1) * up * 0.55}`} stroke={sleeve} strokeWidth={w + 10} strokeLinecap="round" />
          </g>
        ) : null}
        {L.top === 'hoodie' || L.top === 'cardigan' ? <path d={`M ${h.x - Math.cos(a2) * 15} ${h.y - 12 + Math.sin(a2) * 15} L ${h.x + Math.cos(a2) * 15} ${h.y - 12 - Math.sin(a2) * 15}`} stroke={L.line} strokeWidth={2.4} opacity={0.5} /> : null}
        {L.top === 'baba' ? <path d={`M ${h.x - Math.cos(a2) * 15} ${h.y - 14 + Math.sin(a2) * 15} L ${h.x + Math.cos(a2) * 15} ${h.y - 14 - Math.sin(a2) * 15}`} stroke={L.line} strokeWidth={2.4} opacity={0.5} /> : null}
        <circle cx={h.x} cy={h.y + 6} r={kid ? 14 : G ? 12.5 : F ? 14 : 17} fill={L.skin} stroke={L.line} strokeWidth={lw} />
      </g>
    );
  };

  const arms = { l: p.armL ?? { a: 8, b: -6 }, r: p.armR ?? { a: 8, b: -6 } };
  const torsoD = OS
    ? `M ${-wt / 2 - 8} ${tY + 44} Q ${-wt / 2 - 6} ${tY + 2} ${-wt / 2 + 30} ${tY} L ${wt / 2 - 30} ${tY} Q ${wt / 2 + 6} ${tY + 2} ${wt / 2 + 8} ${tY + 44} L ${wb / 2 + 12} ${bY + 14} Q ${wb / 4} ${bY + 22} 0 ${bY + 16} Q ${-wb / 4} ${bY + 22} ${-wb / 2 - 12} ${bY + 14} Z`
    : F
    ? `M ${-wt / 2} ${tY + 26} Q ${-wt / 2 - 2} ${tY} ${-wt / 2 + 24} ${tY} L ${wt / 2 - 24} ${tY} Q ${wt / 2 + 2} ${tY} ${wt / 2} ${tY + 26} L ${wt / 2 - 10} ${tY + torsoH * 0.56} Q ${wb / 2 + 2} ${bY - 22} ${wb / 2} ${bY - 10} Q ${wb / 2} ${bY} ${wb / 2 - 12} ${bY} L ${-wb / 2 + 12} ${bY} Q ${-wb / 2} ${bY} ${-wb / 2} ${bY - 10} Q ${-wb / 2 - 2} ${bY - 22} ${-wt / 2 + 10} ${tY + torsoH * 0.56} Z`
    : `M ${-wt / 2} ${tY + 30} Q ${-wt / 2} ${tY} ${-wt / 2 + 30} ${tY} L ${wt / 2 - 30} ${tY} Q ${wt / 2} ${tY} ${wt / 2} ${tY + 30} L ${wb / 2} ${bY - 12} Q ${wb / 2} ${bY} ${wb / 2 - 14} ${bY} L ${-wb / 2 + 14} ${bY} Q ${-wb / 2} ${bY} ${-wb / 2} ${bY - 12} Z`;

  // ---------- tóc ----------
  const hairFill = L.hairHi ? `url(#${id}hair)` : L.hair;
  const H = (d: string, fill = hairFill) => <path d={d} transform={`translate(${hc.x} ${hc.y})`} fill={fill} stroke={L.line} strokeWidth={lw} strokeLinejoin="round" />;
  const jag = (x0: number, x1: number, y: number, n: number, depth: number) => {
    let s = '';
    for (let i = 1; i <= n; i++) { const x = x1 + ((x0 - x1) * i) / n; s += ` L ${x - (x0 - x1) / n / 2} ${y + (i % 2 ? depth : depth * 0.55)} L ${x} ${y}`; }
    return s;
  };
  // lọn tóc tròn mềm nối các điểm (thay cho răng cưa): đường cong lồi xuống giữa hai điểm liên tiếp
  const scal = (pts: [number, number][], depth: number) =>
    pts.slice(1).map(([x, y], i) => { const [px, py] = pts[i]; return ` Q ${(px + x) / 2} ${Math.max(py, y) + depth * (i % 2 ? 0.7 : 1)} ${x} ${y}`; }).join('');
  // nét sợi tóc mảnh tạo chất tóc
  const strands = (ls: [number, number, number, number][]) => (
    <g transform={`translate(${hc.x} ${hc.y})`} stroke={L.line} strokeWidth={2.4} fill="none" opacity={0.38} strokeLinecap="round">
      {ls.map(([x0, y0, x1, y1], i) => <path key={i} d={`M ${x0} ${y0} Q ${(x0 + x1) / 2 + (x1 - x0) * 0.1} ${(y0 + y1) / 2 - 6} ${x1} ${y1}`} />)}
    </g>
  );
  // hai bên cắt fade (nam): lớp tóc mờ sát da phía trên tai
  const fade = (
    <g transform={`translate(${hc.x} ${hc.y})`}>
      {[-1, 1].map((s) => <path key={`fd${s}`} d={`M ${s * 124} -42 Q ${s * 128} -4 ${s * 116} 24 Q ${s * 108} 10 ${s * 108} -10 Q ${s * 106} -30 ${s * 112} -44 Z`} fill={L.hair} opacity={0.22} filter={`url(#${id}soft)`} />)}
    </g>
  );
  let hairBack: React.ReactNode = null, hairFront: React.ReactNode = null;
  if (L.hairStyle === 'long') {
    hairBack = H(`M -142 -20 C -150 -170 150 -170 142 -20 L 150 160 ${jag(-150, 150, 160, 10, 18)} Z`);
    hairFront = H(`M -132 34 L -134 -20 C -140 -154 140 -154 134 -20 L 132 34 L 112 36 C 114 -6 104 -46 66 -64 C 30 -50 -24 -60 -62 -72 C -98 -52 -112 -12 -112 36 Z`);
  } else if (L.hairStyle === 'bowl') {
    hairBack = H(`M -136 -20 C -144 -166 144 -166 136 -20 L 132 46 ${jag(-132, 132, 46, 6, 14)} Z`);
    hairFront = H(`M -134 52 L -136 -20 C -140 -154 140 -154 136 -20 L 134 52 L 120 38 L 114 60 L 104 36 L 112 -8 C 108 -28 100 -40 90 -48 ${jag(-92, 90, -48, 11, 20)} C -104 -38 -110 -20 -112 -8 L -104 36 L -114 60 L -120 38 Z`);
  } else if (L.hairStyle === 'short') {
    hairFront = H(`M -128 4 L -130 -20 C -136 -152 136 -152 130 -20 L 128 4 L 112 -4 C 110 -30 96 -50 80 -56 ${jag(-82, 80, -56, 9, 16)} C -100 -48 -110 -30 -112 -4 Z`);
  } else if (L.hairStyle === 'quiff') {
    // short quiff: hai bên fade, tóc trước vuốt dựng rồi hất ra sau, lộ trán
    hairFront = (
      <g>
        {fade}
        {H(`M -124 -36 C -132 -118 -84 -150 -22 -156 Q 40 -190 100 -170 Q 138 -152 132 -98 Q 130 -60 124 -36 Q 116 -58 100 -72 Q 70 -94 32 -94 Q 10 -102 -8 -94 Q -46 -90 -80 -86 Q -108 -72 -124 -36 Z`)}
        <path transform={`translate(${hc.x} ${hc.y})`} d="M 28 -176 Q 84 -204 124 -164 Q 104 -176 80 -172 Q 60 -170 44 -168 Z" fill={hairFill} stroke={L.line} strokeWidth={3} strokeLinejoin="round" />
        <path transform={`translate(${hc.x} ${hc.y})`} d="M -40 -150 Q 24 -180 104 -164" stroke={L.line} strokeWidth={2.4} fill="none" opacity={0.4} strokeLinecap="round" />
        {strands([[-70, -86, -60, -146], [-30, -90, -10, -160], [10, -96, 36, -172], [48, -92, 84, -168], [86, -78, 116, -146]])}
      </g>
    );
  } else if (L.hairStyle === 'downperm') {
    hairFront = (
      <g>
        {H(`M -132 20 L -136 -20 C -142 -160 142 -160 136 -20 L 132 20 Q 124 10 118 -6 Q 112 -30 96 -38 ${scal([[96, -38], [72, -33], [50, -44], [30, -35], [10, -46], [-12, -37], [-34, -48], [-58, -39], [-84, -46], [-100, -38]], 10)} Q -114 -28 -118 -6 Q -124 10 -132 20 Z`)}
        <path transform={`translate(${hc.x} ${hc.y})`} d="M 106 -46 Q 116 -16 90 -10 Q 98 -24 80 -32 Z" fill={hairFill} stroke={L.line} strokeWidth={3} strokeLinejoin="round" />
        {strands([[34, -122, 64, -56], [10, -126, 20, -50], [-20, -122, -36, -52], [-56, -112, -80, -50], [70, -110, 96, -44]])}
      </g>
    );
  } else if (L.hairStyle === 'mullet') {
    hairBack = H(`M -94 66 Q -110 90 -100 112 L 100 112 Q 110 90 94 66 Z`);
    hairFront = (
      <g>
        {fade}
        {H(`M -126 -8 L -132 -26 C -138 -160 138 -160 132 -26 L 126 -8 Q 118 -24 104 -34 Q 78 -42 58 -34 Q 32 -58 8 -88 Q 0 -80 -8 -88 Q -32 -58 -58 -34 Q -78 -42 -104 -34 Q -118 -24 -126 -8 Z`)}
        {strands([[-4, -88, -64, -38], [4, -88, 64, -38], [-30, -116, -100, -36], [30, -116, 100, -36]])}
      </g>
    );
  } else if (L.hairStyle === 'flow') {
    hairBack = H(`M -140 -30 C -150 -172 150 -172 140 -30 L 146 4 ${scal([[146, 4], [130, -8], [114, 10], [80, 0], [0, 0], [-80, 0], [-114, 10], [-130, -8], [-146, 4]], 10)} Z`);
    hairFront = (
      <g>
        {H(`M -134 4 L -138 -20 C -144 -162 144 -162 138 -20 L 134 4 Q 126 16 116 8 Q 120 -8 112 -16 Q 104 -30 84 -40 Q 52 -56 28 -78 Q 12 -88 0 -94 Q -12 -88 -28 -78 Q -52 -56 -84 -40 Q -104 -30 -112 -16 Q -120 -8 -116 8 Q -126 16 -134 4 Z`)}
        <g transform={`translate(${hc.x} ${hc.y})`} stroke={L.line} strokeWidth={2.4} fill="none" opacity={0.4} strokeLinecap="round">
          <path d="M -8 -92 Q -40 -80 -46 -60 Q -52 -40 -86 -40" /><path d="M 8 -92 Q 40 -80 46 -60 Q 52 -40 86 -40" />
          <path d="M -40 -120 Q -90 -100 -96 -70 Q -104 -40 -114 -14" /><path d="M 40 -120 Q 90 -100 96 -70 Q 104 -40 114 -14" />
        </g>
      </g>
    );
  } else if (L.hairStyle === 'hush' || L.hairStyle === 'wolf') {
    const wolf = L.hairStyle === 'wolf';
    hairBack = wolf
      ? H(`M -140 -20 C -152 -172 152 -172 140 -20 L 156 40 Q 180 70 158 86 L 160 112 ${scal([[160, 112], [130, 98], [110, 120], [80, 104], [48, 122], [0, 108], [-48, 122], [-80, 104], [-110, 120], [-130, 98], [-160, 112]], 8)} L -158 86 Q -180 70 -156 40 Z`)
      : H(`M -142 -20 C -150 -170 150 -170 142 -20 L 150 60 Q 178 84 162 102 Q 152 106 146 98 L 152 140 Q 170 160 150 172 ${scal([[150, 172], [112, 162], [74, 174], [36, 164], [0, 176], [-36, 164], [-74, 174], [-112, 162], [-150, 172]], 12)} Q -170 160 -152 140 L -146 98 Q -152 106 -162 102 Q -178 84 -150 60 Z`);
    hairFront = (
      <g>
        {wolf
          ? H(`M -134 40 L -138 -20 C -144 -168 144 -168 138 -20 L 134 40 Q 126 66 112 52 Q 120 10 104 -20 Q 88 -44 62 -52 Q 34 -60 10 -86 Q 0 -76 -10 -86 Q -34 -60 -62 -52 Q -88 -44 -104 -20 Q -120 10 -112 52 Q -126 66 -134 40 Z`)
          : H(`M -132 50 L -136 -20 C -140 -158 140 -158 136 -20 L 132 50 Q 136 80 152 94 Q 118 94 108 60 Q 112 20 98 -10 Q 86 -34 62 -46 Q 42 -38 32 -52 Q 18 -38 4 -54 Q -10 -38 -24 -54 Q -38 -38 -54 -48 Q -84 -36 -98 -10 Q -112 20 -108 60 Q -118 94 -152 94 Q -136 80 -132 50 Z`)}
        {strands(wolf ? [[-10, -86, -100, -20], [10, -86, 100, -20], [-60, -130, -130, 10], [60, -130, 130, 10]] : [[-112, 0, -132, 84], [112, 0, 132, 84], [-30, -110, -80, -46], [30, -110, 80, -46]])}
      </g>
    );
  } else if (L.hairStyle === 'bob') {
    hairBack = H(`M -142 -20 C -150 -168 150 -168 142 -20 Q 158 60 142 100 Q 126 114 104 106 L -104 106 Q -126 114 -142 100 Q -158 60 -142 -20 Z`);
    hairFront = (
      <g>
        {H(`M -134 60 L -138 -20 C -144 -164 144 -164 138 -20 L 134 60 Q 128 98 110 102 Q 118 60 112 20 Q 106 -22 72 -50 Q 20 -78 -40 -90 Q -62 -62 -90 -40 Q -112 -10 -112 30 Q -116 72 -104 102 Q -128 98 -134 60 Z`)}
        {strands([[-40, -90, 80, -46], [-46, -112, 110, -20], [-60, -88, -104, 10]])}
      </g>
    );
  } else if (L.hairStyle === 'ccurl') {
    hairBack = H(`M -142 -20 C -150 -170 150 -170 142 -20 L 150 130 Q 158 172 112 174 Q 134 154 118 140 L -118 140 Q -134 154 -112 174 Q -158 172 -150 130 Z`);
    const mp = L.hairHi ?? L.hair;
    hairFront = (
      <g>
        {H(`M -132 60 L -136 -20 C -140 -158 140 -158 136 -20 L 132 60 Q 126 92 112 106 Q 116 40 108 0 Q 96 -40 60 -60 Q 30 -76 4 -88 Q 0 -82 -4 -88 Q -30 -76 -60 -60 Q -96 -40 -108 0 Q -116 40 -112 106 Q -126 92 -132 60 Z`, L.hair)}
        {[-1, 1].map((s) => <path key={`mp${s}`} transform={`translate(${hc.x} ${hc.y})`} d={`M ${s * 4} -88 Q ${s * 70} -62 ${s * 104} -10 Q ${s * 124} 44 ${s * 110} 126 Q ${s * 136} 140 ${s * 128} 108 Q ${s * 108} 66 ${s * 96} 10 Q ${s * 78} -44 ${s * 4} -88 Z`} fill={mp} stroke={L.line} strokeWidth={2.6} strokeLinejoin="round" />)}
        {strands([[-20, -110, -70, -60], [20, -110, 70, -60]])}
      </g>
    );
  } else if (L.hairStyle === 'crop' || L.hairStyle === 'twoblock') {
    const pts: [number, number][] = L.hairStyle === 'crop'
      ? [[104, -40], [80, -46], [56, -40], [30, -47], [6, -41], [-20, -47], [-44, -40], [-70, -46], [-104, -40]]
      : [[110, -44], [92, -54], [70, -46], [48, -60], [24, -50], [0, -62], [-26, -52], [-52, -62], [-80, -50], [-108, -38]];
    hairFront = (
      <g>
        {fade}
        {H(`M -128 -4 L -132 -24 C -138 -156 138 -156 132 -24 L 128 -4 Q 120 -26 ${pts[0][0]} ${pts[0][1]} ${scal(pts, L.hairStyle === 'crop' ? 12 : 16)} Q -118 -24 -128 -4 Z`)}
        {strands(L.hairStyle === 'crop' ? [[-40, -100, -46, -52], [10, -104, 6, -52], [56, -98, 56, -52]] : [[-60, -110, -74, -58], [-10, -118, -24, -62], [40, -112, 22, -58], [84, -96, 72, -54]])}
      </g>
    );
  } else if (L.hairStyle === 'comma') {
    hairFront = (
      <g>
        {fade}
        {H(`M -130 -2 L -133 -24 C -139 -156 139 -156 133 -24 L 130 -2 Q 122 -20 112 -30 Q 98 -42 82 -36 Q 52 -50 28 -76 Q 12 -86 0 -90 Q -12 -86 -28 -76 Q -52 -50 -82 -36 Q -98 -42 -112 -30 Q -122 -20 -130 -2 Z`)}
        {[-1, 1].map((s) => <path key={`cm${s}`} transform={`translate(${hc.x} ${hc.y})`} d={`M ${s * 94} -40 Q ${s * 104} -16 ${s * 82} -10 Q ${s * 90} -24 ${s * 72} -32 Z`} fill={L.hair} stroke={L.line} strokeWidth={3} strokeLinejoin="round" />)}
        {strands([[-4, -88, -70, -42], [4, -88, 70, -42], [-24, -108, -96, -40], [24, -108, 96, -40]])}
      </g>
    );
  } else if (L.hairStyle === 'layered') {
    hairBack = H(`M -142 -20 C -150 -170 150 -170 142 -20 L 152 118 Q 172 150 150 170 ${scal([[150, 170], [112, 160], [74, 172], [36, 162], [0, 174], [-36, 162], [-74, 172], [-112, 160], [-150, 170]], 14)} Q -172 150 -152 118 Z`);
    hairFront = (
      <g>
        {H(`M -132 60 L -136 -20 C -140 -156 140 -156 136 -20 L 132 60 Q 126 92 110 106 Q 114 60 108 20 Q 104 -20 72 -46 Q 38 -66 6 -84 Q 0 -74 -6 -84 Q -38 -66 -72 -46 Q -104 -20 -108 20 Q -114 60 -110 106 Q -126 92 -132 60 Z`)}
        {strands([[-6, -84, -78, -40], [6, -84, 78, -40], [-112, 0, -116, 80], [112, 0, 116, 80]])}
      </g>
    );
  } else if (L.hairStyle === 'lob') {
    hairBack = H(`M -140 -20 C -150 -168 150 -168 140 -20 L 146 76 Q 180 108 156 128 ${scal([[156, 128], [120, 120], [84, 132], [44, 122], [0, 132], [-44, 122], [-84, 132], [-120, 120], [-156, 128]], 10)} Q -180 108 -146 76 Z`);
    hairFront = (
      <g>
        {H(`M -132 44 L -136 -20 C -140 -156 140 -156 136 -20 L 132 44 Q 122 56 112 44 Q 114 0 100 -40 Q 70 -76 0 -82 Q -70 -76 -100 -40 Q -114 0 -112 44 Q -122 56 -132 44 Z`)}
        {[-52, -27, -2, 23, 48].map((x, i) => (
          <path key={`bg${i}`} transform={`translate(${hc.x} ${hc.y})`} d={`M ${x - 12} -88 C ${x - 16} -70 ${x - 12} -54 ${x + 2} ${-40 - (i % 2) * 8} C ${x + 2} -56 ${x + 8} -72 ${x + 14} -88 Z`} fill={L.hair} stroke={L.line} strokeWidth={2.4} strokeLinejoin="round" />
        ))}
        {strands([[-110, -10, -118, 60], [110, -10, 118, 60]])}
      </g>
    );
  } else if (L.hairStyle === 'ponytail' || L.hairStyle === 'bun') {
    const pony = L.hairStyle === 'ponytail';
    hairBack = pony ? (
      <g transform={`translate(${hc.x} ${hc.y})`}>
        <path d="M 34 -146 Q 152 -196 174 -44 Q 182 58 142 112 Q 152 14 108 -92 Z" fill={L.hair} stroke={L.line} strokeWidth={lw} strokeLinejoin="round" />
        <path d="M 120 -120 Q 160 -60 156 30" stroke={L.line} strokeWidth={2.4} fill="none" opacity={0.35} />
      </g>
    ) : (
      <g transform={`translate(${hc.x} ${hc.y})`}>
        <circle cx={0} cy={-156} r={44} fill={L.hair} stroke={L.line} strokeWidth={lw} />
        <path d="M -30 -186 q -22 -18 -10 -34 M 26 -190 q 20 -14 14 -32 M -40 -150 q -26 6 -30 -10" stroke={L.hair} strokeWidth={5} fill="none" strokeLinecap="round" />
        <path d="M -22 -168 Q 0 -184 22 -168 M -26 -146 Q 0 -128 26 -146" stroke={L.line} strokeWidth={2.4} fill="none" opacity={0.4} />
      </g>
    );
    hairFront = (
      <g>
        {H(`M -132 0 L -136 -20 C -140 -156 140 -156 136 -20 L 132 0 Q 112 -44 62 -66 Q 24 -78 0 -80 Q -24 -78 -62 -66 Q -112 -44 -132 0 Z`)}
        {[-1, 1].map((s) => <path key={`tm${s}`} transform={`translate(${hc.x} ${hc.y})`} d={`M ${s * 108} -36 Q ${s * 124} 16 ${s * 104} 64 Q ${s * 112} 18 ${s * 96} -30 Z`} fill={L.hair} stroke={L.line} strokeWidth={2.4} strokeLinejoin="round" />)}
        {pony ? <ellipse cx={hc.x + 40} cy={hc.y - 142} rx={15} ry={12} fill={acc} stroke={L.line} strokeWidth={3} /> : null}
        {strands([[-20, -80, -90, -50], [20, -80, 90, -50]])}
      </g>
    );
  } else if (L.hairStyle === 'perm') {
    const ring = [196, 214, 232, 252, 270, 288, 308, 326, 344];
    hairBack = H(`M -136 0 C -150 -170 150 -170 136 0 Z`);
    hairFront = (
      <g transform={`translate(${hc.x} ${hc.y})`}>
        {ring.map((deg, k) => <circle key={k} cx={Math.cos(D(deg)) * 112} cy={-18 + Math.sin(D(deg)) * 104} r={30} fill={L.hair} stroke={L.line} strokeWidth={3} />)}
        {[-1, 1].map((s) => <circle key={`pc${s}`} cx={s * 122} cy={4} r={22} fill={L.hair} stroke={L.line} strokeWidth={3} />)}
        {ring.slice(1, -1).map((deg, k) => <path key={`pk${k}`} d={`M ${Math.cos(D(deg)) * 112 - 8} ${-18 + Math.sin(D(deg)) * 104} q 8 -10 16 0`} stroke={L.line} strokeWidth={2} fill="none" opacity={0.4} />)}
      </g>
    );
  } else if (L.hairStyle === 'scarf') {
    const sc = L.scarf ?? '#7d8590';
    hairBack = null;
    hairFront = (
      <g>
        <path transform={`translate(${hc.x} ${hc.y})`} fillRule="evenodd" fill={sc} stroke={L.line} strokeWidth={lw} strokeLinejoin="round" d="M -146 -20 C -152 -166 152 -166 146 -20 L 154 112 Q 0 142 -154 112 Z M 0 -80 C 98 -78 116 -24 115 8 C 113 58 74 94 0 94 C -74 94 -113 58 -115 8 C -116 -24 -98 -78 0 -80 Z" />
        <path transform={`translate(${hc.x} ${hc.y})`} d="M -58 -76 q 12 9 24 1 M -20 -79 q 10 8 20 2 M 18 -78 q 12 9 26 1" stroke="#b8b3ad" strokeWidth={3} fill="none" strokeLinecap="round" />
        <path transform={`translate(${hc.x} ${hc.y})`} d="M -130 -40 Q -122 -104 -66 -130 M 98 -112 Q 128 -74 134 -10 M -126 40 Q -120 90 -100 116 M 128 40 Q 124 90 104 118" stroke={L.line} strokeWidth={2.4} fill="none" opacity={0.35} />
      </g>
    );
  }
  const sheen = L.hairStyle === 'scarf' || L.hairStyle === 'perm' ? null : L.hairStyle === 'quiff' ? (
    <path transform={`translate(${hc.x} ${hc.y})`} d="M -86 -120 Q -50 -146 -6 -152 M 30 -174 Q 70 -184 104 -166" stroke={L.hairSheen} strokeWidth={6} fill="none" strokeLinecap="round" opacity={0.75} />
  ) : (
    <path transform={`translate(${hc.x} ${hc.y})`} d="M -78 -98 Q -38 -114 4 -108 M 32 -108 Q 64 -100 88 -80" stroke={L.hairSheen} strokeWidth={6} fill="none" strokeLinecap="round" opacity={0.75} />
  );

  // ---------- mặt ----------
  const look = (p.look ?? f.look ?? 0) * 5;
  const shut = (p.blink ?? 0) > 0.85 && f.eye !== 'arc' && f.eye !== 'squeeze';
  const eye = (side: number) => {
    const cx = side * 46, cy = 12, ck = `${id}e${side}`;
    if (f.eye === 'closed' || shut)
      return <path key={side} d={`M ${cx - 19} ${cy - 1} Q ${cx} ${cy + 10} ${cx + 19} ${cy - 1}`} stroke={L.line} strokeWidth={4.6} fill="none" strokeLinecap="round" />;
    if (f.eye === 'arc')
      return <path key={side} d={`M ${cx - 19} ${cy + 5} Q ${cx} ${cy - 15} ${cx + 19} ${cy + 5}`} stroke={L.line} strokeWidth={5} fill="none" strokeLinecap="round" />;
    if (f.eye === 'squeeze') // > <: nhắm tịt
      return <path key={side} d={`M ${cx + side * 15} ${cy - 13} L ${cx - side * 13} ${cy} L ${cx + side * 15} ${cy + 12}`} stroke={L.line} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
    const big = f.eye === 'wide' || f.eye === 'tiny', down = f.eye === 'down', wet = f.eye === 'teary';
    const top = big ? 20 : down ? 10 : M ? 14 : F ? 19 : 18, bot = big ? 15 : M ? 11 : 13, w = big ? 22 : F ? 22 : 21;
    const scl = `M ${cx - w} ${cy + 1} C ${cx - w + 2} ${cy - top} ${cx + w - 2} ${cy - top} ${cx + w} ${cy + 1} C ${cx + w - 4} ${cy + bot} ${cx - w + 4} ${cy + bot} ${cx - w} ${cy + 1} Z`;
    const iy = cy + (down ? 5 : 2), ir = f.eye === 'tiny' ? 6 : big ? 10 : wet ? 14.5 : 13.5;
    // mí sụp / nheo: một mảng da phủ nửa trên mắt, mép mí nghiêng xuống phía sống mũi khi giận
    const lid = f.eye === 'half' ? { y: cy - top * 0.12, tilt: (f.angry ?? 0) * 6 } : f.eye === 'squint' ? { y: cy - top * 0.3, tilt: 9 } : null;
    const lidIn = lid ? lid.y + lid.tilt : 0, lidOut = lid ? lid.y - lid.tilt * 0.4 : 0;
    const inX = cx - side * (w + 3), outX = cx + side * (w + 3);
    return (
      <g key={side}>
        <defs>
          <clipPath id={ck}><path d={scl} /></clipPath>
          <linearGradient id={`${ck}i`} x1="0" y1="0" x2="0" y2="1"><stop offset="0.35" stopColor="#2c1c16" /><stop offset="1" stopColor="#7a5440" /></linearGradient>
        </defs>
        <path d={scl} fill="#FFFDF8" />
        <g clipPath={`url(#${ck})`}>
          {f.eye === 'tiny' ? <circle cx={cx + look} cy={iy} r={ir} fill="#120c0a" /> : <>
            <circle cx={cx + look} cy={iy} r={ir} fill={`url(#${ck}i)`} />
            <circle cx={cx + look} cy={iy} r={ir * 0.48} fill="#120c0a" />
            <circle cx={cx + look + ir * 0.36} cy={iy - ir * 0.38} r={big ? 3.6 : wet ? 5.4 : 4.4} fill="#fff" />
            <circle cx={cx + look - ir * 0.4} cy={iy + ir * 0.42} r={wet ? 3 : 2} fill="#fff" opacity={0.85} />
            {wet ? <circle cx={cx + look - ir * 0.05} cy={iy - ir * 0.62} r={2.2} fill="#fff" /> : null}
          </>}
          {wet ? <ellipse cx={cx} cy={cy + bot * 0.95} rx={w} ry={6} fill="#BFE3F5" opacity={0.75} /> : null}
          {lid ? <path d={`M ${inX} ${lidIn} L ${outX} ${lidOut} L ${outX} ${cy - top - 8} L ${inX} ${cy - top - 8} Z`} fill={L.skin} /> : null}
          {f.eye === 'squint' ? <path d={`M ${inX} ${cy + bot * 0.55} L ${outX} ${cy + bot * 0.35} L ${outX} ${cy + bot + 8} L ${inX} ${cy + bot + 8} Z`} fill={L.skin} /> : null}
        </g>
        {lid
          ? <path d={`M ${inX + side * 2} ${lidIn} L ${outX - side * 1} ${lidOut}`} stroke={L.line} strokeWidth={5.4} fill="none" strokeLinecap="round" />
          : <path d={`M ${cx - w - 1} ${cy + 2} C ${cx - w + 2} ${cy - top - 2} ${cx + w - 2} ${cy - top - 2} ${cx + w + 1} ${cy}`} stroke={L.line} strokeWidth={5} fill="none" strokeLinecap="round" />}
        {M ? null : <path d={`M ${cx + side * (w - 1)} ${(lid ? lidOut : cy - 1)} l ${side * 7} -6`} stroke={L.line} strokeWidth={4} strokeLinecap="round" />}
        {F && !lid ? <path d={`M ${cx + side * (w - 7)} ${cy - top * 0.72} l ${side * 5} -7`} stroke={L.line} strokeWidth={3.4} strokeLinecap="round" /> : null}
        {down ? <path d={`M ${cx - w * 0.5} ${cy + bot * 0.8} Q ${cx} ${cy + bot * 1.05} ${cx + w * 0.5} ${cy + bot * 0.8}`} stroke={L.line} strokeWidth={2} fill="none" opacity={0.3} /> : null}
        {f.eye === 'squint' ? <path d={`M ${inX} ${cy + bot * 0.55} L ${outX} ${cy + bot * 0.35}`} stroke={L.line} strokeWidth={3} strokeLinecap="round" /> : null}
      </g>
    );
  };
  const brow = (side: number) => {
    const cx = side * 46, inner = cx - side * 16, outer = cx + side * 19;
    const r = (f.raise ?? 0) * 11 + side * (f.skew ?? 0) * 9, an = f.angry ?? 0;
    const iy = -18 - f.sad * 13 + an * 12 - r, oy = -20 + f.sad * 4 - an * 5 - r;
    return <path key={`b${side}`} d={`M ${inner} ${iy + (M ? 3 : 0)} Q ${(inner + outer) / 2} ${Math.min(iy, oy) - (M ? 1 : 4) + (M ? 3 : 0)} ${outer} ${oy + (M ? 3 : 0)}`} stroke={L.line} strokeWidth={M ? 7 : 4} fill="none" strokeLinecap="round" />;
  };
  const mY = G ? 80 : 74;
  const ink = '#5a2828', tongue = '#E8857F';
  const mouth: Record<MouthKind, React.ReactNode> = {
    line: <path d={`M -10 ${mY} Q 0 ${mY + 2} 10 ${mY}`} stroke={L.line} strokeWidth={3.6} fill="none" strokeLinecap="round" />,
    soft: <path d={`M -11 ${mY - 1} Q 0 ${mY + 6} 11 ${mY - 1}`} stroke={L.line} strokeWidth={3.6} fill="none" strokeLinecap="round" />,
    smile: <path d={`M -16 ${mY - 4} Q 0 ${mY + 10} 16 ${mY - 4}`} stroke={L.line} strokeWidth={3.8} fill="none" strokeLinecap="round" />,
    grin: <g><path d={`M -17 ${mY - 4} Q 0 ${mY - 1} 17 ${mY - 4} Q 13 ${mY + 15} 0 ${mY + 15} Q -13 ${mY + 15} -17 ${mY - 4} Z`} fill={ink} stroke={L.line} strokeWidth={3} strokeLinejoin="round" /><path d={`M -9 ${mY + 10} Q 0 ${mY + 4} 9 ${mY + 10} Q 0 ${mY + 15} -9 ${mY + 10} Z`} fill={tongue} /></g>,
    laugh: <g><path d={`M -22 ${mY - 7} Q 0 ${mY - 4} 22 ${mY - 7} Q 18 ${mY + 22} 0 ${mY + 22} Q -18 ${mY + 22} -22 ${mY - 7} Z`} fill={ink} stroke={L.line} strokeWidth={3} strokeLinejoin="round" /><path d={`M -12 ${mY + 15} Q 0 ${mY + 6} 12 ${mY + 15} Q 0 ${mY + 22} -12 ${mY + 15} Z`} fill={tongue} /><path d={`M -15 ${mY - 4} L 15 ${mY - 4}`} stroke="#fff" strokeWidth={4} strokeLinecap="round" /></g>,
    frown: <path d={`M -12 ${mY + 4} Q 0 ${mY - 4} 12 ${mY + 4}`} stroke={L.line} strokeWidth={3.6} fill="none" strokeLinecap="round" />,
    cry: <path d={`M -13 ${mY + 2} Q 0 ${mY - 7} 13 ${mY + 2} Q 9 ${mY + 13} 0 ${mY + 13} Q -9 ${mY + 13} -13 ${mY + 2} Z`} fill={ink} stroke={L.line} strokeWidth={2.6} />,
    o: <ellipse cx={0} cy={mY + 2} rx={7} ry={9} fill={ink} stroke={L.line} strokeWidth={2.6} />,
    smirk: <path d={`M -13 ${mY + 2} Q 0 ${mY + 5} 15 ${mY - 7} M 15 ${mY - 7} l 3 -3`} stroke={L.line} strokeWidth={3.8} fill="none" strokeLinecap="round" />,
    wavy: <path d={`M -15 ${mY + 2} q 5 -6 10 0 q 5 6 10 0 q 5 -6 10 0`} stroke={L.line} strokeWidth={3.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />,
    grit: <g><rect x={-18} y={mY - 6} width={36} height={16} rx={5} fill="#fff" stroke={L.line} strokeWidth={3} /><path d={`M -17 ${mY + 2} L 17 ${mY + 2} M -6 ${mY - 5} L -6 ${mY + 9} M 6 ${mY - 5} L 6 ${mY + 9}`} stroke={L.line} strokeWidth={1.8} /></g>,
    pout: <path d={`M -7 ${mY + 4} Q 0 ${mY - 3} 7 ${mY + 4}`} stroke={L.line} strokeWidth={4.2} fill="none" strokeLinecap="round" />,
    bite: <g><path d={`M -13 ${mY + 3} Q 0 ${mY - 3} 13 ${mY + 3}`} stroke={L.line} strokeWidth={3.6} fill="none" strokeLinecap="round" /><rect x={-6} y={mY - 1} width={12} height={6} rx={1.5} fill="#fff" stroke={L.line} strokeWidth={1.8} /></g>,
  };
  // ký hiệu manga: vẽ trên cùng (đè lên tóc), toạ độ theo tâm đầu
  const fx = f.fx ?? [];
  const fxLayer = fx.length ? (
    <g transform={`translate(${hc.x} ${hc.y})`}>
      {fx.includes('gloom') ? <g stroke="#5B4A7A" strokeWidth={5} strokeLinecap="round" opacity={0.55}>{[-60, -36, -12, 12, 36, 60].map((x, i) => <path key={x} d={`M ${x} ${-112 + (i % 2) * 10} L ${x} ${-34 - (i % 2) * 8}`} />)}</g> : null}
      {fx.includes('vein') ? <g transform="translate(82 -92) rotate(12)" stroke="#E0453A" strokeWidth={6} fill="none" strokeLinecap="round">
        <path d="M -16 -6 Q -6 -6 -6 -16 M 6 -16 Q 6 -6 16 -6 M 16 6 Q 6 6 6 16 M -6 16 Q -6 6 -16 6" /></g> : null}
      {fx.includes('sweat') ? <g transform="translate(-118 -46) rotate(-14)"><path d="M 0 -26 Q 15 -2 13 10 Q 10 24 0 24 Q -10 24 -13 10 Q -15 -2 0 -26 Z" fill="#9FD3F0" stroke="#4F87A8" strokeWidth={2.6} /><ellipse cx={-4} cy={8} rx={3} ry={6} fill="#fff" opacity={0.8} /></g> : null}
      {fx.includes('shock') ? <g stroke={L.line} strokeWidth={5} strokeLinecap="round">{[-150, -125, -100, -80, -55, -30].map((a) => { const r = D(a); return <path key={a} d={`M ${Math.cos(r) * 150} ${-40 + Math.sin(r) * 150} L ${Math.cos(r) * 180} ${-40 + Math.sin(r) * 180}`} />; })}</g> : null}
    </g>
  ) : null;
  // lông mày vẽ đè lên tóc mái (quy ước chibi), để mái không che mất cảm xúc
  const browsLayer = (
    <g transform={`translate(${hc.x} ${hc.y})${G ? ' translate(0 -10)' : ''}`}>{brow(-1)}{brow(1)}</g>
  );
  const face = (
    <g transform={`translate(${hc.x} ${hc.y})`}>
      <ellipse cx={-74} cy={46} rx={26} ry={13} fill="#E58C84" opacity={Math.min(0.9, (L.blush + (f.blush ?? 0)) * (G ? 0.6 : 1))} filter={`url(#${id}soft)`} />
      <ellipse cx={74} cy={46} rx={26} ry={13} fill="#E58C84" opacity={Math.min(0.9, (L.blush + (f.blush ?? 0)) * (G ? 0.6 : 1))} filter={`url(#${id}soft)`} />
      {L.underEye ? [-46, 46].map((cx) => <ellipse key={`u${cx}`} cx={cx} cy={30} rx={19} ry={7} fill="#6e4e66" opacity={L.underEye} filter={`url(#${id}soft)`} />) : null}
      {L.wrinkles ? (
        <g stroke={L.line} strokeWidth={2.2} fill="none" opacity={0.45} strokeLinecap="round">
          <path d="M -76 4 q -8 4 -10 12 M -74 16 q -8 2 -12 8 M 76 4 q 8 4 10 12 M 74 16 q 8 2 12 8" />
          <path d="M -30 48 q -6 16 2 30 M 30 48 q 6 16 -2 30 M -60 32 q 10 6 20 4 M 60 32 q -10 6 -20 4" />
        </g>
      ) : null}
      <g transform={G ? 'translate(0 -10)' : undefined}>
        {[-1, 1].map((s) => <g key={`ew${s}`} transform={G ? `translate(${s * 46} 12) scale(0.86) translate(${-s * 46} -12)` : undefined}>{eye(s)}</g>)}
      </g>
      <path d="M 4 38 Q 13 50 2 55" stroke={L.line} strokeWidth={3.4} fill="none" strokeLinecap="round" />
      {(p.talk ?? 0) > 0.06 ? (() => {
        // miệng nói: mở theo talk, giữ khuôn theo cảm xúc (giận thì vuông, buồn thì trễ)
        const k = p.talk ?? 0, w = 9 + 6 * k, h = 3 + 15 * k, down = f.mouth === 'frown' || f.mouth === 'cry' || f.mouth === 'bite' || f.mouth === 'wavy' ? 3 : 0;
        return (
          <g transform={f.mouth === 'smirk' ? `rotate(-8 0 ${mY})` : undefined}>
            <path d={`M ${-w} ${mY + down} Q 0 ${mY - 3 - down} ${w} ${mY + down} Q ${w * 0.85} ${mY + h} 0 ${mY + h + 1} Q ${-w * 0.85} ${mY + h} ${-w} ${mY + down} Z`} fill={ink} stroke={L.line} strokeWidth={2.6} strokeLinejoin="round" />
            {k > 0.45 ? <ellipse cx={0} cy={mY + h - 3} rx={w * 0.5} ry={2.2 + 2 * k} fill={tongue} /> : null}
            {f.angry && k > 0.3 ? <path d={`M ${-w * 0.7} ${mY + 2} L ${w * 0.7} ${mY + 2}`} stroke="#fff" strokeWidth={3} strokeLinecap="round" /> : null}
          </g>
        );
      })() : mouth[f.mouth]}
      {F && !((p.talk ?? 0) > 0.06) && (f.mouth === 'soft' || f.mouth === 'smile' || f.mouth === 'line') ? <ellipse cx={0} cy={mY + (f.mouth === 'smile' ? 9 : 6)} rx={6} ry={2.4} fill="#E07F7F" opacity={0.6} /> : null}
      {f.tear ? [-46, 46].map((cx) => <path key={`t${cx}`} d={`M ${cx} 22 q -7 26 -1 46 q 9 -14 4 -46 Z`} fill="#A9D6EE" opacity={0.85} />) : null}
    </g>
  );

  // ---------- thân dưới ----------
  const pantsLeg = (s: number, color: string) => M ? <path key={s} d={`M ${s * 30 - 26} ${bY - 8} L ${s * 30 + 26} ${bY - 8} L ${s * 30 + 30} -4 L ${s * 30 - 30} -4 Z`} fill={color} stroke={L.line} strokeWidth={lw} strokeLinejoin="round" /> : <rect key={s} x={s * 26 - 23} y={bY - 8} width={46} height={legH + 4} rx={10} fill={color} stroke={L.line} strokeWidth={lw} />;
  const bareLeg = (s: number) => <rect key={`b${s}`} x={s * 24 - 13} y={bY + 10} width={26} height={legH - 8} rx={11} fill={L.skin} stroke={L.line} strokeWidth={lw} />;
  let legs: React.ReactNode;
  if (L.bottom === 'pants' || L.bottom === 'jeans' || L.bottom === 'jogger') {
    legs = (
      <g>
        {[-1, 1].map((s) => pantsLeg(s, L.bottomColor))}
        {L.bottom === 'jeans' ? [-1, 1].map((s) => (
          <g key={`j${s}`} stroke={L.line} fill="none" strokeLinecap="round">
            <path d={`M ${s * 26 + s * 12} ${bY} L ${s * 26 + s * 10} -14`} strokeWidth={1.8} opacity={0.35} strokeDasharray="5 5" />
            <path d={`M ${s * 26 - 21} -16 L ${s * 26 + 21} -16`} strokeWidth={2.4} opacity={0.6} />
          </g>
        )) : null}
        {L.bottom === 'jogger' ? [-1, 1].map((s) => <rect key={`c${s}`} x={s * 26 - 21} y={-22} width={42} height={12} rx={5} fill={L.topShade} stroke={L.line} strokeWidth={2.4} />) : null}
      </g>
    );
  } else if (L.bottom === 'skirt') {
    const sy = bY - 10, hem = bY + (kid ? 30 : 40), hw = wb / 2 + 16;
    legs = (
      <g>
        {[-1, 1].map((s) => bareLeg(s))}
        <path d={`M ${-wb / 2 + 4} ${sy} L ${wb / 2 - 4} ${sy} L ${hw} ${hem} Q 0 ${hem + 8} ${-hw} ${hem} Z`} fill={L.bottomColor} stroke={L.line} strokeWidth={lw} strokeLinejoin="round" />
        {[-2, -1, 0, 1, 2].map((k) => <path key={k} d={`M ${k * (wb / 6)} ${sy + 4} L ${k * (hw / 3)} ${hem + 2}`} stroke={L.line} strokeWidth={2} opacity={0.35} />)}
      </g>
    );
  } else {
    legs = (
      <g>
        {[-1, 1].map((s) => bareLeg(s))}
        <path d={`M ${-wb / 2 + 4} ${bY - 10} L ${wb / 2 - 4} ${bY - 10} L ${wb / 2 - 2} ${bY + 26} L 6 ${bY + 26} L 0 ${bY + 12} L -6 ${bY + 26} L ${-wb / 2 + 2} ${bY + 26} Z`} fill={L.bottomColor} stroke={L.line} strokeWidth={lw} strokeLinejoin="round" />
      </g>
    );
  }
  const feet = [-1, 1].map((s) =>
    L.feet === 'sneaker' ? (
      <g key={s} transform={F ? `translate(${s * 28} 0) scale(0.84) translate(${-s * 28} 0)` : M && !kid ? `translate(${s * 30} 0) scale(1.08) translate(${-s * 28} 0)` : undefined}>
        <path d={`M ${s * 28 - (kid ? 20 : 25)} -2 Q ${s * 28 - (kid ? 20 : 25)} ${kid ? -18 : -22} ${s * 28} ${kid ? -18 : -22} Q ${s * 28 + (kid ? 22 : 27)} ${kid ? -18 : -22} ${s * 28 + (kid ? 22 : 27)} -2 Z`} fill={L.shoe ?? '#F7F5F0'} stroke={L.line} strokeWidth={lw} strokeLinejoin="round" />
        <path d={`M ${s * 28 - (kid ? 20 : 25)} -6 L ${s * 28 + (kid ? 22 : 27)} -6`} stroke={L.line} strokeWidth={2.4} />
        <path d={`M ${s * 28 - 6} ${kid ? -14 : -17} l 8 0 M ${s * 28 - 4} ${kid ? -10 : -12} l 8 0`} stroke={L.line} strokeWidth={2} opacity={0.6} />
      </g>
    ) : <ellipse key={s} cx={s * 28} cy={-5} rx={kid ? 19 : 24} ry={kid ? 9 : 10} fill={L.feet === 'bare' ? L.skin : '#3a3236'} stroke={L.line} strokeWidth={lw} />);

  const top = (
    <g>
      {OS && (L.top === 'tee' || L.top === 'shirt') ? (
        // viền chung: vẽ nét dày cho cả 3 mảnh rồi phủ màu lên trên, nên chỗ nối vai/tay áo không còn đường kẻ
        <g>
          {[sleeveD(-wt / 2 + 12, arms.l, -1), sleeveD(wt / 2 - 12, arms.r, 1), torsoD].map((d, i) => <path key={`us${i}`} d={d} fill={L.line} stroke={L.line} strokeWidth={lw * 2} strokeLinejoin="round" />)}
          {[sleeveD(-wt / 2 + 12, arms.l, -1), sleeveD(wt / 2 - 12, arms.r, 1)].map((d, i) => <path key={`uf${i}`} d={d} fill={`url(#${id}topU)`} />)}
          <path d={torsoD} fill={`url(#${id}topU)`} />
          {[sleeveGeo(-wt / 2 + 12, arms.l, -1).hem, sleeveGeo(wt / 2 - 12, arms.r, 1).hem].map((d, i) => <path key={`hm${i}`} d={d} stroke={L.line} strokeWidth={2} fill="none" opacity={0.35} strokeLinecap="round" />)}
        </g>
      ) : <path d={torsoD} fill={`url(#${id}top)`} stroke={L.line} strokeWidth={lw} strokeLinejoin="round" />}
      {L.top === 'baba' ? (
        <g>
          <path d={`M -26 ${tY + 2} Q 0 ${tY + 22} 26 ${tY + 2}`} stroke={L.line} strokeWidth={3} fill="none" />
          <path d={`M 0 ${tY + 18} L 0 ${bY - 4}`} stroke={L.line} strokeWidth={2} opacity={0.35} />
          {[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={0} cy={tY + 34 + i * ((torsoH - 60) / 4)} r={4.4} fill={L.button ?? L.topShade} stroke={L.line} strokeWidth={1.8} />)}
          {[-1, 1].map((s) => <rect key={s} x={s * 40 - 22} y={bY - 54} width={44} height={36} rx={7} fill="none" stroke={L.line} strokeWidth={2.6} />)}
        </g>
      ) : L.top === 'tank' ? (
        <path d={`M -30 ${tY + 1} Q 0 ${tY + 34} 30 ${tY + 1}`} fill={L.skin} stroke={L.line} strokeWidth={3} />
      ) : L.top === 'tee' ? (
        <g>
          <path d={`M -24 ${tY + 1} Q 0 ${tY + 18} 24 ${tY + 1}`} fill={L.skin} stroke={L.line} strokeWidth={3} />
          <path d={`M -22 ${tY + 7} Q 0 ${tY + 24} 22 ${tY + 7}`} stroke={L.line} strokeWidth={2} fill="none" opacity={0.4} />
          <g transform={`translate(0 ${tY + torsoH * 0.45})`}>
            <circle r={kid ? 17 : 21} fill={acc} stroke={L.line} strokeWidth={2.4} />
            <path d={`M -8 -3 l 0 1 M 8 -3 l 0 1 M -8 6 Q 0 13 8 6`} stroke={L.line} strokeWidth={2.6} strokeLinecap="round" fill="none" />
          </g>
          {OS ? (
            <g stroke={L.line} fill="none" strokeLinecap="round" strokeWidth={2.2} opacity={0.32}>
              {[-1, 1].map((s) => <path key={s} d={`M ${s * (wt / 2 - 2)} ${tY + 60} Q ${s * (wt / 4)} ${tY + torsoH * 0.42} ${s * 22} ${tY + torsoH * 0.66}`} />)}
              {[-1, 1].map((s) => <path key={`d${s}`} d={`M ${s * 40} ${bY - 34} Q ${s * 44} ${bY - 8} ${s * 42} ${bY + 14}`} />)}
            </g>
          ) : null}
        </g>
      ) : L.top === 'hoodie' ? (
        <g>
          <path d={`M ${-wt / 2 + 14} ${tY + 24} Q ${-wt / 2 + 6} ${tY - 22} 0 ${tY - 20} Q ${wt / 2 - 6} ${tY - 22} ${wt / 2 - 14} ${tY + 24} Q 0 ${tY + 4} ${-wt / 2 + 14} ${tY + 24} Z`} fill={L.topShade} stroke={L.line} strokeWidth={3} strokeLinejoin="round" />
          <path d={`M -14 ${tY + 14} L -16 ${tY + 52} M 14 ${tY + 14} L 16 ${tY + 52}`} stroke={acc} strokeWidth={4} strokeLinecap="round" />
          <circle cx={-16} cy={tY + 54} r={4} fill={acc} /><circle cx={16} cy={tY + 54} r={4} fill={acc} />
          <path d={`M ${-wb / 2 + 28} ${bY - 18} L ${-wb / 2 + 36} ${bY - 56} L ${wb / 2 - 36} ${bY - 56} L ${wb / 2 - 28} ${bY - 18} Z`} fill="none" stroke={L.line} strokeWidth={2.6} strokeLinejoin="round" />
          <path d={`M ${-wb / 2 + 4} ${bY - 12} L ${wb / 2 - 4} ${bY - 12}`} stroke={L.line} strokeWidth={2.2} opacity={0.5} />
        </g>
      ) : L.top === 'cardigan' ? (
        <g>
          <path d={`M -26 ${tY + 1} Q 0 ${tY + 12} 26 ${tY + 1} L 14 ${bY - 2} L -14 ${bY - 2} Z`} fill={L.inner ?? '#FFFDF7'} stroke={L.line} strokeWidth={3} strokeLinejoin="round" />
          <path d={`M -26 ${tY + 1} Q -16 ${tY + 40} -14 ${bY - 2} M 26 ${tY + 1} Q 16 ${tY + 40} 14 ${bY - 2}`} stroke={L.line} strokeWidth={3} fill="none" />
          {[0, 1, 2].map((i) => <circle key={i} cx={-20} cy={tY + 56 + i * 30} r={4} fill={L.button ?? L.topShade} stroke={L.line} strokeWidth={1.6} />)}
          {[-1, 1].map((s) => <rect key={s} x={s * 46 - 17} y={bY - 48} width={34} height={28} rx={6} fill="none" stroke={L.line} strokeWidth={2.4} />)}
          <path d={`M ${-wb / 2 + 4} ${bY - 10} L ${wb / 2 - 4} ${bY - 10}`} stroke={L.line} strokeWidth={2} opacity={0.45} />
        </g>
      ) : L.top === 'uniform' ? (
        <g>
          <path d={`M 0 ${tY + 16} L 0 ${bY - 2}`} stroke={L.line} strokeWidth={2} opacity={0.4} />
          {[0, 1, 2].map((i) => <circle key={i} cx={0} cy={tY + 52 + i * 24} r={3.2} fill="#d8d4cc" stroke={L.line} strokeWidth={1.4} />)}
          <path d={`M -30 ${tY + 1} L -4 ${tY + 22} L -26 ${tY + 28} Z M 30 ${tY + 1} L 4 ${tY + 22} L 26 ${tY + 28} Z`} fill={L.topColor} stroke={L.line} strokeWidth={2.6} strokeLinejoin="round" />
          <path d={`M -10 ${tY + 18} L 10 ${tY + 18} L 4 ${tY + 30} L -4 ${tY + 30} Z`} fill={acc} stroke={L.line} strokeWidth={2.4} strokeLinejoin="round" />
          <path d={`M -4 ${tY + 30} L -18 ${tY + 66} L -6 ${tY + 64} Z M 4 ${tY + 30} L 16 ${tY + 64} L 4 ${tY + 66} Z`} fill={acc} stroke={L.line} strokeWidth={2.4} strokeLinejoin="round" />
        </g>
      ) : L.top === 'floral' ? (
        <g>
          <defs><clipPath id={`${id}fl`}><path d={torsoD} /></clipPath></defs>
          <g clipPath={`url(#${id}fl)`}>
            {Array.from({ length: 40 }, (_, i) => {
              const r = Math.floor(i / 5), c = i % 5;
              const fx = -wb / 2 + 12 + c * 36 + (r % 2) * 18, fy = tY + 12 + r * 24;
              return <g key={i} transform={`translate(${fx} ${fy})`}>{[0, 72, 144, 216, 288].map((r) => <circle key={r} cx={Math.cos(D(r)) * 5} cy={Math.sin(D(r)) * 5} r={3.6} fill={acc} opacity={0.85} />)}<circle r={2.4} fill="#FFF3C4" /></g>;
            })}
          </g>
          <path d={`M -24 ${tY + 2} L 0 ${tY + 24} L 24 ${tY + 2}`} stroke={L.line} strokeWidth={3} fill="none" />
          {[0, 1, 2, 3].map((i) => <circle key={i} cx={0} cy={tY + 40 + i * ((torsoH - 60) / 3)} r={4} fill="#F7F2E6" stroke={L.line} strokeWidth={1.6} />)}
        </g>
      ) : L.top === 'offshoulder' ? (
        <g>
          <path d={`M ${-wt / 2 - 2} ${tY + 30} Q ${-wt / 2 - 2} ${tY - 2} ${-wt / 2 + 26} ${tY - 2} L ${wt / 2 - 26} ${tY - 2} Q ${wt / 2 + 2} ${tY - 2} ${wt / 2 + 2} ${tY + 30} Z`} fill={L.skin} stroke={L.line} strokeWidth={lw} strokeLinejoin="round" />
          <path d={`M ${-wt / 2 - 6} ${tY + 30} Q 0 ${tY + 22} ${wt / 2 + 6} ${tY + 30}`} stroke={L.line} strokeWidth={lw} fill="none" />
          <path d={`M ${-wt / 2 - 6} ${tY + 33} Q 0 ${tY + 25} ${wt / 2 + 6} ${tY + 33} L ${wt / 2 + 6} ${tY + 42} Q 0 ${tY + 34} ${-wt / 2 - 6} ${tY + 42} Z`} fill={L.topColor} stroke={L.line} strokeWidth={2.4} />
          <path d={`M -6 ${tY + 12} Q 0 ${tY + 18} 6 ${tY + 12}`} stroke={L.line} strokeWidth={1.8} fill="none" opacity={0.4} />
        </g>
      ) : L.top === 'shirt' ? (
        <g>
          <path d={`M -8 ${tY + 2} L 0 ${tY + 30} L 8 ${tY + 2} Z`} fill={L.skin} />
          <path d={`M 0 ${tY + 30} L 0 ${bY + (OS ? 12 : -2)}`} stroke={L.line} strokeWidth={2} opacity={0.4} />
          {[0, 1, 2, 3].map((i) => <circle key={i} cx={5} cy={tY + 48 + i * ((torsoH - 60) / 4)} r={3} fill="#E3DED4" stroke={L.line} strokeWidth={1.3} />)}
          <path d={`M -34 ${tY + 1} L -2 ${tY + 30} L -24 ${tY + 34} Z M 34 ${tY + 1} L 2 ${tY + 30} L 24 ${tY + 34} Z`} fill={L.topColor} stroke={L.line} strokeWidth={2.6} strokeLinejoin="round" />
          <rect x={-wt / 2 + 18} y={tY + 46} width={30} height={26} rx={4} fill="none" stroke={L.line} strokeWidth={2} opacity={0.5} />
        </g>
      ) : (
        <path d={`M -24 ${tY + 2} L 0 ${tY + 26} L 24 ${tY + 2}`} stroke={L.line} strokeWidth={3} fill="none" />
      )}
    </g>
  );

  // ---------- thân mảnh / người que ----------
  const thinBody = (() => {
    if (!thin) return null;
    const stick = body === 'stick';
    const sw = stick ? 9 : 14;
    const seg = (d: string, color: string, w: number) => (
      <g>{!stick ? <path d={d} stroke={L.line} strokeWidth={w + lw * 2} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
        <path d={d} stroke={stick ? L.line : color} strokeWidth={w} fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>
    );
    const kneeY = hipY * 0.5;
    const legs = [-1, 1].map((s) => {
      const d = `M ${s * (stick ? 3 : 10)} ${hipY} L ${s * 15} ${kneeY} L ${s * 21} -6`;
      return (
        <g key={`l${s}`}>
          {seg(d, L.bottom === 'shorts' ? L.skin : L.bottomColor, sw)}
          {!stick && L.bottom === 'shorts' ? <path d={`M ${s * 10} ${hipY} L ${s * 13} ${hipY * 0.72}`} stroke={L.bottomColor} strokeWidth={sw + 6} strokeLinecap="round" /> : null}
          <ellipse cx={s * 28} cy={-5} rx={stick ? 13 : 16} ry={stick ? 6 : 7} fill={stick ? L.line : L.feet === 'bare' ? L.skin : '#3a3236'} stroke={L.line} strokeWidth={stick ? 0 : 3} />
        </g>
      );
    });
    const arm = (side: number, ap: ArmPose) => {
      const up = kid ? 50 : 66, lo = kid ? 46 : 60;
      const sx = side * (stick ? 2 : 24), sy = neckY + (stick ? 14 : 18);
      const a1 = D(ap.a * side + side * 10), a2 = D((ap.a + ap.b) * side + side * 10);
      const e = { x: sx + Math.sin(a1) * up, y: sy + Math.cos(a1) * up };
      const h = { x: e.x + Math.sin(a2) * lo, y: e.y + Math.cos(a2) * lo };
      return (
        <g key={`a${side}`}>
          {seg(`M ${sx} ${sy} L ${e.x} ${e.y} L ${h.x} ${h.y}`, sleeve, stick ? sw : 12)}
          <circle cx={h.x} cy={h.y} r={stick ? 9 : 10} fill={stick ? L.line : L.skin} stroke={L.line} strokeWidth={stick ? 0 : 3} />
        </g>
      );
    };
    const torso = stick ? (
      <path d={`M 0 ${hipY} L 0 ${neckY}`} stroke={L.line} strokeWidth={sw} strokeLinecap="round" />
    ) : (
      <g>
        <path d={`M -26 ${neckY + 22} Q -26 ${neckY} -6 ${neckY} L 6 ${neckY} Q 26 ${neckY} 26 ${neckY + 22} L 32 ${hipY + 4} Q 32 ${hipY + 12} 24 ${hipY + 12} L -24 ${hipY + 12} Q -32 ${hipY + 12} -32 ${hipY + 4} Z`} fill={`url(#${id}top)`} stroke={L.line} strokeWidth={lw} strokeLinejoin="round" />
        {L.top === 'baba' ? [0, 1, 2, 3].map((i) => <circle key={i} cx={0} cy={neckY + 26 + i * ((hipY - neckY - 30) / 3.4)} r={3.4} fill={L.button ?? L.topShade} stroke={L.line} strokeWidth={1.5} />) : null}
        {L.top === 'tank' ? <path d={`M -14 ${neckY + 1} Q 0 ${neckY + 18} 14 ${neckY + 1}`} fill={L.skin} stroke={L.line} strokeWidth={2.6} /> : null}
      </g>
    );
    return { legs, back: arm(-1, p.armL ?? { a: 8, b: -6 }), torso, front: arm(1, p.armR ?? { a: 8, b: -6 }) };
  })();

  const headD = G
    ? M ? 'M -120 -20 C -122 -138 122 -138 120 -20 C 120 54 98 106 0 110 C -98 106 -120 54 -120 -20 Z' : 'M -120 -20 C -122 -138 122 -138 120 -20 C 118 60 70 112 0 114 C -70 112 -118 60 -120 -20 Z'
    : M ? 'M -122 -20 C -124 -140 124 -140 122 -20 C 122 44 100 94 0 97 C -100 94 -122 44 -122 -20 Z' : F ? 'M -122 -20 C -124 -140 124 -140 122 -20 C 118 56 66 100 0 101 C -66 100 -118 56 -122 -20 Z' : 'M -122 -20 C -124 -140 124 -140 122 -20 C 120 50 78 98 0 98 C -78 98 -120 50 -122 -20 Z';
  // gió: khối tóc đứng yên, chỉ vài sợi tóc mảnh ở mép lay nhẹ (chủ kênh: "chỉ 1 chút, dạng 1 vài sợi")
  const sway = (n: React.ReactNode) => n;
  // mỗi sợi: [gốc x, gốc y, ngọn x, ngọn y, độ lay] trong toạ độ đầu; ngọn lệch theo gió, mỗi sợi một pha
  const WISPS: Partial<Record<HairStyle, [number, number, number, number, number][]>> = {
    ccurl: [[-30, -119, -50, -142, 1], [140, 30, 152, 94, 0.8], [-140, 48, -151, 112, 0.7]],
    quiff: [[100, -172, 120, -189, 1], [-52, -146, -68, -163, 0.8]],
  };
  const wisps = p.wind !== undefined && !p.back ? (
    <g transform={`translate(${hc.x} ${hc.y})`} stroke={L.line} strokeWidth={2.2} fill="none" strokeLinecap="round" opacity={0.8}>
      {(WISPS[L.hairStyle] ?? []).map(([x0, y0, x1, y1, k], i) => {
        const w = (p.wind ?? 0) * k * (i % 2 ? -0.7 : 1) + Math.sin(i * 2.3) * 0.6;
        const tx = x1 + w * 5, ty = y1 - Math.abs(w) * 1.2;
        const cx = (x0 + tx) / 2 + (y1 - y0) * 0.18 + w * 2, cy = (y0 + ty) / 2 - (x1 - x0) * 0.18;
        return <path key={`w${i}`} d={`M ${x0} ${y0} Q ${cx} ${cy} ${tx} ${ty}`} />;
      })}
    </g>
  ) : null;
  return (
    <g transform={`translate(${p.x} ${p.y}) scale(${(p.flip ? -1 : 1) * p.s} ${p.s})`} opacity={L.ghost ? 1 - L.ghost : 1}>
      <defs>
        {L.hairHi ? <linearGradient id={`${id}hair`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={L.hair} /><stop offset="0.6" stopColor={L.hair} /><stop offset="1" stopColor={L.hairHi} /></linearGradient> : null}
        <filter id={`${id}soft`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={6} /></filter>
        <linearGradient id={`${id}top`} x1="0" x2="1"><stop offset="0.62" stopColor={L.topColor} /><stop offset="1" stopColor={L.topShade} /></linearGradient>
        <linearGradient id={`${id}topU`} gradientUnits="userSpaceOnUse" x1={-wt / 2 - 70} y1={0} x2={wt / 2 + 70} y2={0}><stop offset="0.58" stopColor={L.topColor} /><stop offset="1" stopColor={L.topShade} /></linearGradient>
        <radialGradient id={`${id}skin`} cx="0.42" cy="0.38" r="0.72"><stop offset="0.6" stopColor={L.skin} /><stop offset="1" stopColor={L.skinShade} /></radialGradient>
      </defs>
      <ellipse cx={0} cy={2} rx={thin ? (kid ? 50 : 60) : kid ? 70 : 88} ry={12} fill="#000" opacity={0.28} />
      <g transform={`rotate(${p.tilt ?? 0} 0 ${thin ? hipY : bY})`}>
        <g transform={`rotate(${p.headTilt ?? 0} ${hc.x} ${hc.y + 90}) ${headT}`}>{sway(hairBack)}</g>
        {thinBody ? <>{thinBody.legs}{thinBody.back}{thinBody.torso}{thinBody.front}</> : <>
        {legs}{feet}
        {limb(-wt / 2 + 12, arms.l, -1)}
        {OS ? limb(wt / 2 - 12, arms.r, 1) : null}
        {top}
        {OS ? null : limb(wt / 2 - 12, arms.r, 1)}
        {OS ? <>{foreFront(-wt / 2 + 12, arms.l, -1)}{foreFront(wt / 2 - 12, arms.r, 1)}</> : null}</>}
        <g transform={`rotate(${p.headTilt ?? 0} ${hc.x} ${hc.y + 90}) ${headT}`}>
          <path d={headD} transform={`translate(${hc.x} ${hc.y})`} fill={`url(#${id}skin)`} stroke={L.line} strokeWidth={lw} />
          {p.back ? <>
            <defs><clipPath id={`${id}nape`}><rect x={-200} y={-240} width={400} height={M ? 300 : 340} /></clipPath></defs>
            <path d={headD} transform={`translate(${hc.x} ${hc.y})`} fill={hairFill} stroke={L.line} strokeWidth={lw} clipPath={`url(#${id}nape)`} />
            {sway(hairFront)}
            {sway(hairBack)}
            {sheen}
          </> : <>
          {face}
          {sway(hairFront)}
          {wisps}
          {sheen}
          {browsLayer}
          {fxLayer}</>}
        </g>
      </g>
    </g>
  );
};

/** Lớp chỉnh màu chung phủ cả khung: giảm bão hoà, hạt nhiễu, viền tối. Đặt nhân vật và phông bên trong. */
export const Grade: React.FC<{ w: number; h: number; sat?: number; grain?: number; vig?: number; children: React.ReactNode }> = ({ w, h, sat = 1.0, grain = 0.045, vig = 0.22, children }) => (
  <g>
    <defs>
      <filter id="gradeSat"><feColorMatrix type="saturate" values={String(sat)} /></filter>
      <filter id="gradeGrain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={3} /><feColorMatrix type="saturate" values="0" /></filter>
      <radialGradient id="gradeVig" cx="0.5" cy="0.48" r="0.72"><stop offset="0.5" stopColor="#0b0a0c" stopOpacity={0} /><stop offset="1" stopColor="#0b0a0c" stopOpacity={vig} /></radialGradient>
    </defs>
    <g filter="url(#gradeSat)">{children}</g>
    <rect width={w} height={h} filter="url(#gradeGrain)" opacity={grain} style={{ mixBlendMode: 'overlay' }} />
    <rect width={w} height={h} fill="url(#gradeVig)" />
  </g>
);
