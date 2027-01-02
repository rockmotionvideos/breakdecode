// FILE NAME: holo.js
// Draws the dancer as a glowing blue hologram (the same look as the tip animations) from the body points the scan found.
// Used in two places: live while a video is being scanned, and as the moving picture at the top of the results page.
(function () {
  "use strict";
  const SIDES = ["left", "right"];
  const lerp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // a thin bright edge, then quickly darker towards the middle. Skin is a little lighter than the clothes.
  const CLOTH = [[1, "#9ad0f7"], [.93, "#33699c"], [.84, "#1b3f65"], [.68, "#0f2640"], [.42, "#091627"]];
  const SKIN = [[1, "#a6d6fa"], [.92, "#4278a8"], [.8, "#2c5781"], [.55, "#1e4062"]];
  const SHOE = [[1, "#c3e5ff"], [.9, "#477fb0"], [.68, "#1f4368"]];
  const torsoOf = p => p.left_shoulder && p.right_shoulder && p.left_hip && p.right_hip
    ? dist(lerp(p.left_shoulder, p.right_shoulder, .5), lerp(p.left_hip, p.right_hip, .5)) : 0;

  // how big the body is: the back can look short when it leans, so the legs have a say too
  const legOf = (p, s) => p[s + "_hip"] && p[s + "_knee"] && p[s + "_ankle"] ? dist(p[s + "_hip"], p[s + "_knee"]) + dist(p[s + "_knee"], p[s + "_ankle"]) : 0;
  const sizeOf = p => Math.max(torsoOf(p), legOf(p, "left") / 1.75, legOf(p, "right") / 1.75);

  // ---- one rounded, tapered body part: a smooth middle line plus how thick it is along the way ----
  function tube(pts, rad) {
    const n = pts.length, nor = [];
    let last = [0, -1];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = dist(a, b);
      if (l > .01) last = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      nor.push(last);
    }
    return { pts, rad, nor, n };
  }
  const off = (t, i, k) => [t.pts[i][0] + t.nor[i][0] * t.rad[i] * k, t.pts[i][1] + t.nor[i][1] * t.rad[i] * k];
  function bend(a, b, c, n) {          // a -> b -> c with a rounded knee / elbow
    const p = lerp(a, b, .62), q = lerp(b, c, .38), out = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      if (u < .34) out.push(lerp(a, p, u / .34));
      else if (u > .66) out.push(lerp(q, c, (u - .66) / .34));
      else { const v = (u - .34) / .32; out.push(lerp(lerp(p, b, v), lerp(b, q, v), v)); }
    }
    return out;
  }
  // root = how many steps at the start melt into the part it grows out of (no bright edge there). end = round off the far end.
  function solid(cx, t, root, end, look) {
    for (const [k0, col] of look || CLOTH) {
      const k = i => { if (!root || i >= root || k0 < .69) return k0; const v = i / root; return .68 + (k0 - .68) * v * v; };
      cx.fillStyle = col; cx.beginPath();
      for (let i = 0; i < t.n; i++) { const p = off(t, i, k(i)); i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]); }
      for (let i = t.n - 1; i >= 0; i--) { const p = off(t, i, -k(i)); cx.lineTo(p[0], p[1]); }
      cx.closePath(); cx.fill();
      cx.beginPath(); cx.arc(t.pts[0][0], t.pts[0][1], t.rad[0] * k(0), 0, 7); cx.fill();
      if (end) { const e = t.n - 1; cx.beginPath(); cx.arc(t.pts[e][0], t.pts[e][1], t.rad[e] * k0, 0, 7); cx.fill(); }
    }
  }
  function hem(cx, t) { const e = t.n - 1, A = off(t, e, 1), B = off(t, e, -1); cx.strokeStyle = "#9ad0f7"; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(A[0], A[1]); cx.lineTo(B[0], B[1]); cx.stroke();
    const C = off(t, e - 1, .9), D = off(t, e - 1, -.9); cx.strokeStyle = "rgba(170,215,250,.55)"; cx.lineWidth = 1; cx.setLineDash([3, 3]); cx.beginPath(); cx.moveTo(C[0], C[1]); cx.lineTo(D[0], D[1]); cx.stroke(); cx.setLineDash([]); }   // the stitching
  // creases in the cloth: soft light strokes that start at the edge and run slantwise across. [where, which side, how far, slant]
  const TROUSER = [[.1, 1, 1.1, 5], [.17, -1, 1, 4], [.4, 1, 1.2, -4], [.46, -1, 1.3, 4], [.52, 1, 1, 3], [.58, -1, 1.1, -3], [.68, 1, 1.3, 3], [.75, -1, 1.2, 3], [.81, 1, 1.1, -2], [.87, -1, 1.4, 2], [.93, 1, 1.3, 2]];
  const SHIRT = [[.36, 1, .5, 6], [.48, -1, .45, 6], [.7, 1, .6, -3], [.82, -1, .65, -3]];
  function folds(cx, t, list) {
    for (const [w, c] of [[.24, "rgba(85,145,200,.13)"], [.1, "rgba(110,170,220,.16)"], [.035, "rgba(150,205,245,.2)"]]) {
      cx.strokeStyle = c; cx.beginPath();
      let r = 1;
      for (const [u, sd, len, sl] of list) {
        const i = Math.round(u * (t.n - 1)), at = (d, k) => off(t, clamp(i + d, 0, t.n - 1), k); r = t.rad[i];
        const A = at(0, sd * .95), B = at(Math.round(sl * .2), sd * (.95 - len * .55)), C = at(sl, sd * (.95 - len));
        cx.moveTo(A[0], A[1]); cx.quadraticCurveTo(B[0], B[1], C[0], C[1]);
      }
      cx.lineWidth = Math.max(1, w * r); cx.stroke();
    }
  }
  const ROWS = [-.97, -.88, -.74, -.56, -.35, -.12, .12, .35, .56, .74, .88, .97];
  function mesh(cx, t, bulge, a) {
    cx.lineWidth = .6; cx.strokeStyle = "rgba(125,180,225," + .24 * a + ")"; cx.beginPath();
    for (const k of ROWS) for (let i = 0; i < t.n; i++) { const p = off(t, i, k); i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]); }
    for (let i = 0; i < t.n; i++) {
      const A = off(t, i, 1), B = off(t, i, -1), n = t.nor[i], r = t.rad[i] * bulge * 2;
      cx.moveTo(A[0], A[1]); cx.quadraticCurveTo(t.pts[i][0] + n[1] * r, t.pts[i][1] - n[0] * r, B[0], B[1]);
    }
    cx.stroke();
  }
  const radii = (n, stops) => Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1); let k = 0; while (k < stops.length - 2 && u > stops[k + 1][0]) k++;
    const [u0, r0] = stops[k], [u1, r1] = stops[k + 1], v = clamp((u - u0) / (u1 - u0), 0, 1);
    return r0 + (r1 - r0) * v * v * (3 - 2 * v);
  });

  // ---- the whole body. p = joint name -> [x, y] on the canvas, T = length of the back, floor = height of the ground ----
  function body(cx, p, T, floor, see) {
    cx.lineJoin = cx.lineCap = "round";
    const S = [p.left_shoulder, p.right_shoulder], H = [p.left_hip, p.right_hip];
    if (!S[0] || !S[1] || !H[0] || !H[1]) return;
    const neck = lerp(S[0], S[1], .5), pel = lerp(H[0], H[1], .5);
    const part = (side, draw) => { const a = see ? see[side] : 1; if (a <= .02) return; const g = cx.globalAlpha; cx.globalAlpha = g * a; draw(); cx.globalAlpha = g; };

    const leg = (s, k) => part(s + "_leg", () => {
      const hip = lerp(p[s + "_hip"], pel, .12), kn = p[s + "_knee"], an = p[s + "_ankle"], he = p[s + "_heel"];
      if (!kn || !an) return;
      const shin = Math.max(dist(kn, an), 1), d = [(an[0] - kn[0]) / shin, (an[1] - kn[1]) / shin], m = [-d[1], d[0]];
      // the shoe: the toes point away from the heel. Seen from the front or back it gets shorter.
      const side = he ? clamp(((an[0] - he[0]) * m[0] + (an[1] - he[1]) * m[1]) / (.1 * T), -1, 1) : 0;
      const q = .55 + .45 * Math.min(1, shin / (.6 * T)), toe = [an[0] + (m[0] * side * .44 + d[0] * .17 * q) * T, an[1] + (m[1] * side * .44 + d[1] * .17 * q) * T];
      const heel = [an[0] + (d[0] * .1 * q - m[0] * side * .08) * T, an[1] + (d[1] * .1 * q - m[1] * side * .08) * T];
      if (floor) { toe[1] = Math.min(toe[1], floor - .05 * T); heel[1] = Math.min(heel[1], floor - .06 * T); }
      const sh = tube([0, .25, .5, .75, 1].map(u => lerp(heel, toe, u)), [.1, .112, .1, .092, .072].map(r => r * T));
      solid(cx, sh, 0, true, SHOE);
      const so = side > 0 ? 1 : -1, flat = Math.abs(side); cx.strokeStyle = "rgba(200,232,255,.8)"; cx.lineWidth = 1.4; cx.beginPath();   // the edge of the sole
      for (let i = 0; i < sh.n; i++) { const q2 = off(sh, i, -.45 * so * flat); i ? cx.lineTo(q2[0], q2[1]) : cx.moveTo(q2[0], q2[1]); } cx.stroke();
      cx.strokeStyle = "#e2f3ff"; cx.lineWidth = 1.6; cx.beginPath();   // laces
      for (const i of [1, 1.5, 2, 2.5]) { const a = Math.floor(i), b = Math.ceil(i), A = lerp(off(sh, a, .8 * so), off(sh, b, .8 * so), i - a), B = lerp(off(sh, a, .05 * so), off(sh, b, .05 * so), i - a); cx.moveTo(A[0], A[1]); cx.lineTo(B[0], B[1]); } cx.stroke();
      const t = tube(bend(hip, kn, an, 44), radii(44, [[0, .205 * T], [.25, .195 * T], [.5, .175 * T], [.82, .18 * T], [.94, .165 * T], [1, .12 * T]]));
      for (let i = 0; i < t.n; i++) t.rad[i] *= 1 + .05 * Math.sin(i * 1.25 + k * 2) * (i / t.n);    // soft folds in the trousers
      solid(cx, t, 14, false); mesh(cx, t, .5, 1); folds(cx, t, TROUSER); hem(cx, t);
      const po = [[15, .15], [15, .8], [22, .8], [22, .15]].map(([i, c]) => off(t, i, c * (k ? -1 : 1))), fl = [[17, .8], [17, .15]].map(([i, c]) => off(t, i, c * (k ? -1 : 1)));   // cargo pocket
      cx.beginPath(); po.forEach((q3, i) => i ? cx.lineTo(q3[0], q3[1]) : cx.moveTo(q3[0], q3[1])); cx.closePath(); cx.fillStyle = "rgba(20,45,72,.75)"; cx.fill();
      cx.moveTo(fl[0][0], fl[0][1]); cx.lineTo(fl[1][0], fl[1][1]); cx.strokeStyle = "rgba(140,195,238,.6)"; cx.lineWidth = 1.1; cx.stroke();
    });

    const arm = (s, k) => part(s + "_arm", () => {
      const sh = lerp(p[s + "_shoulder"], neck, .2), el = p[s + "_elbow"], wr = p[s + "_wrist"];
      if (!el || !wr) return;
      const l = Math.max(dist(el, wr), 1); let d = [(wr[0] - el[0]) / l, (wr[1] - el[1]) / l];
      const down = floor && wr[1] > floor - .22 * T;
      if (down) d = [d[0] >= 0 ? .97 : -.97, .1];                                     // a hand on the ground lies flat
      const m = [-d[1], d[0]], fist = [wr[0] + d[0] * .07 * T, wr[1] + d[1] * .07 * T];
      cx.lineWidth = .036 * T; cx.strokeStyle = "#6fa9d8"; cx.beginPath();
      for (const a of down ? [-.1, .02, .14] : [-.5, -.18, .14, .46]) {
        const e = [fist[0] + (d[0] + m[0] * a) * .13 * T, fist[1] + (d[1] + m[1] * a) * .13 * T];
        cx.moveTo(fist[0] + m[0] * a * .06 * T, fist[1] + m[1] * a * .06 * T); cx.lineTo(e[0], e[1]);
      }
      cx.stroke();
      const ha = tube([wr, lerp(wr, fist, .5), fist], [.045, .055, .05].map(r => r * T * (down ? .85 : 1))); solid(cx, ha, 0, true, SKIN);
      const fo = tube(bend(sh, el, wr, 30), radii(30, [[0, .1 * T], [.5, .078 * T], [.7, .074 * T], [1, .046 * T]])); solid(cx, fo, 0, true, SKIN); mesh(cx, fo, .5, .8);
      const nS = 14, sl = tube(fo.pts.slice(0, nS), radii(nS, [[0, .15 * T], [.4, .15 * T], [1, .155 * T]])); solid(cx, sl, 9, false); mesh(cx, sl, .5, 1); folds(cx, sl, [[.45, 1, 1, 3], [.62, -1, 1.1, -3], [.78, 1, .9, 2]]); hem(cx, sl);   // T-shirt sleeve
    });

    const torso = () => {
      const L = Math.max(dist(neck, pel), 1), ax = [(pel[0] - neck[0]) / L, (pel[1] - neck[1]) / L], m = [-ax[1], ax[0]], n = 24;
      const wide = (A, B, lo, hi) => clamp(Math.abs((B[0] - A[0]) * m[0] + (B[1] - A[1]) * m[1]) / 2 + .05 * T, lo * T, hi * T);
      const ws = wide(S[0], S[1], .25, .42), wh = wide(H[0], H[1], .23, .31);
      const a = [neck[0] - ax[0] * .05 * T, neck[1] - ax[1] * .05 * T], b = [pel[0] + ax[0] * .1 * T, pel[1] + ax[1] * .1 * T];
      const seat = tube([0, .5, 1].map(u => [pel[0] + ax[0] * .14 * u * T, pel[1] + ax[1] * .14 * u * T]), [wh, wh * .95, wh * .72]); solid(cx, seat, 0, false);
      const t = tube(Array.from({ length: n }, (_, i) => lerp(a, b, i / (n - 1))), radii(n, [[0, ws * .5], [.2, ws], [.6, (ws + wh) / 2 * .95], [1, wh * 1.1]]));
      solid(cx, t, 0, false); mesh(cx, t, .3, 1); folds(cx, t, SHIRT); hem(cx, t);
    };
    const head = () => {
      const top = p.head; if (!top) return;
      const l = Math.max(dist(neck, top), 1), d = [(top[0] - neck[0]) / l, (top[1] - neck[1]) / l], h = clamp(l - .22 * T, .05 * T, .36 * T), c = [neck[0] + d[0] * h, neck[1] + d[1] * h];
      const nk = tube([0, .5, 1].map(u => lerp(neck, c, u)), [.13, .09, .09].map(r => r * T)); solid(cx, nk, 2, false, SKIN); mesh(cx, nk, .3, .6);
      const n = 21, hd = tube(Array.from({ length: n }, (_, i) => { const u = (i / (n - 1) * 2 - 1) * .235 * T; return [c[0] + d[0] * u, c[1] + d[1] * u]; }),
        Array.from({ length: n }, (_, i) => { const u = i / (n - 1) * 2 - 1; return Math.sqrt(Math.max(0, 1 - u * u)) * (.17 + .014 * u) * T; }));
      solid(cx, hd, 0, false, SKIN); mesh(cx, hd, .35, .8);
      const ca = tube(hd.pts.slice(12), hd.rad.slice(12).map(v => v * .97)); cx.beginPath();   // short hair
      for (let i = 0; i < ca.n; i++) { const q4 = off(ca, i, 1); i ? cx.lineTo(q4[0], q4[1]) : cx.moveTo(q4[0], q4[1]); } for (let i = ca.n - 1; i >= 0; i--) { const q4 = off(ca, i, -1); cx.lineTo(q4[0], q4[1]); } cx.closePath(); cx.fillStyle = "rgba(9,20,36,.82)"; cx.fill();
    };

    // a raised leg passes in front of the body, a low one starts behind the T-shirt; the lower leg is the nearer one
    const legs = SIDES.map((s, k) => ({ s, k, up: p[s + "_knee"] && p[s + "_knee"][1] < pel[1], y: p[s + "_ankle"] ? p[s + "_ankle"][1] : 0 })).sort((a, b) => a.y - b.y);
    for (const g of legs) if (!g.up) leg(g.s, g.k);
    torso(); head();
    for (const g of legs) if (g.up) leg(g.s, g.k);
    SIDES.forEach(arm);
  }

  // ---- the room: nearly black navy, a faint grid and one line of light for the floor ----
  function room(W, H, fy) {
    const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"), u = H / 560;
    x.fillStyle = "#060c15"; x.fillRect(0, 0, W, H);
    let g = x.createRadialGradient(W / 2, fy * .7, 0, W / 2, fy * .7, H * .85); g.addColorStop(0, "#0d2036"); g.addColorStop(1, "rgba(6,12,21,0)");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.lineWidth = u; x.strokeStyle = "rgba(110,165,215,.045)"; x.beginPath();
    for (let i = W / 2 % (24 * u); i < W; i += 24 * u) { x.moveTo(i, 0); x.lineTo(i, fy); } for (let j = fy; j > 0; j -= 24 * u) { x.moveTo(0, j); x.lineTo(W, j); } x.stroke();
    g = x.createLinearGradient(0, fy, 0, H); g.addColorStop(0, "#0c1a2b"); g.addColorStop(1, "#060c15"); x.fillStyle = g; x.fillRect(0, fy, W, H - fy);
    return c;
  }
  function ground(cx, W, H, fy, time) {
    const g = cx.createLinearGradient(0, 0, W, 0), m = .5 + .28 * Math.sin(time * .7);   // a light slowly travels along the line
    g.addColorStop(0, "rgba(110,175,230,.12)"); g.addColorStop(m, "rgba(165,215,250,.75)"); g.addColorStop(1, "rgba(110,175,230,.12)");
    cx.fillStyle = g; cx.fillRect(0, fy, W, 1.6 * H / 560);
  }

  // ---- a stage on one canvas: call show() with a body whenever there is a new one ----
  function stage(cv) {
    const cx = cv.getContext("2d"), W = cv.width, H = cv.height, fy = Math.round(H * .79);
    const back = room(W, H, fy), fig = document.createElement("canvas"), glow = document.createElement("canvas"), soft = document.createElement("canvas");
    fig.width = W; fig.height = H; glow.width = W >> 2; glow.height = H >> 2; soft.width = W >> 3; soft.height = H >> 3;
    const fade = cx.createLinearGradient(0, fy, 0, H); fade.addColorStop(0, 'rgba(6,12,21,0)'); fade.addColorStop(.85, '#060c15');
    const fx = fig.getContext("2d"), gx = glow.getContext("2d"), sx = soft.getContext("2d");
    return {
      W, H, fy,
      show(p, T, o) {
        o = o || {};
        cx.globalAlpha = 1; cx.globalCompositeOperation = "source-over"; cx.drawImage(back, 0, 0);
        ground(cx, W, H, fy, o.time || 0);
        if (!p) return;
        fx.clearRect(0, 0, W, H); body(fx, p, T, fy + .04 * T, o.see);
        gx.clearRect(0, 0, glow.width, glow.height); gx.drawImage(fig, 0, 0, glow.width, glow.height);
        sx.clearRect(0, 0, soft.width, soft.height); sx.drawImage(glow, 0, 0, soft.width, soft.height); gx.clearRect(0, 0, glow.width, glow.height); gx.drawImage(soft, 0, 0, glow.width, glow.height);
        const a = o.alpha == null ? 1 : o.alpha;
        cx.save(); cx.beginPath(); cx.rect(0, fy, W, H - fy); cx.clip(); cx.translate(0, 2 * fy + .08 * T); cx.scale(1, -1); cx.globalAlpha = .42 * a; cx.drawImage(glow, 0, 0, W, H); cx.restore();   // soft reflection that fades away
        cx.globalAlpha = 1; cx.fillStyle = fade; cx.fillRect(0, fy + 2, W, H - fy);
        cx.globalCompositeOperation = "lighter"; cx.globalAlpha = .5 * a; cx.imageSmoothingEnabled = true; cx.drawImage(glow, 0, 0, W, H);
        cx.globalCompositeOperation = "source-over"; cx.globalAlpha = a; cx.drawImage(fig, 0, 0); cx.globalAlpha = 1;
      },
    };
  }

  // ---- the replay on the results page ----
  const PARTS = {}; for (const s of SIDES) { PARTS[s + "_leg"] = [s + "_knee", s + "_ankle"]; PARTS[s + "_arm"] = [s + "_elbow", s + "_wrist"]; }
  const pct = (a, q) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(b.length * q))] : 0; };
  const smooth = (a, k) => { for (let r = 0; r < k; r++) a = a.map((v, i) => (a[Math.max(0, i - 1)] + 2 * v + a[Math.min(a.length - 1, i + 1)]) / 4); return a; };

  // Fill the short moments a joint was not seen, and remember how sure we are so a limb that is really missing fades out.
  function prepare(R) {
    const N = R.frames.length, tr = {}, sure = {}, reach = Math.max(2, Math.round(.35 / R.dt));
    R.joints.forEach((name, j) => {
      const seen = []; for (let i = 0; i < N; i++) if (R.frames[i][j]) seen.push(i);
      if (!seen.length) return;
      const x = [], y = [], c = []; let k = 0;
      for (let i = 0; i < N; i++) {
        while (k + 1 < seen.length && seen[k + 1] <= i) k++;
        const a = seen[k], b = a >= i ? a : seen[Math.min(k + 1, seen.length - 1)], A = R.frames[a][j], B = R.frames[b][j], u = b > a ? (i - a) / (b - a) : 0;
        x.push(A[0] + (B[0] - A[0]) * u); y.push(A[1] + (B[1] - A[1]) * u);
        c.push(clamp(1.6 - Math.min(Math.abs(i - a), Math.abs(b - i)) / reach, 0, 1));
      }
      tr[name] = { x: smooth(x, 1), y: smooth(y, 1) }; sure[name] = smooth(c, 2);
    });
    const core = ["left_shoulder", "right_shoulder", "left_hip", "right_hip"];
    if (N < 2 || core.some(n => !tr[n])) return null;
    const T = pct(Array.from({ length: N }, (_, i) => sizeOf(Object.fromEntries(Object.keys(tr).map(n => [n, [tr[n].x[i], tr[n].y[i]]])))), .85);
    if (!(T > 0)) return null;
    const names = Object.keys(tr), mid = [], wide = [], high = [];
    for (let i = 0; i < N; i++) {
      const xs = names.map(n => tr[n].x[i]), ys = names.map(n => tr[n].y[i]), a = Math.min(...xs), b = Math.max(...xs);
      mid.push((a + b) / 2); wide.push(b - a); high.push(R.floor - Math.min(...ys));
    }
    return { N, T, tr, sure, names, core, mid: smooth(mid, Math.round(1.5 / R.dt)), wide: pct(wide, .97), high: Math.max(pct(high, .97), T) };
  }
  const canPlay = R => { try { return !!(R && R.frames && prepare(R)); } catch (e) { return false; } };

  function play(cv, R, ui) {
    const D = prepare(R); if (!D) return;
    const win = cv.ownerDocument.defaultView, st = stage(cv), total = (D.N - 1) * R.dt, HOLD = .7;
    const k = Math.min(st.W * .84 / (D.wide + .5 * D.T), st.fy * .84 / (D.high + .1 * D.T)), T = D.T * k;
    // a smooth curve through the saved positions, so it moves fluidly and not in steps
    const at = (a, i, u) => { const q = n => a[clamp(n, 0, D.N - 1)], p0 = q(i - 1), p1 = q(i), p2 = q(i + 1), p3 = q(i + 2); return p1 + .5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0))); };
    let t0 = null;
    const frame = ts => {
      if (!cv.isConnected) return;
      win.requestAnimationFrame(frame);
      if (t0 === null) t0 = ts;
      const loop = (ts - t0) / 1000 % (total + HOLD), t = Math.min(loop, total), f = Math.min(t / R.dt, D.N - 1.001), i = Math.floor(f), u = f - i;
      const cam = at(D.mid, i, u), p = {}, see = {}, sure = n => D.sure[n] ? at(D.sure[n], i, u) : 0;
      for (const n of D.names) p[n] = [(at(D.tr[n].x, i, u) - cam) * k + st.W / 2, Math.min(st.fy + .03 * T, (at(D.tr[n].y, i, u) - R.floor) * k + st.fy)];
      for (const n in PARTS) see[n] = clamp(Math.min(...PARTS[n].map(sure)), 0, 1);
      const edge = Math.min(1, loop / .25, (total + HOLD - loop) / .25);
      st.show(p, T, { see, time: ts / 1000, alpha: clamp(Math.min(...D.core.map(sure)), 0, 1) * edge });
      const real = R.t0 + t;
      if (ui && ui.clock) ui.clock.textContent = String(Math.floor(real / 60)).padStart(2, "0") + ":" + (real % 60).toFixed(1).padStart(4, "0");
      if (ui && ui.bar) ui.bar.style.width = t / total * 100 + "%";
    };
    win.requestAnimationFrame(frame);
  }

  // ---- live, while scanning: pts = joint name -> [x, y, how sure] in pixels of the video, or null when nobody was found ----
  function live(cv) {
    const st = stage(cv), cur = {}, see = {}; let T = 0, cam = null, low = null, k = 0, alpha = 0;
    st.show(null);
    return pts => {
      const ok = pts && torsoOf(pts) > 0;
      if (ok) {
        // the model sometimes swaps left and right from one picture to the next: keep each limb where it was
        for (const grp of [["elbow", "wrist"], ["knee", "ankle", "heel"]]) {
          let same = 0, swap = 0;
          for (const j of grp) { const a = pts["left_" + j], b = pts["right_" + j], A = cur["left_" + j], B = cur["right_" + j]; if (a && b && A && B) { same += dist(a, A) + dist(b, B); swap += dist(a, B) + dist(b, A); } }
          if (swap < .5 * same) for (const j of grp) { const a = pts["left_" + j]; pts["left_" + j] = pts["right_" + j]; pts["right_" + j] = a; }
        }
        for (const n in pts) { const q = pts[n]; if (q && q[2] >= .3) cur[n] = cur[n] ? lerp(cur[n], q, .65) : [q[0], q[1]]; }
        for (const n in PARTS) see[n] = (see[n] || 0) * .6 + (PARTS[n].every(j => pts[j] && pts[j][2] >= .3) ? .4 : 0);
        T = Math.max(T * .995, sizeOf(cur));
        const v = Object.values(cur), xs = v.map(q => q[0]), ys = v.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        cam = cam === null ? (x0 + x1) / 2 : cam + ((x0 + x1) / 2 - cam) * .12;
        low = low === null ? y1 : Math.max(y1, low + (y1 - low) * .06);
        const want = Math.min(st.W * .8 / Math.max(x1 - x0, 2.6 * T), st.fy * .82 / Math.max(low - y0, 2.2 * T)); k = k ? k + (want - k) * (want < k ? .35 : .06) : want;
      }
      alpha += ((ok ? 1 : 0) - alpha) * .3;
      const p = {}; if (T > 0) for (const n in cur) p[n] = [(cur[n][0] - cam) * k + st.W / 2, (cur[n][1] - low) * k + st.fy];
      st.show(T > 0 && torsoOf(p) ? p : null, T * k, { see, alpha, time: performance.now() / 1000 });
    };
  }

  window.BDHolo = { play, live, canPlay };
})();
