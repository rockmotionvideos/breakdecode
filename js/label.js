// FILE NAME: label.js
// "Teach the model" page, the simple version. Pick one of your videos. The app finds frames it was unsure about and asks you,
// one body part at a time: "Is this your left hand?" Tap Yes, or tap the right spot. Saved frames stay on this device;
// "Download my labels" gives you one file for the training on your PC.
(function () {
  "use strict";
  // the 15 body points that matter for judging (the model has 26; the rest are simply left out of the training)
  const KEY = [17, 9, 10, 15, 16, 24, 25, 11, 12, 13, 14, 5, 6, 7, 8];
  const PRETTY = { 17: "HEAD (top of the head)", 5: "LEFT SHOULDER", 6: "RIGHT SHOULDER", 7: "LEFT ELBOW", 8: "RIGHT ELBOW", 9: "LEFT HAND", 10: "RIGHT HAND", 11: "LEFT HIP", 12: "RIGHT HIP", 13: "LEFT KNEE", 14: "RIGHT KNEE", 15: "LEFT ANKLE", 16: "RIGHT ANKLE", 24: "LEFT HEEL", 25: "RIGHT HEEL" };
  const SHORT = { 17: "head", 5: "L sh", 6: "R sh", 7: "L elb", 8: "R elb", 9: "L hand", 10: "R hand", 11: "L hip", 12: "R hip", 13: "L knee", 14: "R knee", 15: "L ank", 16: "R ank", 24: "L heel", 25: "R heel" };
  const LEFT = new Set([5, 7, 9, 11, 13, 15, 24]);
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

  function screen() {
    return {
      css: ".lb canvas{display:block;width:100%;border-radius:18px;border:1px solid var(--line);background:#000;touch-action:manipulation}.lb .row{display:flex;gap:10px;margin-top:10px}.lb .row .btn{margin-top:0}.lb .ask{padding:16px;border-radius:18px;background:rgba(92,255,196,.1);border:1px solid rgba(92,255,196,.35);font-size:18px;line-height:1.35;margin-top:12px}.lb .ask b{color:var(--mint)}.lb .ask small{display:block;margin-top:6px;color:var(--dim);font-size:13px}.lb input[type=range]{width:100%;margin-top:12px}.lb .cnt{font-family:'Space Mono',monospace;font-size:12px;color:var(--mint);margin:8px 0}.lb .btn.sm{padding:15px 10px;font-size:16px}.lb .tiny{background:none;border:0;color:var(--dim);font:13px 'Space Grotesk',sans-serif;text-decoration:underline;padding:12px 6px;cursor:pointer}",
      html: "<a class='back' href='#/settings'>&larr; Settings</a><div class='mono'>TEACH THE MODEL</div><h1>Teach <em>it you.</em></h1>" +
        "<div class='lb'>" +
        "<div class='card' id='intro'><p>Pick one of your breaking videos. I'll show you frames where I wasn't sure, and ask about one body part at a time. You just tap <b>Yes</b>, or tap the right spot on the picture. About 20 frames takes a few minutes.</p>" +
        "<input type='file' accept='video/*' id='file'><div class='cnt' id='cnt'></div>" +
        "<button type='button' class='btn ghost' id='dl' hidden>Download my labels</button><button type='button' class='btn ghost' id='clr' hidden>Delete all saved frames</button></div>" +
        "<div id='work' hidden><div class='cnt' id='prog'></div><canvas id='cv'></canvas>" +
        "<div class='ask' id='ask'></div>" +
        "<div class='row' id='r1'><button type='button' class='btn sm' id='yes'>Yes, that's right</button><button type='button' class='btn ghost sm' id='no'>No, I'll tap it</button></div>" +
        "<div class='row' id='r2'><button type='button' class='btn ghost sm' id='cant'>I can't see it</button><button type='button' class='btn ghost sm' id='undo'>Undo this frame</button></div>" +
        "<div class='row' id='r3' hidden><button type='button' class='btn sm' id='save'>Save and next frame</button></div>" +
        "<input type='range' id='scrub' min='0' max='1000' value='0' hidden>" +
        "<div class='row'><button type='button' class='tiny' id='skip'>Skip this frame</button><button type='button' class='tiny' id='manual'>Pick my own frame</button><button type='button' class='tiny' id='done'>Finish</button></div></div></div>",
      init
    };
  }

  function init() {
    const $ = s => document.querySelector(s);
    const st = { video: null, url: null, dur: 0, queue: [], cur: null, cvs: document.createElement("canvas"), W: 0, H: 0, busy: false, manual: false, saved: 0, total: 0, steps: [], si: 0, place: false, view: null };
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
      let kp = await BDRtm.estimate(st.cvs, full), qq = q(toKp(kp));
      const b = boxOf(toKp(kp));
      if (b) { const k2 = await BDRtm.estimate(st.cvs, b); if (q(toKp(k2)) >= qq - 0.02) kp = k2; }
      return toKp(kp);
    };
    // zoom in on the dancer so the dots are big enough to see and tap
    const makeView = kp => {
      const b = boxOf(kp) || { x0: 0, y0: 0, x1: st.W, y1: st.H };
      let w = (b.x1 - b.x0) * 1.15, h = (b.y1 - b.y0) * 1.15; const cxm = (b.x0 + b.x1) / 2, cym = (b.y0 + b.y1) / 2, a = 4 / 3;
      if (w / h > a) h = w / a; else w = h * a;
      w = Math.max(w, 160); h = w / a;
      return { x: cxm - w / 2, y: cym - h / 2, w, h };
    };
    const toScreen = p => [(p[0] - st.view.x) * cv.width / st.view.w, (p[1] - st.view.y) * cv.height / st.view.h];

    const draw = () => {
      if (!st.cur) return;
      const v = st.view;
      cx.fillStyle = "#000"; cx.fillRect(0, 0, cv.width, cv.height);
      cx.drawImage(st.cvs, v.x, v.y, v.w, v.h, 0, 0, cv.width, cv.height);
      const kp = st.cur.kp, active = st.steps[st.si];
      cx.lineWidth = 3; cx.strokeStyle = "rgba(255,255,255,.55)";
      for (const [a, b] of BONES) { if (kp[a][2] <= 0 || kp[b][2] <= 0) continue; const A = toScreen(kp[a]), B = toScreen(kp[b]); cx.beginPath(); cx.moveTo(A[0], A[1]); cx.lineTo(B[0], B[1]); cx.stroke(); }
      cx.font = "600 15px sans-serif"; cx.textBaseline = "middle";
      for (const i of KEY) {
        const p = kp[i]; if (p[2] <= 0) continue;
        const [x, y] = toScreen(p), on = i === active, col = LEFT.has(i) ? "#4fd8ff" : "#ffb347";
        if (on) { cx.beginPath(); cx.arc(x, y, 30, 0, 7); cx.fillStyle = "rgba(255,255,255,.18)"; cx.fill(); cx.lineWidth = 4; cx.strokeStyle = "#fff"; cx.stroke(); }
        cx.beginPath(); cx.arc(x, y, on ? 11 : 8, 0, 7); cx.fillStyle = on ? "#5cffc4" : col; cx.fill(); cx.lineWidth = 2.5; cx.strokeStyle = "#04110d"; cx.stroke();
        const lab = SHORT[i], tw = cx.measureText(lab).width, lx = Math.min(cv.width - tw - 6, x + 14);
        cx.fillStyle = "rgba(0,0,0,.65)"; cx.fillRect(lx - 3, y - 11, tw + 6, 22); cx.fillStyle = on ? "#5cffc4" : col; cx.fillText(lab, lx, y);
      }
    };
    const ask = () => {
      const a = st.steps[st.si], el = $("#ask");
      $("#r1").hidden = !(a != null) || st.place; $("#r2").hidden = false; $("#r3").hidden = a != null;
      $("#cant").hidden = a == null;
      if (a == null) { el.innerHTML = st.steps.length ? "<b>All checked.</b> Tap <b>Save</b>, or tap any dot on the picture to fix it." : "<b>I'm fairly sure about this one.</b> Look at the dots. If they're on the right body parts, tap <b>Save</b>. Tap any dot to fix it."; return; }
      if (st.place) { el.innerHTML = "Tap where the <b>" + PRETTY[a] + "</b> is on the picture.<small>Left and right mean the dancer's own left and right.</small>"; return; }
      el.innerHTML = "Is the big white dot on the dancer's <b>" + PRETTY[a] + "</b>?<small>Step " + (st.si + 1) + " of " + st.steps.length + ". Left and right mean the dancer's own left and right.</small>";
    };
    const advance = () => { st.place = false; st.si++; draw(); ask(); };

    const show = async item => {
      st.busy = true; $("#ask").textContent = "Finding the body..."; $("#r1").hidden = true; $("#r2").hidden = true; $("#r3").hidden = true;
      await seek(item.t); grab();
      const kp = await guess();
      st.cur = { t: item.t, kp: kp.map(p => p.slice()), orig: kp.map(p => p.slice()), hidden: new Set() };
      st.view = makeView(kp);
      st.steps = KEY.filter(i => kp[i][2] < 0.5).sort((a, b) => kp[a][2] - kp[b][2] || IMPORTANCE.indexOf(a) - IMPORTANCE.indexOf(b)).slice(0, 6);
      st.si = 0; st.place = false; st.busy = false;
      $("#prog").textContent = st.manual ? "Your own frame at " + item.t.toFixed(1) + "s" : "Frame " + (st.total - st.queue.length) + " of " + st.total;
      draw(); ask();
    };
    const next = async () => {
      if (st.manual) return;
      if (!st.queue.length) { $("#work").hidden = true; $("#intro").hidden = false; await refresh(); $("#cnt").textContent += "  Finished this video. Pick another one, or download your labels."; return; }
      await show(st.queue.shift());
    };

    cv.addEventListener("click", e => {
      if (!st.cur || st.busy) return;
      const r = cv.getBoundingClientRect(), sx = (e.clientX - r.left) * cv.width / r.width, sy = (e.clientY - r.top) * cv.height / r.height;
      const ix = st.view.x + sx * st.view.w / cv.width, iy = st.view.y + sy * st.view.h / cv.height;
      if (st.place) {
        const a = st.steps[st.si]; st.cur.kp[a] = [ix, iy, 1]; st.cur.hidden.delete(a); advance(); return;
      }
      // not placing: tapping a dot picks it to fix
      let best = -1, bd = 36;
      for (const i of KEY) { const p = st.cur.kp[i]; if (p[2] <= 0) continue; const s = toScreen(p), d = Math.hypot(s[0] - sx, s[1] - sy); if (d < bd) { bd = d; best = i; } }
      if (best >= 0) { let k = st.steps.indexOf(best); if (k < 0) { st.steps.splice(st.si, 0, best); k = st.si; } st.si = k; st.place = true; draw(); ask(); }
    });
    $("#yes").onclick = () => { if (!st.busy) advance(); };
    $("#no").onclick = () => { if (!st.busy) { st.place = true; draw(); ask(); } };
    $("#cant").onclick = () => { const a = st.steps[st.si]; if (a == null) return; st.cur.hidden.add(a); st.cur.kp[a][2] = 0; advance(); };
    $("#undo").onclick = () => { if (!st.cur) return; st.cur.kp = st.cur.orig.map(p => p.slice()); st.cur.hidden.clear(); st.si = 0; st.place = false; draw(); ask(); };
    $("#skip").onclick = () => { if (!st.busy) next(); };
    $("#done").onclick = async () => { $("#work").hidden = true; $("#intro").hidden = false; st.manual = false; await refresh(); };
    $("#manual").onclick = () => { st.manual = true; $("#scrub").hidden = false; $("#prog").textContent = "Slide to the frame you want, then let go."; };
    $("#scrub").onchange = async e => { if (st.manual && !st.busy) await show({ t: st.dur * (+e.target.value) / 1000 }); };
    $("#save").onclick = async () => {
      if (!st.cur || st.busy) return; st.busy = true;
      const s = Math.min(1, MAXSIDE / Math.max(st.W, st.H)), c = document.createElement("canvas"); c.width = Math.round(st.W * s); c.height = Math.round(st.H * s);
      c.getContext("2d").drawImage(st.cvs, 0, 0, c.width, c.height);
      const keySet = new Set(KEY);
      const kp = st.cur.kp.map((p, i) => keySet.has(i) && !st.cur.hidden.has(i) && p[2] > 0.05 ? [Math.round(p[0] * s * 10) / 10, Math.round(p[1] * s * 10) / 10, 1] : [0, 0, 0]);
      await DB.add({ img: c.toDataURL("image/jpeg", 0.85), w: c.width, h: c.height, kp, made: Date.now() });
      st.busy = false; await refresh();
      if (st.manual) { $("#ask").innerHTML = "<b>Saved.</b> Slide to another frame."; $("#r1").hidden = true; $("#r3").hidden = true; } else await next();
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
        await new Promise((ok, no) => { v.onloadedmetadata = ok; v.onerror = () => no(new Error("This device couldn't open that video.")); });
        st.dur = v.duration; const s = Math.min(1, MAXSIDE / Math.max(v.videoWidth, v.videoHeight));
        st.W = Math.round(v.videoWidth * s); st.H = Math.round(v.videoHeight * s); st.cvs.width = st.W; st.cvs.height = st.H; cv.width = 900; cv.height = 675;
        // look at the whole video quickly and pick the frames the model was least sure about
        const n = Math.min(80, Math.max(8, Math.floor(st.dur / 0.25))), probe = [];
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) * st.dur / n; await seek(t); grab();
          const kp = await guess(); probe.push({ t, q: q(kp) });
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
