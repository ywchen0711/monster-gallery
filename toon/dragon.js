// The dragon family in cartoon 3D, built from the paintings in the hero style: spiky, sharp-eyed, toothy.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, outline, flat, INK, part, G, eye, arc, slab, smoothShape, hop, waddle, blink } from '../toonkit.js';

// ---- local helpers: marks stuck onto a curved surface (eyes), thin smooth slabs, tapered tubes ----
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _rc = new THREE.Raycaster(), _o = new THREE.Vector3(), _d = new THREE.Vector3();
let _last = 0;
// the depth of the target's skin at (x, y) of frame fr, looking along -z of that frame
function surf(target, fr, x, y) {
  fr.updateWorldMatrix(true, false); target.updateWorldMatrix(true, false);
  _o.set(x, y, 6); fr.localToWorld(_o); _d.set(x, y, -6); fr.localToWorld(_d); _d.sub(_o).normalize();
  _rc.set(_o, _d); const h = _rc.intersectObject(target, false)[0];
  if (!h) return _last;
  _last = fr.worldToLocal(h.point).z; return _last;
}
// a frame turned around y, to stick marks on the side or back
function frame(F, ry = 0) { const g = new THREE.Group(); g.rotation.y = ry; F.add(g); return g; }
// a pivot on the skin at (x, y), for marks that blink or move
function pivot(fr, target, x, y) { const g = new THREE.Group(); g.userData.pivot = 1; g.position.set(x, y, surf(target, fr, x, y)); fr.add(g); return g; }
// a flat mark (outline points in the frame) laid onto the target's skin as a finely cut sheet, so it hugs the curve;
// ol > 0 lays an ink border of that width under it
function sheet(pts, th = 0.03) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), 4);
  const idx = g.index.array, pa = g.attributes.position; let tri = [];
  for (let i = 0; i < idx.length; i += 3) tri.push([0, 1, 2].map((k) => [pa.getX(idx[i + k]), pa.getY(idx[i + k])]));
  for (let pass = 0; pass < 6; pass++) {
    const nx = []; let split = false;
    for (const [a, b, c] of tri) {
      const e = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(b[0] - c[0], b[1] - c[1]), Math.hypot(c[0] - a[0], c[1] - a[1]));
      if (e <= th) { nx.push([a, b, c]); continue; }
      split = true; const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], ab = m(a, b), bc = m(b, c), ca = m(c, a);
      nx.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
    }
    tri = nx; if (!split) break;
  }
  const pos = new Float32Array(tri.length * 9); let o = 0;
  for (const t of tri) for (const p of t) { pos[o++] = p[0]; pos[o++] = p[1]; pos[o++] = 0; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); return out;
}
function grow(pts, w) {   // the outline pushed outward by w
  let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const sg = area > 0 ? 1 : -1;
  return pts.map((p, i) => {
    const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const n = Math.hypot(tx, ty) || 1; tx /= n; ty /= n;
    return [p[0] + ty * w * sg, p[1] - tx * w * sg];
  });
}
function dec(h, target, pts, color, { lift = 0, ol = 0, unlit = true, depth, bevel } = {}) {
  const fr = h.userData.pivot ? h.parent : h, off = h.userData.pivot ? h.position : V(0, 0, 0);
  const lay = (P, col, L) => {
    let g = sheet(P); g = mergeVertices(g);
    const pa = g.attributes.position;
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i); pa.setXYZ(i, x - off.x, y - off.y, surf(target, fr, x, y) + L + 0.006 - off.z); }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, unlit ? flat(col) : toon(col)); h.add(m); return m;
  };
  if (ol) lay(grow(pts, ol === true ? 0.014 : ol >= 0.1 ? 0.016 : ol), INK, lift);
  return lay(pts, color, lift + 0.003);
}
const ell = (rw, rh, ox, oy, n = 36) => { const p = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; p.push([ox + rw * Math.cos(a), oy + rh * Math.sin(a)]); } return p; };
// a polyline thickened into a strip (ink lines, brows)
function strip(pl, w0, w1 = w0) {
  const L = [], R = [];
  for (let i = 0; i < pl.length; i++) {
    const a = pl[Math.max(0, i - 1)], b = pl[Math.min(pl.length - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const n = Math.hypot(tx, ty) || 1; tx /= n; ty /= n;
    const w = (w0 + (w1 - w0) * (i / (pl.length - 1))) / 2;
    L.push([pl[i][0] - ty * w, pl[i][1] + tx * w]); R.push([pl[i][0] + ty * w, pl[i][1] - tx * w]);
  }
  return L.concat(R.reverse());
}
// a sharp hero eye: an almond of white cut flat by a slanting brow line, iris, pupil, glint, and a thick brow
function sharpEye(F, target, x, y, side, o = {}) {
  const { w = 0.14, h = 0.12, slope = 0.7, cut = 0.45, white = '#ffffff', iris = null, irisR = 0.6, pupil = INK, pr = 0.32, lx = -side * 0.25, ly = 0, brow = true, browW = 0.04, glint = true } = o;
  const pv = pivot(F, target, x, y);
  const lineY = (px) => y + h * (cut - slope * ((px - x) * -side) / w);
  const clip = (pts, m = 0) => pts.map(([px, py]) => [px, Math.min(py, lineY(px) - m)]);
  dec(pv, target, clip(ell(w, h, x, y)), white, { depth: 0.02, ol: 0.2 });
  const ix = x + lx * w, iy = y + ly * h;
  if (iris) dec(pv, target, clip(ell(w * irisR, h * irisR * 1.1, ix, iy), 0.006), iris, { lift: 0.026, depth: 0.008 });
  if (pr) dec(pv, target, clip(o.slit ? ell(w * 0.13, h * 0.62, ix, iy) : ell(w * pr, h * pr * 1.15, ix, iy), 0.008), pupil, { lift: 0.036, depth: 0.008 });
  if (glint) dec(pv, target, ell(w * 0.13, w * 0.13, ix - w * 0.16, iy + h * 0.22, 14), '#ffffff', { lift: 0.046, depth: 0.006 });
  if (brow) {
    const pl = []; for (let i = 0; i <= 8; i++) { const px = x - w * 1.1 + (i / 8) * w * 2.2; pl.push([px, lineY(px) + browW * 0.35]); }
    if (side > 0) pl.reverse();   // from the outer end to the inner end, thicker inside
    dec(F, target, strip(pl, browW * 0.5, browW * 1.3), INK, { lift: 0.004, depth: 0.02 });
  }
  return pv;
}
// a thin slab with smoothed normals, so its outline does not break
function slab2(points, depth = 0.04) {
  const sh = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  let g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -depth / 2); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); g.computeVertexNormals();
  return g;
}
function tube(parent, pts, r, color, { r1 = r, seg = 30, ol = 0.02, p = [0, 0, 0] } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map((a) => V(...a)));
  const g = new THREE.TubeGeometry(c, seg, 1, 10), pa = g.attributes.position, v = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    c.getPointAt(i / seg, q); const rr = r + (r1 - r) * (i / seg);
    for (let j = 0; j <= 10; j++) { const k = i * 11 + j; v.fromBufferAttribute(pa, k).sub(q).multiplyScalar(rr).add(q); pa.setXYZ(k, v.x, v.y, v.z); }
  }
  const m = new THREE.Mesh(g, toon(color)); m.position.set(...p); m.castShadow = true; if (ol) outline(m, ol); parent.add(m);
  part(m, G.ball, color, { p: pts[0], s: [r, r, r], ol: 0 });
  return m;
}
// a lumpy ice / rock chunk
function chunk(seed, amt = 0.22) {
  let g = new THREE.IcosahedronGeometry(1, 1); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g);
  const pa = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); v.multiplyScalar(1 + amt * Math.sin(i * 12.9898 + seed * 78.233) * 0.9); pa.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
const flamePts = smoothShape([[-0.09, 0], [0.09, 0], [0.13, 0.16], [0.05, 0.3], [0.13, 0.46], [0.1, 0.62], [0.02, 0.78], [-0.01, 0.6], [-0.08, 0.44], [-0.02, 0.32], [-0.13, 0.16]], 6);
const fib = (n) => { const out = []; for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; out.push([Math.cos(a) * r, y, Math.sin(a) * r]); } return out; };

// ---- dragon parts: a head with jaw, teeth, sharp eyes and horns; legs; wings; spikes ----
// a dragon head facing +z: skull, snout, an opening lower jaw, rows of teeth, sharp eyes (slit pupils), horns
function head(parent, o) {
  const { p = [0, 1, 0.4], r = [0, 0, 0], col, w = 0.2, h = 0.18, l = 0.2, sl = 0.2, sw = 0.62, sh = 0.5, snoutCol = col, jawCol = col,
    eyeCol = '#f2c230', ew = 0.07, eh = 0.05, ex = 0.5, ey = 0.32, slope = 0.9, teeth = 4, mouth = '#5a1a22', horns = [], hornCol = '#efe4c8', toothCol = '#ffffff', nose = true, hornSides = [-1, 1] } = o;
  const g = new THREE.Group(); g.position.set(...p); g.rotation.set(...r); parent.add(g);
  const skull = part(g, G.ball, col, { s: [w, h, l], ol: 0.06 });
  const zc = l * 0.5 + sl * 0.55, b = h * sh, a = w * sw;
  const sn = part(g, G.ball, snoutCol, { p: [0, -h * 0.18, zc], s: [a, b, sl], ol: 0.07 });
  part(g, G.ball, mouth, { p: [0, -h * 0.18 - b * 0.7, zc - sl * 0.08], s: [a * 0.85, b * 0.3, sl * 0.88], ol: 0 });
  const jaw = new THREE.Group(); jaw.position.set(0, -h * 0.3, l * 0.2); g.add(jaw);
  const jz = zc - l * 0.2 - sl * 0.06;
  part(jaw, G.ball, jawCol, { p: [0, -b * 0.75, jz], s: [a * 0.86, b * 0.5, sl * 0.9], ol: 0.07 });
  // teeth round the rim of the snout (pointing down) and the jaw (pointing up)
  for (let i = 0; i < teeth * 2; i++) {
    const f = -1.25 + (2.5 * i) / (teeth * 2 - 1), x = a * 0.93 * Math.sin(f), z = zc + sl * 0.93 * Math.cos(f);
    part(g, G.cone, toothCol, { p: [x, -h * 0.18 - b * 0.62, z], r: [Math.PI, 0, 0], s: [0.017, 0.055, 0.017], ol: 0.3 });
    if (i % 2) part(jaw, G.cone, toothCol, { p: [x * 0.84, -b * 0.42, jz + sl * 0.82 * Math.cos(f)], s: [0.015, 0.045, 0.015], ol: 0.3 });
  }
  if (nose) for (const s of [-1, 1]) part(g, G.ballLo, INK, { p: [s * a * 0.32, -h * 0.18 + b * 0.55, zc + sl * 0.82], s: [0.016, 0.012, 0.01], ol: 0, unlit: true });
  const eyes = [-1, 1].map((s) => sharpEye(g, skull, s * w * ex, h * ey, s, { w: ew, h: eh, slope, cut: 0.5, white: '#ffffff', iris: eyeCol, irisR: 0.8, pr: 0.3, slit: true, lx: -s * 0.15, browW: 0.022 }));
  for (const [pts, rr] of horns) for (const s of hornSides) tube(g, pts.map(([x, y, z]) => [x * s, y, z]), rr, hornCol, { r1: 0.006 });
  return { g, jaw, eyes, skull, sn };
}
// a leg hanging from the hip at p: thigh, shin, foot and claws; the foot reaches the ground when the hip is at len + 0.7r
function leg(parent, p, { len = 0.4, r = 0.075, col, claw = '#f2ead6', toes = 3, thigh = 1.5, foot = col } = {}) {
  const g = new THREE.Group(); g.position.set(...p); parent.add(g);
  part(g, G.ball, col, { s: [r * thigh, r * thigh * 1.15, r * thigh * 1.25], ol: 0.1 });
  part(g, G.cap, col, { p: [0, -len / 2, 0], s: [r * 2, len / 2, r * 2], ol: 0.1 });
  part(g, G.ball, foot, { p: [0, -len, r * 0.6], s: [r * 1.3, r * 0.7, r * 1.7], ol: 0.12 });
  for (let k = 0; k < toes; k++) part(g, G.cone, claw, { p: [(k - (toes - 1) / 2) * r * 0.85, -len - r * 0.2, r * 2.1], r: [Math.PI / 2 + 0.5, 0, 0], s: [r * 0.32, r * 0.9, r * 0.32], ol: 0.2 });
  return g;
}
// a wing at the shoulder: a membrane slab (points for the right wing, x outward) and bones along the edges
function wing(parent, p, side, { pts, col, bone = col, bones = [], ry = 0.35, tilt = 0.15, depth = 0.035, inner = null, innerCol = null } = {}) {
  const g = new THREE.Group(); g.position.set(...p); parent.add(g);
  const k = new THREE.Group(); k.rotation.set(tilt, side * ry, 0); g.add(k);
  part(k, slab2(pts.map(([x, y]) => [x * side, y]), depth), col, { ol: 0.05 });
  if (inner) part(k, slab2(inner.map(([x, y]) => [x * side, y]), depth * 0.5), innerCol, { p: [0, 0, depth * 0.9], ol: 0 });
  for (const bp of bones) tube(k, bp.map(([x, y]) => [x * side, y, 0.01]), 0.028, bone, { r1: 0.01, seg: 16 });
  return g;
}
// cones along a curve, pointing up and back (spines, plates, leaves)
function spines(parent, pts, n, { col, s0 = 0.06, s1 = 0.02, h0 = 0.16, h1 = 0.05, lean = -0.5, t0 = 0, t1 = 1, up = 0, geom = G.cone, flatZ = 1, turn = 0 } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map((a) => V(...a))), out = [];
  for (let i = 0; i < n; i++) {
    const u = t0 + ((t1 - t0) * i) / Math.max(1, n - 1), q = c.getPointAt(u), tg = c.getTangentAt(u), f = i / Math.max(1, n - 1);
    const s = s0 + (s1 - s0) * f, hh = h0 + (h1 - h0) * f;
    const m = part(parent, geom, col, { p: [q.x, q.y + up + hh * 0.35, q.z], s: [s, hh, s * flatZ], ol: 0.12 });
    m.rotation.set(-lean, Math.atan2(tg.x, tg.z) + turn, 0, 'YXZ');
    out.push(m);
  }
  return out;
}
const pointsOf = (pts) => new THREE.CatmullRomCurve3(pts.map((a) => V(...a)));
const flame = (parent, p, k, { r = [0, 0, 0], outer = '#e8702a', mid = '#f6a640', core = '#fbe070' } = {}) => {
  const f = new THREE.Group(); f.position.set(...p); f.rotation.set(...r); f.scale.setScalar(k); parent.add(f);
  part(f, slab2(flamePts, 0.05), outer, { ol: 0.05 });
  part(f, slab2(flamePts.map(([x, y]) => [x * 0.65, y * 0.72 + 0.06]), 0.03), mid, { p: [0, 0, 0.035], ol: 0 });
  part(f, slab2(flamePts.map(([x, y]) => [x * 0.35, y * 0.4 + 0.05]), 0.02), core, { p: [0, 0, 0.055], ol: 0 });
  return f;
};
// trotting legs: diagonal pairs swing together
const trot = (legs, t, moving, rate = 2.2, amp = 0.45) => { const s = moving ? Math.sin(t * Math.PI * rate) : 0; legs.forEach((l, i) => { l.rotation.x = s * amp * ((i === 0 || i === 3) ? 1 : -1); }); return s; };
const jawCycle = (t, every = 3, open = 0.45, base = 0.12) => { const ph = t % every; return base + (ph < 0.6 ? Math.sin((ph / 0.6) * Math.PI) * open : 0); };

const B = {};

B.cinder_drakelet = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const RED = '#c8403a', CREAM = '#ecdcbc', ORANGE = '#ec7a2c';
  part(body, G.ball, RED, { p: [0, 0.6, -0.08], s: [0.3, 0.29, 0.45], ol: 0.06 });
  part(body, G.ball, CREAM, { p: [0, 0.54, 0.1], s: [0.22, 0.23, 0.34], ol: 0.08 });
  tube(body, [[0, 0.7, 0.22], [0, 0.85, 0.36], [0, 0.95, 0.42]], 0.13, RED, { r1: 0.11 });
  const H = head(body, { p: [0, 1.0, 0.48], col: RED, w: 0.2, h: 0.18, l: 0.19, sl: 0.17, eyeCol: '#f6d23a', ew: 0.08, eh: 0.055, ex: 0.55, ey: 0.28, hornCol: CREAM,
    horns: [[[[0.08, 0.12, -0.04], [0.15, 0.38, -0.1], [0.2, 0.6, -0.28], [0.18, 0.72, -0.45]], 0.065], [[[0.15, 0.04, -0.06], [0.3, 0.14, -0.16], [0.4, 0.2, -0.34]], 0.045]] });
  for (const s of [-1, 1]) for (const [y, z, k] of [[-0.02, -0.02, 1], [-0.1, 0.04, 0.8]]) part(H.g, G.cone, '#d84a30', { p: [s * 0.2, y, z], r: [-1.3, 0, -s * 1.1], s: [0.045 * k, 0.18 * k, 0.03], ol: 0.15 });
  // the spiky red mane down the neck and back
  spines(body, [[0, 1.12, 0.38], [0, 1.0, 0.18], [0, 0.88, -0.05], [0, 0.78, -0.35]], 7, { col: '#d84a30', s0: 0.09, s1: 0.05, h0: 0.32, h1: 0.14, lean: -0.7, flatZ: 0.5 });
  const fl = [flame(H.g, [-0.06, 0.15, -0.1], 0.55, { r: [0, 0, 0.2] }), flame(H.g, [0.08, 0.16, -0.12], 0.65, { r: [0, 0, -0.15] })];
  const wPts = smoothShape([[0, 0], [0.2, 0.35], [0.45, 0.7], [0.5, 0.62], [0.42, 0.4], [0.5, 0.28], [0.36, 0.18], [0.36, 0.05], [0.18, 0.02]], 5);
  const wings = [-1, 1].map((s) => wing(body, [s * 0.18, 0.82, -0.12], s, { pts: wPts, col: ORANGE, bone: RED, bones: [[[0, 0], [0.2, 0.35], [0.45, 0.7]], [[0.2, 0.35], [0.42, 0.4]]], ry: 0.5, tilt: -0.1 }));
  const legs = [[-0.19, 0.42, 0.18], [0.19, 0.42, 0.18], [-0.21, 0.42, -0.3], [0.21, 0.42, -0.3]].map((p) => leg(body, p, { len: 0.36, r: 0.075, col: RED }));
  const tail = new THREE.Group(); tail.position.set(0, 0.52, -0.45); body.add(tail);
  tube(tail, [[0, 0, 0], [0.08, -0.15, -0.3], [0.3, -0.25, -0.55], [0.55, -0.15, -0.6], [0.65, 0.05, -0.5]], 0.11, RED, { r1: 0.035 });
  const tf = flame(tail, [0.66, 0.05, -0.5], 0.6, { r: [0, 0.6, -0.3] });
  return { root, update(t, moving) {
    const s = trot(legs, t, moving, 2.4, 0.5); body.position.y = Math.abs(s) * 0.04;
    const f = Math.sin(t * (moving ? 9 : 4)); wings[0].rotation.z = -f * 0.35; wings[1].rotation.z = f * 0.35;
    tail.rotation.y = Math.sin(t * 2.5) * 0.25;
    H.jaw.rotation.x = jawCycle(t, 3.2, 0.4, 0.15);
    fl.forEach((m, i) => { m.scale.y = (i ? 0.65 : 0.55) * (1 + 0.15 * Math.sin(t * 11 + i * 2)); });
    tf.scale.set(0.6, 0.6 * (1 + 0.2 * Math.sin(t * 12)), 0.6);
    blink(t, H.eyes, 3.4, 0.5);
  } };
};

B.tide_serpentling = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TEAL = '#48b0c8', NAVY = '#2c2c74', FIN = '#9adce4', FOAM = '#e6f8fa', WAVE = '#7fd0dc';
  const path = [[0.78, 0.6, -0.42], [0.6, 0.22, -0.25], [0.25, 0.13, -0.45], [-0.3, 0.14, -0.38], [-0.52, 0.16, 0.02], [-0.3, 0.2, 0.38], [0.15, 0.28, 0.36], [0.32, 0.5, 0.02], [0.18, 0.82, -0.2], [-0.12, 1.05, -0.12], [-0.08, 1.24, 0.12], [0, 1.3, 0.26]];
  const sway = new THREE.Group(); body.add(sway);
  tube(sway, path, 0.05, TEAL, { r1: 0.16, seg: 90 });
  tube(sway, path.map(([x, y, z]) => [x * 0.93, y - 0.06, z * 0.93]), 0.04, NAVY, { r1: 0.125, seg: 90, ol: 0 });
  // fins along its back
  const c = pointsOf(path), finPts = smoothShape([[0, 0], [0.14, 0], [0.04, 0.14]], 3);
  for (let i = 0; i < 11; i++) {
    const u = 0.08 + i * 0.075, q = c.getPointAt(u), tg = c.getTangentAt(u), rr = 0.04 + 0.09 * u;
    const m = part(sway, slab2(finPts, 0.02), FIN, { p: [q.x, q.y + rr * 0.8, q.z], s: [0.8 + u, 0.8 + u, 1], ol: 0.1 });
    m.rotation.set(0, Math.atan2(tg.x, tg.z) - Math.PI / 2, 0);
  }
  const tailFin = part(sway, slab2(smoothShape([[0, 0], [0.1, 0.25], [0.02, 0.35], [-0.05, 0.12], [-0.2, 0.25], [-0.12, 0.04]], 5), 0.03), FIN, { p: [0.78, 0.6, -0.42], r: [0, 0.6, -0.4], ol: 0.05 });
  const H = head(sway, { p: [0, 1.32, 0.32], col: TEAL, w: 0.18, h: 0.15, l: 0.18, sl: 0.19, sw: 0.58, eyeCol: '#f0c030', ew: 0.07, eh: 0.045, ex: 0.55, ey: 0.3 });
  // white antlers and frilled fins on the head
  for (const s of [-1, 1]) {
    tube(H.g, [[s * 0.06, 0.1, -0.06], [s * 0.1, 0.3, -0.12], [s * 0.14, 0.48, -0.22]], 0.025, '#f4f6f6', { r1: 0.006 });
    tube(H.g, [[s * 0.1, 0.28, -0.12], [s * 0.2, 0.36, -0.08]], 0.016, '#f4f6f6', { r1: 0.005 });
    part(H.g, slab2([[0, 0.04], [0.12, 0.1], [0.26, 0.16], [0.2, 0.06], [0.3, 0.02], [0.18, -0.03], [0.24, -0.1], [0.08, -0.06]], 0.025), FIN, { p: [s * 0.14, 0.0, -0.1], r: [0, s * -1.1, s * 0.15], s: [s, 1, 1], ol: 0.1 });
  }
  // the splash it rises from
  const splash = new THREE.Group(); body.add(splash);
  const wave = smoothShape([[-0.14, 0], [0.14, 0], [0.1, 0.12], [0.16, 0.26], [0.04, 0.16], [-0.02, 0.3], [-0.08, 0.14], [-0.16, 0.2]], 4);
  const waves = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, r = 0.72 + 0.1 * Math.sin(i * 1.7);
    const m = part(splash, slab2(wave, 0.03), i % 2 ? WAVE : FOAM, { p: [Math.cos(a) * r, 0, Math.sin(a) * r], s: [1.3, 1 + 0.4 * ((i * 7) % 3) / 2, 1.3], ol: 0.05 });
    m.rotation.y = -a + Math.PI / 2; waves.push(m);
  }
  part(splash, slab2(smoothShape(Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2, r = 0.85 + 0.1 * Math.sin(i * 2.3); return [Math.cos(a) * r, Math.sin(a) * r]; }), 4), 0.02), WAVE, { p: [0, 0.02, 0], r: [-Math.PI / 2, 0, 0], ol: 0.05 });
  const drops = [0, 1, 2].map(() => part(root, G.ball, FOAM, { s: [0.04, 0.05, 0.04], ol: 0.15 }));
  return { root, update(t, moving) {
    sway.rotation.y = Math.sin(t * 1.2) * 0.12; sway.rotation.z = Math.sin(t * 1.6) * 0.04;
    sway.position.y = moving ? Math.abs(Math.sin(t * 3)) * 0.06 : Math.sin(t * 1.8) * 0.02;
    H.g.rotation.x = Math.sin(t * 2) * 0.08; H.jaw.rotation.x = jawCycle(t, 3.6, 0.4, 0.12);
    tailFin.rotation.z = -0.4 + Math.sin(t * 4) * 0.3;
    waves.forEach((m, i) => { m.scale.y = 1 + 0.25 * Math.sin(t * 4 + i * 1.3); });
    drops.forEach((m, i) => { const ph = (t * 0.7 + i / 3) % 1, a = i * 2.1; m.position.set(Math.cos(a) * 0.8, 0.1 + Math.sin(ph * Math.PI) * 0.5, Math.sin(a) * 0.8); });
    blink(t, H.eyes, 3.8, 0.9);
  } };
};

B.grove_drake = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GRN = '#6aa850', TAN = '#e2c884', BARK = '#8a5a3a', LEAF = '#86c45a';
  part(body, G.ball, GRN, { p: [0, 0.58, -0.12], s: [0.32, 0.3, 0.55], ol: 0.06 });
  part(body, G.ball, TAN, { p: [0, 0.5, 0.1], s: [0.24, 0.24, 0.42], ol: 0.08 });
  tube(body, [[0, 0.7, 0.25], [0, 0.85, 0.42], [0, 0.92, 0.5]], 0.14, GRN, { r1: 0.12 });
  const H = head(body, { p: [0, 0.98, 0.56], col: GRN, w: 0.19, h: 0.16, l: 0.19, sl: 0.22, sw: 0.58, sh: 0.45, eyeCol: '#e86a5a', ew: 0.065, eh: 0.042, ex: 0.55, ey: 0.3, slope: 1.0 });
  // branching antlers of bark
  for (const s of [-1, 1]) {
    tube(H.g, [[s * 0.08, 0.1, -0.08], [s * 0.22, 0.38, -0.2], [s * 0.36, 0.62, -0.32], [s * 0.42, 0.8, -0.36]], 0.055, BARK, { r1: 0.012 });
    tube(H.g, [[s * 0.2, 0.34, -0.19], [s * 0.14, 0.56, -0.12], [s * 0.12, 0.66, -0.06]], 0.035, BARK, { r1: 0.008 });
    tube(H.g, [[s * 0.33, 0.56, -0.3], [s * 0.5, 0.6, -0.22], [s * 0.6, 0.66, -0.14]], 0.03, BARK, { r1: 0.008 });
  }
  // a mane of leaves behind the head, leaf spines down the back
  const leaf = [[0, 0], [0.06, 0.08], [0.065, 0.18], [0.04, 0.3], [0, 0.42], [-0.04, 0.3], [-0.065, 0.18], [-0.06, 0.08]];
  const mane = [];
  for (let i = 0; i < 9; i++) {
    const a = -1.3 + (2.6 * i) / 8, m = part(H.g, slab2(leaf, 0.02), i % 2 ? LEAF : '#6ab048', { p: [Math.sin(a) * 0.15, 0.1 + Math.cos(a) * 0.06, -0.14], r: [-0.75, Math.sin(a) * 0.3, -a * 0.75], s: [1.2, 1.3, 1], ol: 0.1 });
    mane.push(m);
  }
  spines(body, [[0, 0.88, 0.25], [0, 0.88, -0.1], [0, 0.8, -0.4], [0, 0.66, -0.62]], 7, { col: LEAF, geom: slab2(leaf, 0.02), s0: 1, s1: 0.8, h0: 1, h1: 0.8, lean: -0.6, up: -0.05, turn: Math.PI / 2 });
  for (const [x, y, z] of [[0.3, 0.68, 0.05], [0.31, 0.62, -0.15], [0.29, 0.66, -0.35], [-0.3, 0.68, 0.05], [-0.31, 0.62, -0.15], [-0.29, 0.66, -0.35]]) part(body, G.ballLo, '#d8705a', { p: [x, y, z], s: [0.03, 0.025, 0.05], ol: 0 });
  const legs = [[-0.2, 0.4, 0.22], [0.2, 0.4, 0.22], [-0.22, 0.4, -0.4], [0.22, 0.4, -0.4]].map((p) => leg(body, p, { len: 0.34, r: 0.08, col: GRN, claw: '#5a4a4c', foot: '#c89a6a' }));
  const tail = new THREE.Group(); tail.position.set(0, 0.52, -0.62); body.add(tail);
  tube(tail, [[0, 0, 0], [0.15, -0.12, -0.32], [0.45, -0.2, -0.45], [0.72, -0.12, -0.3], [0.75, 0.05, -0.08]], 0.12, GRN, { r1: 0.03 });
  return { root, update(t, moving) {
    const s = trot(legs, t, moving, 2, 0.45); body.position.y = Math.abs(s) * 0.03;
    tail.rotation.y = Math.sin(t * 2) * 0.2;
    mane.forEach((m, i) => { m.rotation.z = (-1.3 + (2.6 * i) / 8) * -0.75 + Math.sin(t * 3 + i) * 0.08; });
    H.jaw.rotation.x = jawCycle(t, 4, 0.35, 0.1);
    blink(t, H.eyes, 3.6, 1.2);
  } };
};

B.boulder_drake = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const HIDE = '#8c8472', ROCK = '#b47c4c', PALE = '#cdb48a', HORN = '#dcb474';
  part(body, G.ball, HIDE, { p: [0, 0.56, -0.12], s: [0.36, 0.32, 0.55], ol: 0.06 });
  part(body, G.ball, '#b88a5c', { p: [0, 0.46, 0.08], s: [0.27, 0.24, 0.42], ol: 0.08 });
  // rock plates on its back and chest
  for (const [x, y, z, sx, col, i] of [[0, 0.86, -0.32, 0.26, PALE, 1], [-0.22, 0.78, -0.12, 0.2, ROCK, 2], [0.22, 0.78, -0.12, 0.2, ROCK, 3], [0, 0.9, -0.02, 0.2, ROCK, 4], [0, 0.78, -0.6, 0.2, ROCK, 5], [-0.26, 0.7, -0.45, 0.18, PALE, 6], [0.26, 0.7, -0.45, 0.18, PALE, 7]])
    part(body, chunk(i, 0.18), col, { p: [x, y, z], s: [sx, sx * 0.55, sx], ol: 0.08 });
  for (const s of [-1, 1]) part(body, chunk(s + 9, 0.15), ROCK, { p: [s * 0.13, 0.6, 0.36], s: [0.13, 0.15, 0.08], ol: 0.1 });
  tube(body, [[0, 0.72, 0.25], [0, 0.95, 0.32], [0, 1.12, 0.38]], 0.13, HIDE, { r1: 0.1 });
  spines(body, [[0, 1.2, 0.3], [0, 1.02, 0.2], [0, 0.86, 0.12]], 4, { col: HORN, s0: 0.035, s1: 0.03, h0: 0.1, h1: 0.08, lean: -0.8 });
  const H = head(body, { p: [0, 1.2, 0.47], r: [0.15, 0, 0], col: HIDE, w: 0.18, h: 0.16, l: 0.18, sl: 0.18, sw: 0.6, eyeCol: '#e03a2a', ew: 0.065, eh: 0.04, ex: 0.55, ey: 0.32, slope: 1.1, hornCol: HORN,
    horns: [[[[0.1, 0.1, -0.06], [0.2, 0.3, -0.25], [0.22, 0.42, -0.52]], 0.06], [[[0.12, 0.0, 0.05], [0.2, 0.15, 0.08], [0.22, 0.3, 0.02]], 0.035]] });
  for (const s of [-1, 1]) part(H.g, slab2(smoothShape([[0, 0], [0.14, 0.08], [0.18, -0.02], [0.1, -0.06]], 4), 0.025), PALE, { p: [s * 0.16, 0.04, -0.08], r: [0, s * -0.8, s * 0.3], s: [s, 1, 1], ol: 0.1 });
  const legs = [[-0.22, 0.42, 0.2], [0.22, 0.42, 0.2], [-0.24, 0.42, -0.4], [0.24, 0.42, -0.4]].map((p) => leg(body, p, { len: 0.36, r: 0.09, col: HIDE, claw: HORN }));
  const tail = new THREE.Group(); tail.position.set(0, 0.5, -0.62); body.add(tail);
  tube(tail, [[0, 0, 0], [0.05, -0.15, -0.3], [0.2, -0.3, -0.5]], 0.12, HIDE, { r1: 0.04 });
  spines(tail, [[0, 0.08, 0], [0.05, -0.06, -0.3], [0.2, -0.22, -0.48]], 4, { col: HORN, s0: 0.04, s1: 0.025, h0: 0.1, h1: 0.06, lean: -0.8 });
  return { root, update(t, moving) {
    const s = trot(legs, t, moving, 1.8, 0.4); body.position.y = Math.abs(s) * 0.03;
    const ph = t % 4; H.g.rotation.x = 0.15 + (ph < 0.5 ? Math.sin((ph / 0.5) * Math.PI) * 0.35 : 0);
    tail.rotation.y = Math.sin(t * 1.6) * 0.15; H.jaw.rotation.x = 0.12 + Math.sin(t * 1.3) * 0.05;
    blink(t, H.eyes, 3.9, 0.3);
  } };
};

B.steelwing = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const STEEL = '#d2d6da', GOLD = '#d6aa32', DARK = '#46464e';
  const fly = new THREE.Group(); fly.position.y = 0.1; body.add(fly);
  part(fly, G.ball, STEEL, { p: [0, 0.9, 0], s: [0.25, 0.34, 0.24], ol: 0.06 });
  part(fly, slab2([[-0.17, 0.2], [0.17, 0.2], [0.12, -0.05], [0, -0.22], [-0.12, -0.05]], 0.04), GOLD, { p: [0, 0.85, 0.22], r: [-0.1, 0, 0], ol: 0.08 });
  part(fly, slab2([[-0.13, 0.17], [0.13, 0.17], [0.09, -0.02], [0, -0.16], [-0.09, -0.02]], 0.03), STEEL, { p: [0, 0.86, 0.25], r: [-0.1, 0, 0], ol: 0 });
  part(fly, G.ballLo, '#40c8a0', { p: [0, 0.95, 0.29], s: [0.045, 0.06, 0.03], ol: 0.2 });
  for (const s of [-1, 1]) {
    part(fly, G.ball, STEEL, { p: [s * 0.24, 1.08, 0], s: [0.13, 0.11, 0.13], ol: 0.1 });
    for (const k of [0, 1]) part(fly, G.cone, GOLD, { p: [s * (0.3 + k * 0.06), 1.17 - k * 0.04, -0.02], r: [0, 0, -s * (0.6 + k * 0.4)], s: [0.035, 0.16, 0.035], ol: 0.2 });
    const arm = new THREE.Group(); arm.position.set(s * 0.27, 1.0, 0.05); fly.add(arm);
    part(arm, G.cap, STEEL, { p: [s * 0.04, -0.15, 0.05], r: [0.4, 0, s * 0.2], s: [0.12, 0.16, 0.12], ol: 0.12 });
    for (const k of [-1, 0, 1]) part(arm, G.cone, GOLD, { p: [s * 0.08 + k * 0.03, -0.3, 0.16], r: [2.2, 0, 0], s: [0.018, 0.07, 0.018], ol: 0.3 });
  }
  const H = head(fly, { p: [0, 1.34, 0.08], col: STEEL, w: 0.15, h: 0.14, l: 0.15, sl: 0.13, sw: 0.6, eyeCol: '#46d8b8', ew: 0.055, eh: 0.035, ex: 0.55, ey: 0.28, slope: 1.2, teeth: 3 });
  // the spiked crown
  for (const [x, y, z, rz, rx, hh, col] of [[0, 0.17, -0.02, 0, -0.2, 0.3, GOLD], [-0.08, 0.13, -0.04, 0.4, -0.3, 0.22, STEEL], [0.08, 0.13, -0.04, -0.4, -0.3, 0.22, STEEL], [-0.13, 0.06, -0.06, 0.9, -0.3, 0.2, GOLD], [0.13, 0.06, -0.06, -0.9, -0.3, 0.2, GOLD], [0, 0.12, -0.12, 0, -0.9, 0.2, STEEL]])
    part(H.g, G.cone, col, { p: [x, y + hh * 0.4, z], r: [rx, 0, rz], s: [0.035, hh, 0.035], ol: 0.2 });
  // blade wings: three long blades each, gold-edged
  const blade = smoothShape([[0, -0.04], [0.5, 0.0], [0.82, 0.06], [0.5, 0.1], [0, 0.06]], 3);
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group(); w.position.set(s * 0.2, 1.05, -0.15); fly.add(w);
    [[0.85, 1.55], [0.45, 1.6], [0.05, 1.45], [-0.35, 1.2]].forEach(([a, k], i) => {
      const b = new THREE.Group(); b.rotation.set(0, s * 0.35, s * a); w.add(b);
      part(b, slab2(blade.map(([x, y]) => [x * s * k, y * 1.4]), 0.03), STEEL, { ol: 0.05 });
      part(b, slab2(blade.map(([x, y]) => [x * s * k * 0.8 + s * 0.08, y * 0.5 + 0.02]), 0.02), GOLD, { p: [0, 0, 0.025], ol: 0 });
    });
    return w;
  });
  const legs = [-1, 1].map((s) => { const l = leg(fly, [s * 0.14, 0.62, -0.02], { len: 0.42, r: 0.07, col: DARK, claw: GOLD }); part(l, G.ball, STEEL, { p: [0, -0.06, 0.04], s: [0.12, 0.14, 0.13], ol: 0.1 }); return l; });
  const tail = new THREE.Group(); tail.position.set(0, 0.7, -0.18); fly.add(tail);
  tube(tail, [[0, 0, 0], [0.1, -0.25, -0.25], [-0.05, -0.45, -0.5], [-0.35, -0.5, -0.55]], 0.08, DARK, { r1: 0.02 });
  part(tail, slab2([[0, 0.1], [0.22, 0], [0, -0.1], [0.05, 0]], 0.03), '#5a5a64', { p: [-0.36, -0.5, -0.55], r: [Math.PI / 2, 0, Math.PI], ol: 0.08 });
  return { root, update(t, moving) {
    fly.position.y = 0.1 + Math.sin(t * 2.2) * 0.06;
    const f = Math.sin(t * (moving ? 6 : 3)); wings[0].rotation.z = -f * 0.22; wings[1].rotation.z = f * 0.22;
    legs[0].rotation.x = 0.2 + Math.sin(t * 2.2) * 0.1; legs[1].rotation.x = 0.2 - Math.sin(t * 2.2) * 0.1;
    fly.rotation.x = moving ? 0.12 : 0; tail.rotation.y = Math.sin(t * 1.8) * 0.25;
    H.jaw.rotation.x = jawCycle(t, 4, 0.3, 0.08);
    blink(t, H.eyes, 3.5, 0.7);
  } };
};

B.gale_wyrm = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const WHITE = '#eef3f3', TEAL = '#3ab8b0', NAVY = '#36407a', CLAW = '#26306a';
  const fly = new THREE.Group(); fly.position.y = 0.15; body.add(fly);
  part(fly, G.ball, WHITE, { p: [0, 0.82, -0.02], s: [0.28, 0.28, 0.4], ol: 0.06 });
  tube(fly, [[0, 0.9, 0.2], [0, 1.08, 0.3], [0, 1.18, 0.34]], 0.13, WHITE, { r1: 0.11 });
  const H = head(fly, { p: [0, 1.22, 0.4], col: WHITE, w: 0.16, h: 0.15, l: 0.16, sl: 0.15, sw: 0.5, sh: 0.45, eyeCol: '#2cc4b4', ew: 0.06, eh: 0.04, ex: 0.55, ey: 0.3, slope: 1.1, teeth: 3 });
  // the feather crest swept back from the head
  const feather = smoothShape([[0, 0], [0.05, 0.1], [0.04, 0.3], [0, 0.4], [-0.04, 0.3], [-0.05, 0.1]], 4);
  for (let i = 0; i < 9; i++) { const a = -1.2 + (2.4 * i) / 8; part(H.g, slab2(feather, 0.02), i % 3 === 1 ? '#d8e8ea' : WHITE, { p: [Math.sin(a) * 0.12, 0.08 + Math.cos(a) * 0.06, -0.1], r: [-1.1 + Math.abs(a) * 0.2, 0, -a * 0.8], s: [1.1, 1.2 - Math.abs(a) * 0.2, 1], ol: 0.1 }); }
  // feathered wings
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group(); w.position.set(s * 0.2, 1.0, -0.1); fly.add(w);
    for (let i = 0; i < 5; i++) { const b = new THREE.Group(); b.rotation.set(0, s * 0.5, s * (1.0 - i * 0.28)); w.add(b); part(b, slab2(feather.map(([x, y]) => [y * s * (2.7 - i * 0.25), x * 2]), 0.025), i % 2 ? '#dfeaec' : WHITE, { ol: 0.05 }); }
    return w;
  });
  for (const s of [-1, 1]) { const a = leg(fly, [s * 0.18, 0.72, 0.18], { len: 0.2, r: 0.06, col: WHITE, claw: CLAW }); a.rotation.x = -0.6; }
  for (const s of [-1, 1]) { const a = leg(fly, [s * 0.2, 0.66, -0.25], { len: 0.24, r: 0.07, col: WHITE, claw: CLAW }); a.rotation.x = 0.4; }
  // the long tail curling round under it, with a navy underside and a feather tuft
  const tail = new THREE.Group(); tail.position.set(0, 0.75, -0.38); fly.add(tail);
  const tp = [[0, 0, 0], [0.35, -0.2, -0.25], [0.62, -0.42, 0.05], [0.42, -0.55, 0.45], [-0.1, -0.6, 0.55], [-0.5, -0.55, 0.3]];
  tube(tail, tp, 0.12, WHITE, { r1: 0.035, seg: 50 });
  tube(tail, tp.map(([x, y, z]) => [x * 0.97, y - 0.04, z * 0.97]), 0.09, NAVY, { r1: 0.025, seg: 50, ol: 0 });
  for (let i = 0; i < 4; i++) part(tail, slab2(feather, 0.02), WHITE, { p: [-0.5, -0.55, 0.3], r: [Math.PI / 2, 0, 1.2 + i * 0.35], s: [1, 1.1, 1], ol: 0.1 });
  // wind ribbons swirling round it
  const winds = new THREE.Group(); winds.position.y = 0.85; body.add(winds);
  for (let k = 0; k < 3; k++) {
    const pts = []; for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI * 0.8 + k * 2.1, r = 0.95 + 0.1 * k; pts.push([Math.cos(a) * r, (i / 20 - 0.5) * 0.3 + (k - 1) * 0.4, Math.sin(a) * r]); }
    tube(winds, pts, 0.02, TEAL, { r1: 0.005, seg: 30 });
  }
  return { root, update(t, moving) {
    fly.position.y = 0.15 + Math.sin(t * 2) * 0.07;
    const f = Math.sin(t * (moving ? 7 : 3.5)); wings[0].rotation.z = -f * 0.3; wings[1].rotation.z = f * 0.3;
    tail.rotation.y = Math.sin(t * 1.5) * 0.15; tail.rotation.x = Math.sin(t * 2) * 0.05;
    winds.rotation.y = t * 1.2; H.jaw.rotation.x = jawCycle(t, 4.2, 0.3, 0.08);
    blink(t, H.eyes, 3.3, 0.2);
  } };
};

B.blaze_wyvern = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const RED = '#c8402a', CREAM = '#f2e2ba', FIRE = '#f08e2a', GLOW = '#f8c04a';
  const torso = new THREE.Group(); torso.position.set(0, 0.82, 0); torso.rotation.x = 0.25; body.add(torso);
  part(torso, G.ball, RED, { s: [0.22, 0.28, 0.26], ol: 0.06 });
  part(torso, G.ball, CREAM, { p: [0, 0.02, 0.1], s: [0.15, 0.22, 0.18], ol: 0.08 });
  tube(body, [[0, 0.98, 0.08], [0, 1.18, 0.16], [0, 1.36, 0.22]], 0.1, RED, { r1: 0.085 });
  tube(body, [[0, 0.96, 0.15], [0, 1.16, 0.23], [0, 1.32, 0.28]], 0.07, CREAM, { r1: 0.06, ol: 0 });
  const H = head(body, { p: [0, 1.45, 0.3], r: [-0.45, 0, 0], col: RED, w: 0.15, h: 0.13, l: 0.15, sl: 0.18, sw: 0.55, eyeCol: '#f8d040', ew: 0.055, eh: 0.036, ex: 0.55, ey: 0.32, slope: 1.1, mouth: '#c84a5a', hornCol: '#e8a040',
    horns: [[[[0.07, 0.08, -0.05], [0.12, 0.2, -0.2], [0.14, 0.3, -0.4]], 0.04]] });
  spines(body, [[0, 1.5, 0.15], [0, 1.25, 0.08], [0, 1.0, -0.12]], 5, { col: '#d85a30', s0: 0.04, s1: 0.03, h0: 0.12, h1: 0.08, lean: -0.8 });
  // ragged burning wings
  const wPts = [[0, 0], [0.1, 0.3], [0.3, 0.75], [0.36, 0.95], [0.42, 0.7], [0.58, 0.78], [0.62, 0.55], [0.82, 0.62], [0.78, 0.38], [0.95, 0.35], [0.8, 0.18], [0.85, 0.02], [0.66, 0.08], [0.6, -0.15], [0.48, 0.02], [0.4, -0.25], [0.3, -0.02], [0.18, -0.12]];
  const inner = wPts.map(([x, y]) => [x * 0.72 + 0.06, y * 0.72 + 0.06]);
  const wings = [-1, 1].map((s) => wing(body, [s * 0.16, 1.02, -0.08], s, { pts: wPts, col: FIRE, inner, innerCol: GLOW, bone: RED, bones: [[[0, 0], [0.1, 0.3], [0.3, 0.75], [0.36, 0.95]], [[0.1, 0.3], [0.58, 0.78]], [[0.1, 0.3], [0.82, 0.62]]], ry: 0.45, tilt: -0.2 }));
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.15, 0.72, -0.02); body.add(l);
    part(l, G.ball, RED, { s: [0.11, 0.15, 0.13], ol: 0.1 });
    part(l, G.cap, RED, { p: [0, -0.22, 0.06], r: [-0.3, 0, 0], s: [0.1, 0.18, 0.1], ol: 0.12 });
    part(l, G.cap, RED, { p: [0, -0.5, 0.02], r: [0.3, 0, 0], s: [0.08, 0.16, 0.08], ol: 0.12 });
    part(l, G.ball, RED, { p: [0, -0.68, 0.06], s: [0.07, 0.04, 0.1], ol: 0.12 });
    for (const k of [-1, 0, 1]) part(l, G.cone, CREAM, { p: [k * 0.04, -0.69, 0.16], r: [Math.PI / 2 + 0.4, 0, 0], s: [0.02, 0.07, 0.02], ol: 0.3 });
    return l;
  });
  const tail = new THREE.Group(); tail.position.set(0, 0.72, -0.2); body.add(tail);
  tube(tail, [[0, 0, 0], [0.05, -0.3, -0.25], [0.35, -0.6, -0.35], [0.7, -0.66, -0.15], [0.95, -0.6, 0.2]], 0.09, RED, { r1: 0.02, seg: 40 });
  part(tail, slab2([[0, 0.08], [0.2, 0], [0, -0.08], [0.04, 0]], 0.025), '#d85a30', { p: [0.95, -0.6, 0.2], r: [Math.PI / 2, 0, -0.9], ol: 0.08 });
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2) : 0;
    legs[0].rotation.x = s * 0.45; legs[1].rotation.x = -s * 0.45; body.position.y = Math.abs(s) * 0.04;
    const f = Math.sin(t * (moving ? 7 : 3.5)); wings[0].rotation.z = -f * 0.3; wings[1].rotation.z = f * 0.3;
    wings.forEach((w, i) => { w.scale.y = 1 + 0.05 * Math.sin(t * 13 + i); });
    tail.rotation.y = Math.sin(t * 2.2) * 0.2;
    const roar = t % 4; H.jaw.rotation.x = 0.25 + (roar < 1.2 ? Math.sin((roar / 1.2) * Math.PI) * 0.45 : 0); H.g.rotation.x = -0.45 - (roar < 1.2 ? Math.sin((roar / 1.2) * Math.PI) * 0.2 : 0);
    blink(t, H.eyes, 3.2, 1.4);
  } };
};

B.frost_drake = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BLUE = '#7ab8d2', BELLY = '#e8f0f4', ICE = '#c4eaf4', CLAW = '#eef4f8';
  const torso = new THREE.Group(); torso.position.set(0, 0.8, 0); torso.rotation.x = 0.35; body.add(torso);
  part(torso, G.ball, BLUE, { s: [0.32, 0.36, 0.28], ol: 0.06 });
  part(torso, G.ball, BELLY, { p: [0, -0.04, 0.14], s: [0.21, 0.3, 0.17], ol: 0.08 });
  const H = head(body, { p: [0, 1.17, 0.36], r: [0.25, 0, 0], col: BLUE, w: 0.17, h: 0.15, l: 0.16, sl: 0.17, sw: 0.6, eyeCol: '#f0f6ff', ew: 0.06, eh: 0.036, ex: 0.55, ey: 0.32, slope: 1.2, toothCol: CLAW });
  // ice spikes: a crown on the head and a ridge down the back and tail
  for (const [x, y, z, rx, rz, hh] of [[0, 0.16, -0.05, -0.5, 0, 0.32], [-0.08, 0.13, -0.08, -0.6, 0.35, 0.26], [0.08, 0.13, -0.08, -0.6, -0.35, 0.26], [-0.14, 0.05, -0.08, -0.4, 0.9, 0.2], [0.14, 0.05, -0.08, -0.4, -0.9, 0.2], [0, 0.1, -0.16, -1.1, 0, 0.22]])
    part(H.g, G.cone, ICE, { p: [x, y + hh * 0.35, z], r: [rx, 0, rz], s: [0.04, hh, 0.04], ol: 0.15 });
  spines(body, [[0, 1.16, 0.1], [0, 1.08, -0.1], [0, 0.88, -0.25], [0, 0.65, -0.32]], 6, { col: ICE, s0: 0.07, s1: 0.05, h0: 0.3, h1: 0.16, lean: -0.6 });
  for (const s of [-1, 1]) spines(body, [[s * 0.18, 1.08, 0.0], [s * 0.24, 0.92, -0.18]], 2, { col: ICE, s0: 0.05, s1: 0.04, h0: 0.18, h1: 0.14, lean: -0.6 });
  // big clawed arms
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.3, 0.98, 0.12); body.add(a);
    part(a, G.ball, BLUE, { s: [0.13, 0.13, 0.13], ol: 0.1 });
    part(a, G.cap, BLUE, { p: [s * 0.06, -0.2, 0.08], r: [0.4, 0, s * 0.15], s: [0.13, 0.2, 0.13], ol: 0.1 });
    part(a, G.cap, BLUE, { p: [s * 0.1, -0.42, 0.2], r: [-0.3, 0, 0], s: [0.1, 0.16, 0.1], ol: 0.12 });
    for (const k of [-1, 0, 1]) part(a, G.cone, CLAW, { p: [s * 0.1 + k * 0.045, -0.58, 0.26], r: [Math.PI - 0.4, 0, 0], s: [0.025, 0.09, 0.025], ol: 0.2 });
    return a;
  });
  const legs = [-1, 1].map((s) => { const l = leg(body, [s * 0.22, 0.5, -0.02], { len: 0.36, r: 0.1, col: BLUE, claw: CLAW, thigh: 1.7 }); return l; });
  const tail = new THREE.Group(); tail.position.set(0, 0.55, -0.25); body.add(tail);
  const tp = [[0, 0, 0], [0.08, -0.2, -0.35], [0.35, -0.12, -0.65], [0.55, 0.25, -0.75], [0.6, 0.6, -0.7]];
  tube(tail, tp, 0.15, BLUE, { r1: 0.02, seg: 40 });
  spines(tail, tp, 5, { col: ICE, s0: 0.05, s1: 0.025, h0: 0.15, h1: 0.07, lean: -0.6, t0: 0.15, t1: 0.85, up: 0.05 });
  const breath = [0, 1, 2].map(() => part(root, G.ballLo, '#f4fbff', { s: [0.05, 0.05, 0.05], ol: 0.15 }));
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 1.8) : 0;
    legs[0].rotation.x = s * 0.4; legs[1].rotation.x = -s * 0.4; body.position.y = Math.abs(s) * 0.04;
    arms[0].rotation.x = -s * 0.3 + Math.sin(t * 1.5) * 0.04; arms[1].rotation.x = s * 0.3 - Math.sin(t * 1.5) * 0.04;
    tail.rotation.y = Math.sin(t * 1.8) * 0.2;
    const ph = t % 3.5; H.jaw.rotation.x = ph < 1.4 ? 0.35 : 0.1;
    breath.forEach((m, i) => { const q = ph - i * 0.15; m.visible = q > 0 && q < 1.0; if (m.visible) { m.position.set(Math.sin(q * 7 + i) * 0.06, 1.12 + q * 0.05, 0.8 + q * 0.45); m.scale.setScalar(0.02 + q * 0.035); } });
    blink(t, H.eyes, 3.7, 0.4);
  } };
};

B.dune_lizard = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const SAND = '#c9b274', SPIKE = '#c88444', CREAM = '#f2e2b4';
  part(body, G.ball, SAND, { p: [0, 0.44, -0.12], s: [0.32, 0.24, 0.52], ol: 0.06 });
  part(body, G.ball, CREAM, { p: [0, 0.38, 0.05], s: [0.25, 0.18, 0.42], ol: 0.08 });
  tube(body, [[0, 0.5, 0.25], [0, 0.7, 0.38], [0, 0.85, 0.44]], 0.12, SAND, { r1: 0.1 });
  tube(body, [[0, 0.46, 0.33], [0, 0.66, 0.46], [0, 0.8, 0.5]], 0.085, CREAM, { r1: 0.07, ol: 0 });
  const H = head(body, { p: [0, 0.92, 0.5], col: SAND, w: 0.16, h: 0.14, l: 0.16, sl: 0.22, sw: 0.5, sh: 0.45, eyeCol: '#f2c430', ew: 0.06, eh: 0.036, ex: 0.55, ey: 0.32, slope: 1.2, mouth: '#c8506a', hornCol: SPIKE,
    horns: [[[[0.05, 0.1, -0.04], [0.09, 0.28, -0.14], [0.1, 0.42, -0.28]], 0.035]] });
  // the great neck frill: a spiked fan behind the head
  const frill = new THREE.Group(); frill.position.set(0, 0.92, 0.38); frill.rotation.x = -0.25; body.add(frill);
  const fan = []; for (let i = 0; i <= 14; i++) { const a = -Math.PI * 0.9 + (Math.PI * 1.8 * i) / 14, r = i % 2 ? 0.34 : 0.46; fan.push([Math.sin(a) * r, Math.cos(a) * r * 0.9]); }
  part(frill, slab2(fan, 0.03), SAND, { ol: 0.05 });
  part(frill, slab2(fan.map(([x, y]) => [x * 0.6, y * 0.6]), 0.02), '#dcc490', { p: [0, 0, 0.03], ol: 0 });
  for (let i = 0; i <= 14; i += 2) { const a = -Math.PI * 0.9 + (Math.PI * 1.8 * i) / 14; part(frill, G.cone, SPIKE, { p: [Math.sin(a) * 0.48, Math.cos(a) * 0.43, 0], r: [0, 0, -a], s: [0.035, 0.14, 0.02], ol: 0.2 }); }
  spines(body, [[0, 0.66, 0.1], [0, 0.68, -0.15], [0, 0.6, -0.45], [0, 0.5, -0.62]], 6, { col: SPIKE, s0: 0.07, s1: 0.04, h0: 0.24, h1: 0.12, lean: -0.5 });
  const legs = [[-0.24, 0.3, 0.2], [0.24, 0.3, 0.2], [-0.26, 0.3, -0.42], [0.26, 0.3, -0.42]].map((p) => { const l = leg(body, p, { len: 0.25, r: 0.07, col: SAND, claw: SPIKE }); return l; });
  const tail = new THREE.Group(); tail.position.set(0, 0.42, -0.6); body.add(tail);
  tube(tail, [[0, 0, 0], [0.12, -0.08, -0.32], [0.35, 0.05, -0.55], [0.5, 0.35, -0.55], [0.48, 0.55, -0.4]], 0.11, SAND, { r1: 0.025, seg: 40 });
  return { root, update(t, moving) {
    const s = trot(legs, t, moving, 2.8, 0.5); body.position.y = Math.abs(s) * 0.03; body.rotation.y = s * 0.06;
    const ph = t % 5, open = ph < 1.5 ? Math.sin((ph / 1.5) * Math.PI) : 0;
    frill.scale.set(0.75 + open * 0.35, 0.75 + open * 0.35, 1);
    H.jaw.rotation.x = 0.2 + open * 0.3; tail.rotation.y = Math.sin(t * 2.2) * 0.2;
    blink(t, H.eyes, 3.2, 1.8);
  } };
};

B.goldscale = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GOLD = '#dcaa34', DEEP = '#b07e22', PALE = '#f2d484';
  const fly = new THREE.Group(); body.add(fly);
  const path = [[-0.55, 0.22, 0.35], [-0.1, 0.18, 0.5], [0.42, 0.26, 0.28], [0.6, 0.48, -0.18], [0.22, 0.64, -0.42], [-0.32, 0.78, -0.28], [-0.42, 1.0, 0.02], [-0.18, 1.18, 0.14], [0, 1.3, 0.2]];
  tube(fly, path, 0.04, GOLD, { r1: 0.16, seg: 80 });
  tube(fly, path.map(([x, y, z]) => [x * 0.95, y - 0.06, z * 0.95 + 0.02]), 0.03, PALE, { r1: 0.125, seg: 80, ol: 0 });
  spines(fly, path, 12, { col: DEEP, s0: 0.035, s1: 0.07, h0: 0.1, h1: 0.2, lean: -0.6, t0: 0.08, t1: 0.92, up: 0.08, flatZ: 0.5 });
  part(fly, G.ball, '#3c4cb4', { p: [-0.6, 0.22, 0.36], s: [0.08, 0.08, 0.08], ol: 0.15 });
  for (const s of [-1, 1]) part(fly, G.cone, GOLD, { p: [-0.6, 0.22 + s * 0.08, 0.36], r: [0, 0, s > 0 ? 0 : Math.PI], s: [0.03, 0.1, 0.03], ol: 0.2 });
  const H = head(fly, { p: [0, 1.38, 0.28], col: GOLD, w: 0.16, h: 0.14, l: 0.16, sl: 0.16, sw: 0.56, eyeCol: '#f2f0f8', ew: 0.06, eh: 0.036, ex: 0.55, ey: 0.32, slope: 1.1, hornCol: PALE,
    horns: [[[[0.07, 0.1, -0.06], [0.14, 0.3, -0.15], [0.18, 0.45, -0.32]], 0.035]] });
  // a mane of gold spikes and long whiskers
  for (let i = 0; i < 7; i++) { const a = -1.2 + (2.4 * i) / 6; part(H.g, G.cone, i % 2 ? DEEP : GOLD, { p: [Math.sin(a) * 0.15, 0.04 + Math.cos(a) * 0.08, -0.12], r: [-1.0, 0, -a * 1.1], s: [0.05, 0.34, 0.03], ol: 0.15 }); }
  const whisk = [-1, 1].map((s) => { const w = new THREE.Group(); w.position.set(s * 0.08, -0.04, 0.3); H.g.add(w); tube(w, [[0, 0, 0], [s * 0.15, -0.02, 0.05], [s * 0.35, -0.08, 0.0], [s * 0.5, -0.2, -0.1]], 0.012, '#f4f0e4', { r1: 0.004, ol: 0.015 }); return w; });
  // the pearl, held in a claw
  const arm = new THREE.Group(); arm.position.set(0.0, 1.05, 0.2); fly.add(arm);
  tube(arm, [[0, 0, 0], [0.05, -0.05, 0.15], [0.05, -0.1, 0.28]], 0.05, GOLD, { r1: 0.04 });
  const pearl = part(arm, G.ball, '#f4f2fa', { p: [0.05, -0.12, 0.4], s: [0.1, 0.1, 0.1], ol: 0.1 });
  part(pearl, G.ballLo, '#ffffff', { p: [-0.35, 0.4, 0.6], s: [0.3, 0.3, 0.2], ol: 0, unlit: true });
  for (const [a, b] of [[0.4, 0], [-0.4, 0], [0, 0.5]]) part(arm, G.cone, PALE, { p: [0.05 + a * 0.18, -0.12 + 0.1 + b * 0.05, 0.36], r: [0.4, 0, -a * 2], s: [0.02, 0.07, 0.02], ol: 0.25 });
  for (const [x, y, z] of [[0.5, 0.33, 0.12], [-0.38, 0.85, -0.18], [0.2, 0.2, 0.42]]) { const l = leg(fly, [x, y, z], { len: 0.14, r: 0.045, col: GOLD, claw: PALE }); l.rotation.x = 0.3; }
  return { root, update(t, moving) {
    fly.position.y = Math.sin(t * 1.8) * 0.05 + (moving ? 0.05 : 0);
    fly.rotation.y = Math.sin(t * 1.1) * 0.1; fly.rotation.z = Math.sin(t * 1.4) * 0.03;
    whisk.forEach((w, i) => { w.rotation.z = Math.sin(t * 2.5 + i) * 0.2; w.rotation.y = Math.sin(t * 1.7 + i) * 0.2; });
    pearl.rotation.y = t * 2; H.jaw.rotation.x = jawCycle(t, 4, 0.25, 0.1);
    blink(t, H.eyes, 3.6, 0.6);
  } };
};

B.thornwyrm = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GRN = '#5c9c48', LEAF = '#7cbc5a', VINE = '#8a3a42', HORN = '#cca462', CHEST = '#56505a';
  const torso = new THREE.Group(); torso.position.set(0, 0.85, 0); torso.rotation.x = 0.3; body.add(torso);
  part(torso, G.ball, GRN, { s: [0.26, 0.33, 0.25], ol: 0.06 });
  part(torso, G.ball, CHEST, { p: [0, 0.02, 0.12], s: [0.16, 0.24, 0.16], ol: 0.08 });
  const H = head(body, { p: [0, 1.3, 0.26], r: [0.2, 0, 0], col: GRN, w: 0.16, h: 0.14, l: 0.16, sl: 0.18, sw: 0.55, sh: 0.45, eyeCol: '#f2c430', ew: 0.06, eh: 0.036, ex: 0.55, ey: 0.32, slope: 1.2, hornCol: HORN,
    horns: [[[[0.08, 0.06, -0.08], [0.2, 0.16, -0.22], [0.32, 0.22, -0.36]], 0.04]] });
  const leaf = [[0, 0], [0.07, 0.08], [0.075, 0.18], [0.045, 0.3], [0, 0.42], [-0.045, 0.3], [-0.075, 0.18], [-0.07, 0.08]];
  for (let i = 0; i < 5; i++) { const a = -0.9 + (1.8 * i) / 4; part(H.g, slab2(leaf, 0.02), i % 2 ? LEAF : GRN, { p: [Math.sin(a) * 0.1, 0.1, -0.1], r: [-0.9, 0, -a * 0.8], s: [0.9, 1.2 - Math.abs(a) * 0.3, 1], ol: 0.1 }); }
  // vines wound round the body and trailing out, with leaves and poison flowers
  const vines = new THREE.Group(); body.add(vines);
  const vineA = [[-0.25, 1.05, 0.15], [0.2, 0.95, 0.24], [0.26, 0.72, 0.0], [-0.24, 0.62, 0.15], [-0.6, 0.75, 0.1], [-0.8, 1.0, -0.05], [-0.7, 1.2, -0.1]];
  const vineB = [[0.22, 1.05, 0.0], [-0.2, 0.85, 0.22], [0.15, 0.55, 0.2], [0.5, 0.5, 0.0], [0.75, 0.7, -0.15], [0.85, 0.98, -0.1]];
  for (const vp of [vineA, vineB]) {
    tube(vines, vp, 0.035, VINE, { r1: 0.02, seg: 40 });
    const c = pointsOf(vp);
    for (let i = 0; i < 4; i++) { const q = c.getPointAt(0.2 + i * 0.2); part(vines, slab2(leaf, 0.02), i % 2 ? LEAF : GRN, { p: [q.x, q.y, q.z], r: [0.3 * i, i * 1.3, i * 1.1], s: [1.3, 1.1, 1], ol: 0.1 }); }
    for (const u of [0.55, 1]) { const q = c.getPointAt(u); const f = new THREE.Group(); f.position.copy(q); vines.add(f); for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; part(f, G.ballLo, '#9a48c0', { p: [Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.02], s: [0.045, 0.045, 0.02], ol: 0.2 }); } part(f, G.ballLo, '#f0d050', { p: [0, 0, 0.035], s: [0.025, 0.025, 0.02], ol: 0 }); }
  }
  spines(body, [[0, 1.2, 0.05], [0, 1.0, -0.15], [0, 0.75, -0.25]], 4, { col: LEAF, geom: slab2(leaf, 0.02), s0: 1, s1: 0.9, h0: 1, h1: 0.9, lean: -0.7, turn: Math.PI / 2 });
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.25, 1.0, 0.1); body.add(a);
    part(a, G.ball, GRN, { s: [0.1, 0.1, 0.1], ol: 0.12 });
    part(a, G.cap, GRN, { p: [s * 0.04, -0.15, 0.12], r: [1.0, 0, 0], s: [0.09, 0.16, 0.09], ol: 0.12 });
    for (const k of [-1, 0, 1]) part(a, G.cone, HORN, { p: [s * 0.04 + k * 0.035, -0.22, 0.28], r: [1.9, 0, 0], s: [0.02, 0.08, 0.02], ol: 0.25 });
    return a;
  });
  const legs = [-1, 1].map((s) => leg(body, [s * 0.16, 0.56, -0.02], { len: 0.42, r: 0.08, col: GRN, claw: HORN, thigh: 1.6 }));
  const tail = new THREE.Group(); tail.position.set(0, 0.62, -0.2); body.add(tail);
  tube(tail, [[0, 0, 0], [0.05, -0.25, -0.3], [-0.2, -0.45, -0.55], [-0.5, -0.5, -0.5]], 0.1, GRN, { r1: 0.02 });
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2) : 0;
    legs[0].rotation.x = s * 0.45; legs[1].rotation.x = -s * 0.45; body.position.y = Math.abs(s) * 0.04;
    arms[0].rotation.x = -s * 0.3 + Math.sin(t * 2) * 0.08; arms[1].rotation.x = s * 0.3 - Math.sin(t * 2) * 0.08;
    vines.rotation.y = Math.sin(t * 1.3) * 0.05; tail.rotation.y = Math.sin(t * 2) * 0.2;
    H.jaw.rotation.x = jawCycle(t, 3.4, 0.35, 0.12);
    blink(t, H.eyes, 3.1, 0.9);
  } };
};

B.stormhorn = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const NAVY = '#4c4c84', BELLY = '#9a9abc', CYAN = '#34e2e2', HORN = '#9290b4';
  part(body, G.ball, NAVY, { p: [0, 0.55, -0.1], s: [0.34, 0.3, 0.5], ol: 0.06 });
  part(body, G.ball, BELLY, { p: [0, 0.48, 0.1], s: [0.24, 0.22, 0.36], ol: 0.08 });
  tube(body, [[0, 0.68, 0.25], [0, 0.82, 0.38], [0, 0.88, 0.44]], 0.14, NAVY, { r1: 0.12 });
  const H = head(body, { p: [0, 0.94, 0.52], r: [0.2, 0, 0], col: NAVY, w: 0.19, h: 0.16, l: 0.18, sl: 0.19, sw: 0.6, eyeCol: '#e8e4c4', ew: 0.065, eh: 0.04, ex: 0.55, ey: 0.3, slope: 1.2 });
  // curled ram horns and zigzag lightning horns
  for (const s of [-1, 1]) {
    const pts = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI * 1.6, r = 0.14 - i * 0.006; pts.push([s * (0.14 + i * 0.008), 0.08 + Math.sin(a) * r, -0.06 - (1 - Math.cos(a)) * r]); }
    tube(H.g, pts, 0.05, HORN, { r1: 0.018 });
    part(H.g, slab2([[0, 0], [0.05, 0.12], [0.0, 0.14], [0.06, 0.3], [-0.04, 0.12], [0.01, 0.1], [-0.03, 0]], 0.03), CYAN, { p: [s * 0.07, 0.12, -0.04], r: [-0.4, s * 0.3, -s * 0.3], s: [s * 1.2, 1.2, 1], ol: 0.1 });
  }
  // the crackling cyan flames round its body
  const fpts = smoothShape([[-0.1, 0], [0.1, 0], [0.12, 0.2], [0.18, 0.32], [0.06, 0.28], [0.04, 0.5], [-0.04, 0.3], [-0.14, 0.38], [-0.1, 0.18]], 4);
  const flames = [[0, 0.82, -0.05, 0, 1.1], [0, 0.78, -0.35, 0.3, 1.0], [-0.3, 0.7, -0.05, 0.6, 0.9], [0.3, 0.7, -0.15, -0.6, 0.9], [-0.25, 1.05, 0.4, 0.3, 0.8], [0.25, 1.02, 0.42, -0.3, 0.8], [0, 0.66, -0.62, 0.8, 0.9], [-0.42, 0.35, 0.3, 0.9, 0.7], [0.42, 0.35, 0.3, -0.9, 0.7]].map(([x, y, z, rz, k], i) => {
    const f = new THREE.Group(); f.position.set(x, y, z); f.rotation.set(0, i * 0.9, rz); f.scale.setScalar(k); body.add(f);
    part(f, slab2(fpts, 0.03), CYAN, { ol: 0.05 }); part(f, slab2(fpts.map(([a, b]) => [a * 0.5, b * 0.55 + 0.04]), 0.02), '#d4ffff', { p: [0, 0, 0.025], ol: 0 });
    return [f, k];
  });
  spines(body, [[0, 1.05, 0.35], [0, 0.85, 0.05], [0, 0.82, -0.3], [0, 0.65, -0.58]], 6, { col: '#3a3a6c', s0: 0.05, s1: 0.035, h0: 0.12, h1: 0.08, lean: -0.6 });
  const legs = [[-0.22, 0.4, 0.2], [0.22, 0.4, 0.2], [-0.24, 0.4, -0.38], [0.24, 0.4, -0.38]].map((p) => leg(body, p, { len: 0.34, r: 0.085, col: NAVY, claw: CYAN }));
  const tail = new THREE.Group(); tail.position.set(0, 0.5, -0.58); body.add(tail);
  tube(tail, [[0, 0, 0], [0.15, -0.1, -0.3], [0.45, 0.0, -0.45], [0.65, 0.25, -0.4]], 0.13, NAVY, { r1: 0.03 });
  return { root, update(t, moving) {
    const s = trot(legs, t, moving, 2.2, 0.45); body.position.y = Math.abs(s) * 0.03;
    flames.forEach(([f, k], i) => { f.scale.set(k * (1 + 0.1 * Math.sin(t * 9 + i)), k * (1 + 0.25 * Math.sin(t * 13 + i * 1.7)), k); });
    tail.rotation.y = Math.sin(t * 2) * 0.2; H.jaw.rotation.x = jawCycle(t, 3, 0.35, 0.15);
    blink(t, H.eyes, 3.3, 1.5);
  } };
};

B.twinhead_drake = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TEAL = '#5ac0b0', CREAM = '#f2dcb8', ORANGE = '#e8903a', RED = '#d43c30';
  part(body, G.ball, TEAL, { p: [0, 0.56, -0.05], s: [0.56, 0.5, 0.5], ol: 0.05 });
  part(body, G.ball, CREAM, { p: [0, 0.48, 0.22], s: [0.38, 0.34, 0.3], ol: 0.07 });
  // a crest of flame-coloured spikes down its back
  for (const [z, k, n] of [[-0.18, 1, 9], [-0.42, 0.85, 7]]) for (let i = 0; i < n; i++) { const a = -1.5 + (3 * i) / (n - 1); part(body, G.cone, i % 2 ? ORANGE : RED, { p: [Math.sin(a) * 0.62 * k, 0.56 + Math.cos(a) * 0.56 * k, z], r: [-0.3, 0, -a], s: [0.11 * k, 0.36 * k, 0.07], ol: 0.12 }); }
  for (let i = 0; i < 4; i++) part(body, G.cone, TEAL, { p: [0, 0.98 - i * 0.12, -0.15 - i * 0.12], r: [-0.6 - i * 0.25, 0, 0], s: [0.08, 0.2, 0.06], ol: 0.12 });
  // two necks and two heads that glare at each other
  const heads = [[-1, RED, '#f2d040'], [1, ORANGE, '#f2f0e0']].map(([s, col, eyeCol]) => {
    const neck = new THREE.Group(); neck.position.set(s * 0.34, 0.8, 0.16); body.add(neck);
    tube(neck, [[0, 0, 0], [s * 0.05, 0.16, 0.08], [s * 0.06, 0.32, 0.16]], 0.13, col, { r1: 0.11 });
    const H = head(neck, { p: [s * 0.06, 0.4, 0.2], r: [0, -s * 0.6, 0], col, w: 0.17, h: 0.15, l: 0.16, sl: 0.17, sw: 0.58, eyeCol, ew: 0.06, eh: 0.04, ex: 0.55, ey: 0.32, slope: 1.2, hornCol: col, teeth: 3,
      hornSides: s < 0 ? [-1] : [-1, 1], horns: s < 0 ? [[[[0.03, 0.1, -0.05], [0.1, 0.38, -0.18], [0.16, 0.7, -0.34]], 0.065]] : [[[[0.0, 0.1, -0.05], [0.04, 0.4, -0.1], [0.02, 0.62, 0.05]], 0.05]] });
    return { neck, H, s };
  });
  const legs = [[-0.28, 0.2, 0.18], [0.28, 0.2, 0.18], [-0.3, 0.2, -0.25], [0.3, 0.2, -0.25]].map((p) => leg(body, p, { len: 0.14, r: 0.09, col: TEAL, claw: CREAM }));
  const tail = new THREE.Group(); tail.position.set(0, 0.35, -0.5); body.add(tail);
  tube(tail, [[0, 0, 0], [0.1, -0.12, -0.25], [0.3, -0.2, -0.35]], 0.12, TEAL, { r1: 0.03 });
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2, roll: 0.08, bob: 0.05 }); trot(legs, t, moving, 2, 0.35);
    heads.forEach(({ neck, H, s }, i) => {
      const ph = (t + i * 1.1) % 2.2, snap = ph < 0.5 ? Math.sin((ph / 0.5) * Math.PI) : 0;
      neck.rotation.z = s * -0.15 * snap; neck.rotation.y = s * -0.2 * snap;
      H.jaw.rotation.x = 0.15 + snap * 0.45;
      blink(t, H.eyes, 3 + i * 0.4, i);
    });
    tail.rotation.y = Math.sin(t * 2.5) * 0.25;
  } };
};

// sizes: each dragon scaled so it stands about 1.4-1.9 tall
const SIZE = { cinder_drakelet: 1.06, tide_serpentling: 1.03, grove_drake: 1.04, boulder_drake: 1.1, steelwing: 0.88, gale_wyrm: 0.9, blaze_wyvern: 0.93, frost_drake: 1.15, dune_lizard: 1.3, goldscale: 1.0, thornwyrm: 0.98, stormhorn: 1.2, twinhead_drake: 1.0 };
for (const [id, k] of Object.entries(SIZE)) {
  const make = B[id];
  B[id] = () => { const m = make(), outer = new THREE.Group(); m.root.scale.setScalar(k); outer.add(m.root); return { root: outer, update: m.update }; };
}

export default B;
