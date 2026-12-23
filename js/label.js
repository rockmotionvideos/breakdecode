// FILE NAME: label.js
// "Teach the model" page, the quick version. Ready-made sets of hard frames (review/packNN.json) with the model's guess drawn on.
// One click if every dot is right, or tap a wrong dot and tap where it belongs. Saved frames stay on this device;
// "Download my labels" gives you one file for the training on your PC.
(function () {
  "use strict";
  // the body points that matter for judging (the model has 26; the rest are simply left out of the training)
  const KEY = [17, 9, 10, 26, 27, 15, 16, 24, 25, 11, 12, 13, 14, 5, 6, 7, 8];   // all 15 key joints: more detail, more accuracy
  const PRETTY = { 17: "HEAD (top of the head)", 5: "LEFT SHOULDER", 6: "RIGHT SHOULDER", 7: "LEFT ELBOW", 8: "RIGHT ELBOW", 9: "LEFT WRIST", 10: "RIGHT WRIST", 26: "LEFT HAND (middle of the palm)", 27: "RIGHT HAND (middle of the palm)", 11: "LEFT HIP", 12: "RIGHT HIP", 13: "LEFT KNEE", 14: "RIGHT KNEE", 15: "LEFT ANKLE", 16: "RIGHT ANKLE", 24: "LEFT HEEL", 25: "RIGHT HEEL" };
  const SHORT = { 17: "head", 5: "L sh", 6: "R sh", 7: "L elb", 8: "R elb", 9: "L wrist", 10: "R wrist", 26: "L hand", 27: "R hand", 11: "L hip", 12: "R hip", 13: "L knee", 14: "R knee", 15: "L ank", 16: "R ank", 24: "L heel", 25: "R heel" };
  const LEFT = new Set([5, 7, 9, 11, 13, 15, 24, 26]);
  const BONES = [[5, 6], [5, 7], [7, 9], [6, 8], [8, 10], [5, 11], [6, 12], [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [15, 24], [16, 25]];
  const MAINH = [5, 6, 9, 10, 11, 12, 13, 14, 15, 16];
  const IMPORTANCE = [17, 9, 10, 15, 16, 24, 25, 11, 12, 13, 14, 5, 6, 7, 8];
  const MAXSIDE = 1024;

  const DB = (() => {
    let p = null;
    const open = () => p || (p = new Promise((ok, no) => {
      const r = indexedDB.open("breakdecode_labels", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("frames", { keyPath: "id", autoIncrement: true });
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    }));
    const tx = async (mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction("frames", mode), s = t.objectStore("frames"); const q = fn(s); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); }); };
    return { add: it => tx("readwrite", s => s.add(it)), all: () => tx("readonly", s => s.getAll()), count: () => tx("readonly", s => s.count()), clear: () => tx("readwrite", s => s.clear()) };
  })();

  const q = kp => { let t = 0; for (const i of MAINH) t += kp[i][2]; return t / MAINH.length; };
  const boxOf = kp => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, n = 0;
    for (const p of kp) if (p[2] > 0.3) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); n++; }
    if (n < 5) return null;
    const mx = (x1 - x0) * 0.12 + 14, my = (y1 - y0) * 0.12 + 14;
    return { x0: x0 - mx, y0: y0 - my, x1: x1 + mx, y1: y1 + my };
  };
  const toKp = pts => pts.map(p => [p.x, p.y, p.s]);

  const PACKS = 7;
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };

  function screen() {
    return {
      css: ".lb canvas{display:block;width:100%;border-radius:18px;border:1px solid var(--line);background:#000;touch-action:none;cursor:crosshair}.lb .row{display:flex;gap:10px;margin-top:10px}.lb .row .btn{margin-top:0}.lb .ask{padding:14px 16px;border-radius:18px;background:rgba(92,255,196,.1);border:1px solid rgba(92,255,196,.35);font-size:16px;line-height:1.4;margin-top:12px}.lb .ask b{color:var(--mint)}.lb .cnt{font-family:'Space Mono',monospace;font-size:12px;color:var(--mint);margin:8px 0}.lb .btn.sm{padding:15px 10px;font-size:16px}.lb .btn.big{padding:22px 10px;font-size:20px}.lb .tiny{background:none;border:0;color:var(--dim);font:13px 'Space Grotesk',sans-serif;text-decoration:underline;padding:12px 6px;cursor:pointer}.lb .set{display:flex;justify-content:space-between;align-items:center}.lb .ok{color:var(--mint)}",
      html: "<a class='back' href='#/settings'>&larr; Settings</a><div class='mono'>TEACH THE MODEL</div><h1>Teach <em>it you.</em></h1>" +
        "<div class='lb'>" +
        "<div class='card' id='intro'><p>I already picked the hardest frames from your videos and drew where I think the body is. Most are right. If every dot is on the right body part, just press <b>All dots are right</b>. If one is wrong, tap that dot, then tap where it should be. That's it. About 40 frames per set.</p>" +
        "<div id='sets'></div><div class='cnt' id='cnt'></div>" +
        "<button type='button' class='btn ghost' id='imp'>Import a labels file (from someone else)</button><input type='file' id='impf' accept='.json,application/json' hidden><button type='button' class='btn ghost' id='dl' hidden>Download my labels</button><button type='button' class='btn ghost' id='clr' hidden>Delete all saved frames</button></div>" +
        "<div id='work' hidden><div class='cnt' id='prog'></div><canvas id='cv'></canvas>" +
        "<div class='ask' id='ask'></div>" +
        "<div class='row'><button type='button' class='btn big' id='save'>All dots are right &#10003;</button></div>" +
        "<div class='row'><button type='button' class='btn ghost sm' id='cant'>Remove dot (Delete)</button><button type='button' class='btn ghost sm' id='undo'>Undo</button><button type='button' class='btn ghost sm' id='skip'>Skip frame</button></div>" +
        "<div class='row'><button type='button' class='tiny' id='done'>Stop for now</button></div><p class='small'>Computer keys: <b>Enter</b> = all right, <b>S</b> = skip, <b>U</b> = undo, <b>Delete</b> = remove the picked dot (use it when the body part isn't visible).</p></div></div>",
      init
    };
  }

  function init() {
    const $ = s => document.querySelector(s);
    const st = { items: [], i: 0, pack: 0, cur: null, view: null, img: null, sel: -1, saved: 0, busy: false, hist: [] };
    const cv = $("#cv"), cx = cv.getContext("2d"); cv.width = 900; cv.height = 675;
    const refresh = async () => {
      try { st.saved = await DB.count(); } catch (e) { st.saved = 0; }
      $("#cnt").textContent = st.saved ? "Saved frames: " + st.saved + (st.saved < 300 ? "  (aim for 300 or more)" : "  (good amount!)") : "";
      $("#dl").hidden = !st.saved; $("#clr").hidden = !st.saved;
      const done = lsGet("bd_label_done", []), sets = $("#sets"); sets.innerHTML = "";
      for (let n = 1; n <= PACKS; n++) {
        const b = document.createElement("button"); b.type = "button"; b.className = "btn ghost"; b.style.textAlign = "left";
        b.innerHTML = "<span class='set'><span>Set " + n + (n === PACKS ? " (last)" : " (40 frames)") + "</span><span class='" + (done.indexOf(n) >= 0 ? "ok" : "") + "'>" + (done.indexOf(n) >= 0 ? "&#10003; done" : "Start") + "</span></span>";
        b.onclick = () => openPack(n); sets.appendChild(b);
      }
    };

    const makeView = kp => {
      const b = boxOf(kp) || { x0: 0, y0: 0, x1: st.cur.w, y1: st.cur.h };
      let w = (b.x1 - b.x0) * 1.05, h = (b.y1 - b.y0) * 1.05; const cxm = (b.x0 + b.x1) / 2, cym = (b.y0 + b.y1) / 2, a = 4 / 3;
      if (w / h > a) h = w / a; else w = h * a;
      w = Math.max(w, 160); h = w / a;
      return { x: cxm - w / 2, y: cym - h / 2, w, h };
    };
    const toScreen = p => [(p[0] - st.view.x) * cv.width / st.view.w, (p[1] - st.view.y) * cv.height / st.view.h];
    const zoomTo = i => { return; if (i < 0) { st.view = st.base; return; } const p = st.cur.kp[i], w = st.base.w / 2.6, h = w * 3 / 4; st.view = { x: p[0] - w / 2, y: p[1] - h / 2, w, h }; };
    const draw = () => {
      if (!st.cur || !st.img) return;
      const v = st.view, kp = st.cur.kp;
      cx.fillStyle = "#000"; cx.fillRect(0, 0, cv.width, cv.height);
      cx.drawImage(st.img, v.x, v.y, v.w, v.h, 0, 0, cv.width, cv.height);
      cx.font = "700 17px sans-serif"; cx.textBaseline = "middle";
      for (const i of KEY) {
        const p = kp[i]; if (p[2] <= 0) continue;
        const [x, y] = toScreen(p), on = i === st.sel, unsure = st.cur.orig[i][2] < 0.5 && !st.cur.touched.has(i);
        const col = st.cur.touched.has(i) ? "#5cffc4" : unsure ? "#ff6b6b" : (LEFT.has(i) ? "#4fd8ff" : "#ffb347");
        // small ring with a tiny centre dot, so you can see the joint underneath
        const rr = on ? 9 : 6;
        cx.beginPath(); cx.arc(x, y, rr, 0, 7); cx.lineWidth = on ? 2.5 : 1.8; cx.strokeStyle = on ? "#fff" : col; cx.stroke();
        cx.beginPath(); cx.arc(x, y, on ? 2.2 : 1.6, 0, 7); cx.fillStyle = on ? "#fff" : col; cx.fill();
        if (on) { cx.beginPath(); cx.moveTo(x - 22, y); cx.lineTo(x - 12, y); cx.moveTo(x + 12, y); cx.lineTo(x + 22, y); cx.moveTo(x, y - 22); cx.lineTo(x, y - 12); cx.moveTo(x, y + 12); cx.lineTo(x, y + 22); cx.lineWidth = 1.5; cx.strokeStyle = "rgba(255,255,255,.8)"; cx.stroke(); }
        const lab = SHORT[i], tw = cx.measureText(lab).width, lx = Math.min(cv.width - tw - 6, x + 12);
        cx.fillStyle = "rgba(0,0,0,.65)"; cx.fillRect(lx - 3, y - 27, tw + 6, 21); cx.fillStyle = col; cx.fillText(lab, lx, y - 16);
      }
    };
    const say = () => {
      $("#ask").innerHTML = st.sel >= 0 ? "Now tap where the <b>" + PRETTY[st.sel] + "</b> really is, or drag it there. (Tap the same ring again to cancel.)" : "Is each small ring on its joint? If yes, press the big button. If not, drag the ring onto the joint, or tap the ring and then tap the joint. The two <b>hand</b> rings (red) are only my rough guess: drag each to the middle of the palm.";
    };
    const loadFrame = () => new Promise(ok => {
      const it = st.items[st.i]; const hg = (w, e) => (it.kp[w][2] > 0.05 && it.kp[e][2] > 0.05) ? [it.kp[w][0] + (it.kp[w][0] - it.kp[e][0]) * 0.3, it.kp[w][1] + (it.kp[w][1] - it.kp[e][1]) * 0.3, 0.3] : [0, 0, 0], ext = it.kp.map(p => p.slice()).concat([hg(9, 7), hg(10, 8)]);
      st.cur = { w: it.w, h: it.h, kp: ext, orig: ext.map(p => p.slice()), touched: new Set(), hidden: new Set(), src: it.src };
      st.sel = -1; st.hist = []; st.view = st.base = makeView(it.kp); const im = new Image(); im.onload = () => { st.img = im; ok(); }; im.src = it.img;
    });
    const show = async () => {
      if (st.i >= st.items.length) return finish();
      await loadFrame(); lsSet("bd_label_pos_" + st.pack, st.i);
      $("#prog").textContent = "Set " + st.pack + ": frame " + (st.i + 1) + " of " + st.items.length;
      draw(); say(); st.busy = false;
    };
    const finish = async () => {
      const done = lsGet("bd_label_done", []); if (done.indexOf(st.pack) < 0) done.push(st.pack); lsSet("bd_label_done", done);
      $("#work").hidden = true; $("#intro").hidden = false; await refresh(); $("#cnt").textContent += "  Set " + st.pack + " finished. Great work!";
    };
    const openPack = async n => {
      $("#cnt").textContent = "Loading set " + n + "...";
      try {
        const r = await fetch("review/pack0" + n + ".json"); if (!r.ok) throw new Error("not found");
        const d = await r.json(); st.items = d.items; st.pack = n; st.i = Math.min(lsGet("bd_label_pos_" + n, 0), st.items.length);
        $("#intro").hidden = true; $("#work").hidden = false; await show();
      } catch (e) { $("#cnt").textContent = "I couldn't load that set. Check your internet and try again."; }
    };
    const advance = async () => { st.i++; st.busy = true; await show(); };
    const save = async () => {
      if (!st.cur || st.busy) return; st.busy = true;
      const keySet = new Set(KEY);
      const enc = (p, i, need) => keySet.has(i) && !st.cur.hidden.has(i) && p[2] > 0.05 && (!need || st.cur.touched.has(i)) ? [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10, 1] : [0, 0, 0];
      const kp = st.cur.kp.slice(0, 26).map((p, i) => enc(p, i, false)), hand = [enc(st.cur.kp[26], 26, true), enc(st.cur.kp[27], 27, true)];   // hands only count once you have moved them
      await DB.add({ img: st.items[st.i].img, w: st.cur.w, h: st.cur.h, kp, hand, src: st.cur.src, made: Date.now() });
      await refresh(); await advance();
    };

    // tap-then-tap (select a ring, tap where it belongs) OR drag a ring straight onto the joint
    const pt = e => { const r = cv.getBoundingClientRect(), sx = (e.clientX - r.left) * cv.width / r.width, sy = (e.clientY - r.top) * cv.height / r.height; return { sx, sy, ix: st.view.x + sx * st.view.w / cv.width, iy: st.view.y + sy * st.view.h / cv.height }; };
    const nearest = (sx, sy) => { let best = -1, bd = 46; for (const i of KEY) { const p = st.cur.kp[i]; if (p[2] <= 0) continue; const s = toScreen(p), d = Math.hypot(s[0] - sx, s[1] - sy); if (d < bd) { bd = d; best = i; } } return best; };
    const snap = i => { st.hist.push({ i, p: st.cur.kp[i].slice(), t: st.cur.touched.has(i), h: st.cur.hidden.has(i) }); };
    const undoOne = () => {
      if (!st.cur) return; const a = st.hist.pop();
      if (!a) { $("#ask").innerHTML = "Nothing to undo on this frame."; return; }
      st.cur.kp[a.i] = a.p; a.t ? st.cur.touched.add(a.i) : st.cur.touched.delete(a.i); a.h ? st.cur.hidden.add(a.i) : st.cur.hidden.delete(a.i);
      st.sel = -1; draw(); $("#ask").innerHTML = "Undone: <b>" + PRETTY[a.i] + "</b> is back where it was." + (st.hist.length ? " (Press Undo again to go back further.)" : "");
    };
    let drag = null;
    cv.addEventListener("pointerdown", e => {
      if (!st.cur || st.busy) return; e.preventDefault();
      const q = pt(e), best = nearest(q.sx, q.sy);
      drag = { best, x0: q.sx, y0: q.sy, moved: false };
      if (best >= 0 && (st.sel < 0 || best === st.sel)) { try { cv.setPointerCapture(e.pointerId); } catch (x) { } }
    });
    cv.addEventListener("pointermove", e => {
      if (!drag || drag.best < 0 || !st.cur) return;
      if (st.sel >= 0 && st.sel !== drag.best) return;
      const q = pt(e);
      if (!drag.moved && Math.hypot(q.sx - drag.x0, q.sy - drag.y0) < 10) return;
      if (!drag.moved) snap(drag.best);   // ONE undo step per drag, taken before the ring first moves
      drag.moved = true; st.sel = drag.best;
      st.cur.kp[drag.best] = [q.ix, q.iy, 1]; st.cur.touched.add(drag.best); st.cur.hidden.delete(drag.best);
      draw(); say();
    });
    cv.addEventListener("pointerup", e => {
      if (!drag || !st.cur || st.busy) { drag = null; return; }
      const d = drag; drag = null;
      if (d.moved) { st.sel = -1; draw(); say(); return; }          // finished a drag
      const q = pt(e), best = nearest(q.sx, q.sy);
      if (st.sel >= 0) {
        if (best === st.sel) st.sel = -1;                            // tapped the same ring again: cancel
        else { snap(st.sel); st.cur.kp[st.sel] = [q.ix, q.iy, 1]; st.cur.touched.add(st.sel); st.cur.hidden.delete(st.sel); st.sel = -1; }
      } else if (best >= 0) st.sel = best;
      draw(); say();
    });
    cv.addEventListener("pointercancel", () => { drag = null; });
    $("#save").onclick = save;
    $("#skip").onclick = () => { if (!st.busy) advance(); };
    $("#undo").onclick = undoOne;
    $("#cant").onclick = () => { if (st.sel < 0) { $("#ask").innerHTML = "First tap the dot for the body part you can't see, then press Delete or this button."; return; } snap(st.sel); st.cur.hidden.add(st.sel); st.cur.kp[st.sel] = st.cur.kp[st.sel].slice(); st.cur.kp[st.sel][2] = 0; st.cur.touched.add(st.sel); st.sel = -1; zoomTo(-1); draw(); say(); };
    $("#done").onclick = async () => { $("#work").hidden = true; $("#intro").hidden = false; await refresh(); };
    document.addEventListener("keydown", function kd(e) {
      if (!document.getElementById("cv")) { document.removeEventListener("keydown", kd); return; }
      if ($("#work").hidden) return;
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); save(); }
      else if (e.key === "s" || e.key === "S") { if (!st.busy) advance(); }
      else if (e.key === "u" || e.key === "U" || ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z"))) { e.preventDefault(); undoOne(); }
      else if (e.key === "h" || e.key === "H" || e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); $("#cant").onclick(); }
      else if (e.key === "Escape") { st.sel = -1; zoomTo(-1); draw(); say(); }
    });
    // Import a labels file made on another device: adds its frames to this device and ticks off the matching sets
    $("#imp").onclick = () => $("#impf").click();
    $("#impf").onchange = async e => {
      const f = e.target.files[0]; e.target.value = ""; if (!f) return;
      $("#cnt").textContent = "Reading file...";
      try {
        const d = JSON.parse(await f.text()); const its = (d.items || []).filter(i => i && i.img && Array.isArray(i.kp) && i.kp.length === 26);
        if (!its.length) throw new Error("no frames");
        const have = new Set((await DB.all()).map(i => i.img)); let added = 0;
        for (const it of its) if (!have.has(it.img)) { await DB.add({ img: it.img, w: it.w, h: it.h, kp: it.kp, hand: it.hand || null, src: "imported", made: Date.now() }); have.add(it.img); added++; }
        const mine = new Set(its.map(i => i.img)), done = lsGet("bd_label_done", []), report = [];
        for (let n = 1; n <= PACKS; n++) {
          let pk; try { const r = await fetch("review/pack0" + n + ".json"); if (!r.ok) continue; pk = (await r.json()).items; } catch (x) { continue; }
          const flags = pk.map(it => mine.has(it.img)), c = flags.filter(Boolean).length; if (!c) continue;
          if (c === pk.length) { if (done.indexOf(n) < 0) done.push(n); report.push("Set " + n + " (all " + c + ")"); }
          else { let lead = 0; while (lead < flags.length && flags[lead]) lead++; if (lead > lsGet("bd_label_pos_" + n, 0)) lsSet("bd_label_pos_" + n, lead); report.push("Set " + n + " (" + c + " of " + pk.length + ")"); }
        }
        lsSet("bd_label_done", done); await refresh();
        $("#cnt").textContent += "  Imported " + added + " new frames" + (added < its.length ? " (" + (its.length - added) + " were already here)" : "") + ". Ticked off: " + (report.join(", ") || "none of the sets matched") + ".";
      } catch (x) { $("#cnt").textContent = "That doesn't look like a BreakDecode labels file."; }
    };
    $("#dl").onclick = async () => {
      const items = await DB.all(), blob = new Blob([JSON.stringify({ version: 1, items: items.map(i => ({ img: i.img, w: i.w, h: i.h, kp: i.kp, hand: i.hand || null })) })], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "breakdecode-labels-" + new Date().toISOString().slice(0, 10) + ".json"; document.body.appendChild(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(a.href); }, 4000);
    };
    $("#clr").onclick = async () => { if (confirm("Delete all " + st.saved + " saved frames from this device?")) { await DB.clear(); refresh(); } };
    refresh();
  }

  window.BDLabel = { screen };
})();
