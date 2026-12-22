// FILE NAME: label.js
// "Teach the model" page. Pick one of your videos, the app finds the frames it was least sure about, and you drag the wrong joints
// into the right place. Saved frames are kept on this phone; "Download my labels" gives you one file for the training on your PC.
(function () {
  "use strict";
  const NAMES = ["nose", "left eye", "right eye", "left ear", "right ear", "left shoulder", "right shoulder", "left elbow", "right elbow", "left wrist", "right wrist",
    "left hip", "right hip", "left knee", "right knee", "left ankle", "right ankle", "top of head", "neck", "middle of hips", "left big toe", "right big toe",
    "left small toe", "right small toe", "left heel", "right heel"];
  const BONES = [[5, 6], [5, 7], [7, 9], [6, 8], [8, 10], [5, 11], [6, 12], [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [17, 18], [15, 24], [16, 25], [15, 20], [16, 21]];
  const MAINH = [5, 6, 9, 10, 11, 12, 13, 14, 15, 16];
  const MAXSIDE = 1024;
  const E = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---- the saved frames live in their own little database on this phone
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

  function screen() {
    return {
      css: ".lb canvas{display:block;width:100%;border-radius:18px;border:1px solid var(--line);background:#000;touch-action:none}.lb .row{display:flex;gap:10px;margin-top:10px}.lb .row .btn{margin-top:0}.lb .sel2{padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.06);border:1px solid var(--line);font-size:14px;margin-top:10px}.lb input[type=range]{width:100%;margin-top:12px}.lb .cnt{font-family:'Space Mono',monospace;font-size:12px;color:var(--mint);margin:6px 0}.lb .btn.sm{padding:13px;font-size:15px}.lb .btn.red{background:linear-gradient(90deg,#ff8a8a,#ff6b6b)}",
      html: "<a class='back' href='#/settings'>&larr; Settings</a><div class='mono'>TEACH THE MODEL</div><h1>Fix <em>the joints.</em></h1>" +
        "<div class='lb'>" +
        "<div class='card' id='intro'><p>Pick one of your own videos. I'll find the frames I was least sure about. On each one, drag any wrong dot onto the right spot, then tap Save. Start with about 20, then do more over time. The more you fix, the smarter your model gets.</p>" +
        "<input type='file' accept='video/*' id='file'><div class='cnt' id='cnt'></div>" +
        "<button type='button' class='btn ghost' id='dl' hidden>Download my labels</button><button type='button' class='btn ghost' id='clr' hidden>Delete all saved frames</button></div>" +
        "<div id='work' hidden><div class='cnt' id='prog'></div><canvas id='cv'></canvas><div class='sel2' id='info'>Tap a dot to pick it, then drag it. Drag the picture's dots with your finger.</div>" +
        "<div class='row'><button type='button' class='btn ghost sm' id='hide'>Can't see it</button><button type='button' class='btn ghost sm' id='reset'>Undo changes</button></div>" +
        "<input type='range' id='scrub' min='0' max='1000' value='0' hidden>" +
        "<div class='row'><button type='button' class='btn ghost sm' id='skip'>Skip</button><button type='button' class='btn sm' id='save'>Save and next</button></div>" +
        "<div class='row'><button type='button' class='btn ghost sm' id='manual'>Pick my own frame</button><button type='button' class='btn ghost sm' id='done'>Finish</button></div></div></div>",
      init
    };
  }

  function init() {
    const $ = s => document.querySelector(s);
    const st = { video: null, url: null, dur: 0, queue: [], cur: null, sel: -1, cvs: document.createElement("canvas"), W: 0, H: 0, busy: false, manual: false, saved: 0 };
    const cv = $("#cv"), cx = cv.getContext("2d");
    const refresh = async () => {
      try { st.saved = await DB.count(); } catch (e) { st.saved = 0; }
      $("#cnt").textContent = st.saved ? "Saved frames: " + st.saved + (st.saved < 300 ? "  (aim for 300 or more)" : "  (good amount!)") : "";
      $("#dl").hidden = !st.saved; $("#clr").hidden = !st.saved;
    };
    refresh();

    const seek = t => new Promise(ok => { const v = st.video; const f = () => { v.removeEventListener("seeked", f); ok(); }; v.addEventListener("seeked", f); v.currentTime = Math.min(Math.max(0, t), Math.max(0, st.dur - 0.05)); });
    const grab = () => { st.cvs.getContext("2d").drawImage(st.video, 0, 0, st.W, st.H); };
    const guess = async () => {
      const full = { x0: 0, y0: 0, x1: st.W, y1: st.H };
      let kp = await BDRtm.estimate(st.cvs, st.cur && st.cur.box ? st.cur.box : full), qq = q(toKp(kp));
      const b = boxOf(toKp(kp));
      if (b) { const k2 = await BDRtm.estimate(st.cvs, b); if (q(toKp(k2)) >= qq - 0.02) kp = k2; }
      return toKp(kp);
    };

    const draw = () => {
      if (!st.cur) return;
      const sc = cv.width / st.W;
      cx.drawImage(st.cvs, 0, 0, cv.width, cv.height);
      const kp = st.cur.kp;
      cx.lineWidth = 3; cx.strokeStyle = "rgba(92,255,196,.8)";
      for (const [a, b] of BONES) { if (kp[a][2] <= 0 || kp[b][2] <= 0) continue; cx.beginPath(); cx.moveTo(kp[a][0] * sc, kp[a][1] * sc); cx.lineTo(kp[b][0] * sc, kp[b][1] * sc); cx.stroke(); }
      kp.forEach((p, i) => {
        if (p[2] <= 0 && !st.cur.hidden.has(i)) return;
        const hid = st.cur.hidden.has(i), isSel = i === st.sel;
        cx.beginPath(); cx.arc(p[0] * sc, p[1] * sc, isSel ? 13 : 9, 0, 7);
        cx.fillStyle = hid ? "rgba(120,120,120,.8)" : (st.cur.touched.has(i) ? "#5cffc4" : (st.cur.orig[i][2] < 0.4 ? "#ff6b6b" : "#4fd8ff")); cx.fill();
        cx.lineWidth = 2.5; cx.strokeStyle = "#04110d"; cx.stroke();
      });
      if (st.drag >= 0) {   // magnifier, so your finger doesn't hide the spot
        const p = kp[st.drag], R = 60, Z = 3, ox = p[0] * sc < cv.width / 2 ? cv.width - 2 * R - 8 : 8, oy = 8;
        cx.save(); cx.beginPath(); cx.rect(ox, oy, 2 * R, 2 * R); cx.clip();
        cx.drawImage(st.cvs, p[0] - R / Z / sc, p[1] - R / Z / sc, 2 * R / Z / sc, 2 * R / Z / sc, ox, oy, 2 * R, 2 * R);
        cx.restore(); cx.strokeStyle = "#5cffc4"; cx.lineWidth = 2; cx.strokeRect(ox, oy, 2 * R, 2 * R);
        cx.beginPath(); cx.moveTo(ox + R - 10, oy + R); cx.lineTo(ox + R + 10, oy + R); cx.moveTo(ox + R, oy + R - 10); cx.lineTo(ox + R, oy + R + 10); cx.stroke();
      }
    };
    const info = () => {
      $("#info").textContent = st.sel >= 0 ? (st.cur.hidden.has(st.sel) ? NAMES[st.sel] + ": marked as not visible" : "Selected: " + NAMES[st.sel] + ". Drag it to the right spot.") : "Tap a dot to pick it, then drag it. Red dots are the ones I was least sure about.";
    };

    const show = async item => {
      st.busy = true; $("#info").textContent = "Finding the body...";
      await seek(item.t); grab();
      st.cur = { t: item.t, box: null, kp: [], orig: [], touched: new Set(), hidden: new Set() };
      const kp = await guess();
      st.cur.kp = kp.map(p => p.slice()); st.cur.orig = kp.map(p => p.slice());
      st.sel = -1; st.drag = -1; st.busy = false; draw(); info();
      $("#prog").textContent = st.manual ? "Your own frame at " + item.t.toFixed(1) + "s" : "Frame " + (st.total - st.queue.length) + " of " + st.total;
    };
    const next = async () => {
      if (st.manual) return;
      if (!st.queue.length) { $("#work").hidden = true; $("#intro").hidden = false; await refresh(); $("#cnt").textContent += "  All frames of this video done. Pick another video or download your labels."; return; }
      await show(st.queue.shift());
    };

    const pos = e => { const r = cv.getBoundingClientRect(), sc = st.W / r.width; const t = e.touches ? e.touches[0] : e; return [(t.clientX - r.left) * sc, (t.clientY - r.top) * sc]; };
    const down = e => {
      if (!st.cur || st.busy) return; e.preventDefault();
      const [x, y] = pos(e), r = cv.getBoundingClientRect(), tol = 34 * st.W / r.width;
      let best = -1, bd = tol;
      st.cur.kp.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = i; } });
      st.sel = best; st.drag = best;
      if (best >= 0 && st.cur.hidden.has(best)) { st.cur.hidden.delete(best); st.cur.kp[best][2] = 1; }
      draw(); info();
    };
    const move = e => {
      if (st.drag < 0 || !st.cur) return; e.preventDefault();
      const [x, y] = pos(e), p = st.cur.kp[st.drag];
      p[0] = Math.max(0, Math.min(st.W, x)); p[1] = Math.max(0, Math.min(st.H, y)); p[2] = 1; st.cur.touched.add(st.drag); draw();
    };
    const up = () => { st.drag = -1; draw(); };
    cv.addEventListener("touchstart", down, { passive: false }); cv.addEventListener("touchmove", move, { passive: false }); cv.addEventListener("touchend", up);
    cv.addEventListener("mousedown", down); window.addEventListener("mousemove", move); window.addEventListener("mouseup", up);

    $("#hide").onclick = () => { if (st.sel < 0 || !st.cur) return; st.cur.hidden.add(st.sel); st.cur.kp[st.sel][2] = 0; st.cur.touched.add(st.sel); draw(); info(); };
    $("#reset").onclick = () => { if (!st.cur) return; st.cur.kp = st.cur.orig.map(p => p.slice()); st.cur.touched.clear(); st.cur.hidden.clear(); st.sel = -1; draw(); info(); };
    $("#skip").onclick = () => { if (!st.busy) next(); };
    $("#done").onclick = async () => { $("#work").hidden = true; $("#intro").hidden = false; st.manual = false; await refresh(); };
    $("#manual").onclick = () => { st.manual = true; $("#scrub").hidden = false; $("#prog").textContent = "Slide to the frame you want, then let go."; };
    $("#scrub").onchange = async e => { if (st.manual && !st.busy) await show({ t: st.dur * (+e.target.value) / 1000 }); };
    $("#save").onclick = async () => {
      if (!st.cur || st.busy) return; st.busy = true;
      const s = Math.min(1, MAXSIDE / Math.max(st.W, st.H)), c = document.createElement("canvas"); c.width = Math.round(st.W * s); c.height = Math.round(st.H * s);
      c.getContext("2d").drawImage(st.cvs, 0, 0, c.width, c.height);
      const kp = st.cur.kp.map((p, i) => [Math.round(p[0] * s * 10) / 10, Math.round(p[1] * s * 10) / 10, st.cur.hidden.has(i) ? 0 : (p[2] > 0.05 ? 1 : 0)]);
      await DB.add({ img: c.toDataURL("image/jpeg", 0.85), w: c.width, h: c.height, kp, touched: st.cur.touched.size, made: Date.now() });
      st.busy = false; await refresh();
      if (st.manual) { $("#info").textContent = "Saved. Slide to another frame."; } else await next();
    };
    $("#dl").onclick = async () => {
      const items = await DB.all(), blob = new Blob([JSON.stringify({ version: 1, items: items.map(i => ({ img: i.img, w: i.w, h: i.h, kp: i.kp })) })], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "breakdecode-labels-" + new Date().toISOString().slice(0, 10) + ".json"; document.body.appendChild(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(a.href); }, 4000);
    };
    $("#clr").onclick = async () => { if (confirm("Delete all " + st.saved + " saved frames from this phone?")) { await DB.clear(); refresh(); } };

    $("#file").onchange = async e => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      $("#cnt").textContent = "Getting the model ready (the first time it downloads)...";
      try {
        await BDRtm.load(p => { $("#cnt").textContent = "Getting the model ready... " + Math.round(p * 100) + "%"; }, "small");
        if (st.url) URL.revokeObjectURL(st.url);
        const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "auto"; st.url = URL.createObjectURL(f); v.src = st.url; st.video = v;
        await new Promise((ok, no) => { v.onloadedmetadata = ok; v.onerror = () => no(new Error("This phone couldn't open that video.")); });
        st.dur = v.duration; const s = Math.min(1, MAXSIDE / Math.max(v.videoWidth, v.videoHeight));
        st.W = Math.round(v.videoWidth * s); st.H = Math.round(v.videoHeight * s); st.cvs.width = st.W; st.cvs.height = st.H; cv.width = Math.min(st.W, 900); cv.height = Math.round(cv.width * st.H / st.W);
        // look at the whole video quickly and pick the frames the model was least sure about
        const n = Math.min(80, Math.max(8, Math.floor(st.dur / 0.25))), probe = [];
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) * st.dur / n; await seek(t); grab();
          st.cur = null; const kp = await guess(); probe.push({ t, q: q(kp) });
          $("#cnt").textContent = "Looking for hard frames... " + Math.round((i + 1) / n * 100) + "%";
        }
        const hard = probe.slice().sort((a, b) => a.q - b.q).slice(0, 14), rest = probe.filter(p => !hard.includes(p)), pick = hard.concat(rest.filter((_, i) => i % Math.max(1, Math.floor(rest.length / 6)) === 0).slice(0, 6));
        st.queue = pick.sort((a, b) => a.t - b.t); st.total = st.queue.length; st.manual = false; $("#scrub").hidden = true;
        $("#intro").hidden = true; $("#work").hidden = false; await next();
      } catch (err) { $("#cnt").textContent = "Something went wrong: " + (err && err.message || err) + " (the Pro engine has to be installed for this page)"; }
    };
  }

  window.BDLabel = { screen };
})();
