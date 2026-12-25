// FILE NAME: coach.js
// "Coach it" page: you pick your flare videos, watch each one, and tap the first, second and third thing you would tell the dancer.
// It remembers which videos you have already coached (videos themselves are never stored), and "Download my coaching" gives one file.
(function () {
  "use strict";
  const ISSUES = [
    ["hands", "Both hands on the floor at the start"],
    ["onward", "Stops after one round"],
    ["start", "Legs too closed at the start"],
    ["legs", "Legs not wide enough in the flare"],
    ["kick", "Not kicking toward the head"],
    ["drop", "Knees drop between flares"],
    ["lift", "Hips too low"],
    ["flip", "Not getting upside down"],
    ["momentum", "Needs more momentum"],
    ["clean", "Nothing to fix, clean flare"],
  ];
  const NAME = Object.fromEntries(ISSUES);
  const $ = (s, r) => (r || document).querySelector(s);
  const E = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const fp = f => f.name + "|" + f.size + "|" + f.lastModified;

  const DB = (() => {
    let p = null;
    const open = () => p || (p = new Promise((ok, no) => { const r = indexedDB.open("breakdecode_coach", 1); r.onupgradeneeded = () => r.result.createObjectStore("notes", { keyPath: "fp" }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
    const tx = (mode, fn) => open().then(db => new Promise((ok, no) => { const t = db.transaction("notes", mode), q = fn(t.objectStore("notes")); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); }));
    return { put: n => tx("readwrite", s => s.put(n)), all: () => tx("readonly", s => s.getAll()), del: k => tx("readwrite", s => s.delete(k)) };
  })();

  function screen() {
    return {
      css: ".cc .vwrap{border-radius:22px;overflow:hidden;background:#000;border:1px solid var(--line)}.cc video{display:block;width:100%;max-height:50vh;background:#000}" +
        ".cc .spd{display:flex;gap:8px;margin:10px 0 2px}.cc .spd button{flex:1;padding:11px 0;border-radius:99px;border:1px solid var(--line);background:var(--card);color:var(--txt);font:600 14px 'Inter',sans-serif;cursor:pointer}.cc .spd button.on{background:#fff;color:#07080f}" +
        ".cc .slots{display:grid;gap:8px;margin:14px 0 6px}.cc .slot{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:18px;border:1px dashed rgba(255,255,255,.22);min-height:54px;color:var(--dim);font-size:14px}.cc .slot b{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.1);color:var(--txt);font-size:13px;flex:none}.cc .slot.fill{border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.07);color:var(--txt);cursor:pointer}.cc .slot.fill span{flex:1}.cc .slot.fill i{font-style:normal;color:var(--dim)}" +
        ".cc .chips{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.cc .chips button{padding:11px 14px;border-radius:99px;border:1px solid var(--line);background:var(--card);color:var(--txt);font:500 14px 'Inter',sans-serif;cursor:pointer;text-align:left}.cc .chips button:disabled{opacity:.3}" +
        ".cc textarea,.cc input[type=text]{width:100%;padding:13px 14px;border-radius:16px;border:1px solid var(--line);background:rgba(255,255,255,.05);color:var(--txt);font:500 15px 'Inter',sans-serif;resize:none}" +
        ".cc .q{margin:6px 0 0;font:700 20px 'Space Grotesk',sans-serif;letter-spacing:-.02em}.cc .prog{margin:4px 0 10px;font-size:13px;color:var(--dim)}" +
        ".cc .list .it{display:flex;justify-content:space-between;gap:10px;padding:12px 14px;border-radius:16px;border:1px solid var(--line);background:var(--card);margin-bottom:8px;font-size:14px;cursor:pointer}.cc .list .it span:last-child{color:var(--mint);white-space:nowrap}.cc .list .it.cur{border-color:#fff}",
      html: "<a class='back' href='#/settings'>&larr; Settings</a><div class='mono'>COACH IT</div><h1>Coach it <em>your way.</em></h1>" +
        "<div class='cc'>" +
        "<div class='card' id='pick'><h2>Pick your flare videos</h2><p>Choose as many as you like. Videos stay on this device. I remember which ones you've already coached, so you can pick the same folder again later and I'll skip them.</p>" +
        "<button type='button' class='btn' id='choose'>Choose videos</button><input type='file' id='files' accept='video/*' multiple hidden></div>" +
        "<div id='work' hidden>" +
        "<div class='prog' id='prog'></div>" +
        "<div class='vwrap'><video id='v' playsinline loop controls muted></video></div>" +
        "<div class='spd' id='spd'><button type='button' data-r='0.25'>0.25x</button><button type='button' data-r='0.5' class='on'>0.5x</button><button type='button' data-r='1'>1x</button></div>" +
        "<div class='q'>What would you tell them?</div><div class='prog'>Tap the first thing you'd say, then the second, then the third. Skip what you wouldn't say.</div>" +
        "<div class='slots' id='slots'></div><div class='chips' id='chips'></div>" +
        "<div class='prog'>In your own words (optional), how would you say the first one?</div><textarea id='words' rows='2' placeholder='e.g. Open your legs wide and kick up toward your head'></textarea>" +
        "<div style='display:flex;gap:10px;margin-top:14px'><button type='button' class='btn ghost' id='skip' style='flex:1'>Skip</button><button type='button' class='btn' id='save' style='flex:2'>Save and next</button></div>" +
        "</div>" +
        "<div class='card' id='list'><h2>Your videos</h2><div class='list' id='items'><p class='small'>None picked yet.</p></div><label class='small' style='display:flex;gap:8px;align-items:center;margin:8px 0'><input type='checkbox' id='showdone'> Show the ones I've already coached</label>" +
        "<p class='small' id='tot'></p><button type='button' class='btn ghost' id='dl'>Download my coaching</button></div></div>",
      init,
    };
  }

  function init() {
    const st = { files: [], notes: new Map(), i: -1, picks: [], url: null };
    const say = () => {
      const n = [...st.notes.values()].length;
      $("#tot").textContent = n + " videos coached so far on this device.";
    };
    const refreshNotes = async () => { st.notes = new Map((await DB.all()).map(n => [n.fp, n])); say(); };
    const visible = () => st.files.map((f, idx) => ({ f, idx })).filter(x => $("#showdone").checked || !st.notes.has(fp(x.f)));
    const renderList = () => {
      const rows = visible();
      $("#items").innerHTML = st.files.length ? (rows.length ? rows.map(({ f, idx }) => { const n = st.notes.get(fp(f)); return "<div class='it" + (idx === st.i ? " cur" : "") + "' data-i='" + idx + "'><span>" + E(f.name) + "</span><span>" + (n ? "✓ " + E(n.picks.map(k => NAME[k] || k).slice(0, 1).join("")) : "") + "</span></div>"; }).join("") : "<p class='small'>All of these are already coached. Tick the box below to see them.</p>") : "<p class='small'>None picked yet.</p>";
      $("#items").querySelectorAll(".it").forEach(el => el.onclick = () => load(+el.dataset.i));
    };
    const renderSlots = () => {
      const lab = ["1st", "2nd", "3rd"];
      $("#slots").innerHTML = [0, 1, 2].map(k => st.picks[k] ? "<div class='slot fill' data-k='" + k + "'><b>" + (k + 1) + "</b><span>" + E(NAME[st.picks[k]] || st.picks[k]) + "</span><i>tap to remove</i></div>" : "<div class='slot'><b>" + (k + 1) + "</b>" + lab[k] + " thing you'd say</div>").join("");
      $("#slots").querySelectorAll(".fill").forEach(el => el.onclick = () => { st.picks.splice(+el.dataset.k, 1); renderSlots(); });
      const clean = st.picks.includes("clean");
      $("#chips").innerHTML = ISSUES.map(([k, t]) => "<button type='button' data-k='" + k + "'" + (st.picks.includes(k) || st.picks.length >= 3 || (clean && k !== "clean") || (k === "clean" && st.picks.length) ? " disabled" : "") + ">" + E(t) + "</button>").join("") + "<button type='button' data-k='other'" + (st.picks.length >= 3 || clean ? " disabled" : "") + ">Something else...</button>";
      $("#chips").querySelectorAll("button").forEach(b => b.onclick = () => {
        let k = b.dataset.k;
        if (k === "other") { const t = (prompt("What would you say?") || "").trim(); if (!t) return; k = "other:" + t.slice(0, 80); NAME[k] = t.slice(0, 80); }
        st.picks.push(k); renderSlots();
      });
    };
    const load = idx => {
      const f = st.files[idx]; if (!f) return;
      st.i = idx; st.picks = []; $("#words").value = "";
      const old = st.notes.get(fp(f)); if (old) { st.picks = old.picks.slice(); $("#words").value = old.words || ""; }
      if (st.url) URL.revokeObjectURL(st.url);
      st.url = URL.createObjectURL(f); const v = $("#v"); v.src = st.url; v.muted = true; v.playbackRate = +($("#spd .on").dataset.r); v.play().catch(() => { });
      $("#work").hidden = false;
      const left = st.files.filter(x => !st.notes.has(fp(x))).length;
      $("#prog").textContent = f.name + "  ·  " + left + " left to coach";
      renderSlots(); renderList(); $("#work").scrollIntoView({ behavior: "smooth", block: "start" });
    };
    const nextUndone = from => { for (let k = 1; k <= st.files.length; k++) { const j = (from + k) % st.files.length; if (!st.notes.has(fp(st.files[j]))) return j; } return -1; };
    $("#choose").onclick = () => $("#files").click();
    $("#files").onchange = async e => {
      st.files = [...e.target.files].sort((a, b) => a.name.localeCompare(b.name)); e.target.value = "";
      await refreshNotes(); renderList();
      const first = st.files.findIndex(f => !st.notes.has(fp(f)));
      if (first >= 0) load(first); else { $("#work").hidden = true; $("#tot").textContent += " Every video you picked is already coached."; }
    };
    $("#showdone").onchange = renderList;
    $("#spd").onclick = e => { const b = e.target.closest("button"); if (!b) return; [...$("#spd").children].forEach(x => x.classList.toggle("on", x === b)); $("#v").playbackRate = +b.dataset.r; };
    $("#skip").onclick = () => { const j = nextUndone(st.i); if (j >= 0 && j !== st.i) load(j); };
    $("#save").onclick = async () => {
      const f = st.files[st.i]; if (!f) return;
      if (!st.picks.length) { $("#prog").textContent = "Tap at least one thing you'd say first (or 'Nothing to fix')."; return; }
      await DB.put({ fp: fp(f), name: f.name, size: f.size, picks: st.picks.slice(), labels: st.picks.map(k => NAME[k] || k), words: $("#words").value.trim(), savedAt: Date.now() });
      await refreshNotes(); const j = nextUndone(st.i); renderList();
      if (j >= 0) load(j); else { $("#work").hidden = true; $("#v").pause(); $("#tot").textContent += " All done. Download your coaching below."; }
    };
    $("#dl").onclick = async () => {
      const all = await DB.all(); if (!all.length) { $("#tot").textContent = "Nothing coached yet."; return; }
      const blob = new Blob([JSON.stringify({ version: 1, kind: "coaching", items: all.map(n => ({ name: n.name, size: n.size, picks: n.picks, labels: n.labels, words: n.words, savedAt: n.savedAt })) }, null, 1)], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "breakdecode-coaching-" + new Date().toISOString().slice(0, 10) + ".json"; document.body.appendChild(a); a.click(); a.remove();
    };
    refreshNotes();
  }
  window.BDCoach = { screen };
})();
