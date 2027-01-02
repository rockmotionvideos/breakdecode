// FILE NAME: app.js
// BreakDecode, the whole app in the phone's browser: screens, saved scans, scanning, results, sharing, settings.
// No server. Everything is saved on this phone.
(function () {
  "use strict";
  const CSS = window.BD_CSS, J = window.BDJudge, W = window.BDWindmill, POSE = window.BDPose;
  const app = document.getElementById("app");
  const routeStyle = document.getElementById("route-css");
  const E = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  // ---------------------------------------------------------------- words
  const MOVES = [
    { key: "flare", name: "Flare", ready: true, blurb: "Hips, legs, kick and rounds, checked with a coach's eye.", tag: "AVAILABLE" },
    { key: "windmill", name: "Windmill", ready: true, blurb: "Beta. I check your windmill is tracked and give coaching points to watch for. No scoring yet.", tag: "BETA" },
    { key: "airflare", name: "Airflare", ready: false, blurb: "Not ready yet. I don't have a judge for this move, so I won't pretend to.", tag: "COMING SOON" },
  ];
  const MAX_SECONDS = POSE.MAX_SECONDS;
  const RULES = [
    ["&#128161;", "Good lighting", "Film in a well-lit space, with the lights on or near a window. Wear fitted clothing that contrasts with the wall behind you. Dark clothing in a dark room is difficult for me to detect."],
    ["&#128101;", "Clear background", "Make sure no one is behind you, otherwise the analysis may follow the wrong person. A plain wall gives the best results."],
    ["&#129489;", "Full body in frame", "Stand 2 to 3 metres from the camera, facing it or at a 45 degree angle, so your hands and feet stay in frame throughout the move."],
    ["&#128247;", "Stable camera", "Place your phone on a stable surface instead of holding it. Turn off filters and digital zoom. Slow motion (120 fps or higher) is recommended if your phone supports it."],
    ["&#9201;", "40 seconds maximum", "Videos must be 40 seconds or shorter. Include a few flares rather than a full session."],
  ];
  const AREA_NAME = { onward: "Keep going", start: "The start", legs: "Legs open", kick: "Kick to the sides", drop: "Knees between flares", lift: "Hip height", flip: "Getting around" };
  const AREA_ORDER = ["onward", "start", "legs", "kick", "drop", "lift", "flip"];
  const REMIND = {
    onward: "Don't stop after one round. Keep going into the next one, even if it's messy.",
    start: "Open your legs before the first round, so you have momentum going in.",
    legs: "Keep your legs wide through the whole flare. Don't let them close in.",
    kick: "Kick your legs out to the sides, up toward your head.",
    drop: "Keep your knees up between flares. Don't let them touch down.",
    lift: "Get your hips high. Push the floor away.",
    flip: "Get your body all the way around, with your head under your hips.",
    none: "Keep repeating your flare today. Clean reps make it solid.",
  };
  const REMIND_FIRST = "Film in good light, with your whole body in frame, then scan your first move.";

  // ---------------------------------------------------------------- small helpers
  const ico = (p, w) => { w = w || 24; return "<svg width='" + w + "' height='" + w + "' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'>" + p + "</svg>"; };
  const P_SCAN = "<path d='M15 8l6-3v14l-6-3'/><rect x='2' y='6' width='13' height='12' rx='2'/>";
  const P_RES = "<path d='M4 20V10M10 20V4M16 20v-8M22 20H2'/>";
  const P_SET = "<circle cx='12' cy='12' r='3'/><path d='M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1'/>";
  const P_BULB = "<path d='M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z'/>";
  const P_GEAR = "<circle cx='12' cy='12' r='3.2'/><path d='M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z'/>";
  const sentence = t => { t = (t || "").trim(); return t ? t.charAt(0).toUpperCase() + t.slice(1).toLowerCase() : ""; };
  const dayKey = ms => { const d = new Date(ms); return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate(); };
  const whenText = ms => { const d = new Date(ms); return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }) + ", " + d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }); };
  const moveName = key => (MOVES.find(m => m.key === key) || MOVES[0]).name;
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };

  // ---------------------------------------------------------------- colors (the palette is remembered on the phone)
  const T = {
    violet: { n: "Violet", mint: "#b8a6ff", cyan: "#7fe3ff", violet: "#7c5cff", coral: "#ff6b6b", bg: "#07080f", arg: "0,212,255", vrg: "124,92,255", bgr: "7,8,15" },
    ice: { n: "Ice", mint: "#8ad7ff", cyan: "#4d9bff", violet: "#2f6bff", coral: "#ff7b9c", bg: "#060912", arg: "77,155,255", vrg: "47,107,255", bgr: "6,9,18" },
    ember: { n: "Ember", mint: "#ffb98a", cyan: "#ffd27a", violet: "#ff5a1f", coral: "#ff5c5c", bg: "#0b0707", arg: "255,210,122", vrg: "255,90,31", bgr: "11,7,7" },
    lime: { n: "Lime", mint: "#d4ff3a", cyan: "#7dffb0", violet: "#6fd400", coral: "#ff5c8a", bg: "#080a07", arg: "125,255,176", vrg: "111,212,0", bgr: "8,10,7" },
  };
  function setTheme(k, save) {
    const t = T[k] || T.violet, r = document.documentElement.style;
    r.setProperty("--mint", t.mint); r.setProperty("--cyan", t.cyan); r.setProperty("--violet", t.violet); r.setProperty("--coral", t.coral);
    r.setProperty("--bg", t.bg); r.setProperty("--arg", t.arg); r.setProperty("--vrg", t.vrg); r.setProperty("--bgr", t.bgr);
    const m = document.querySelector("meta[name=theme-color]"); if (m) m.setAttribute("content", t.bg);
    if (save) lsSet("bd_theme", k);
  }

  // ---------------------------------------------------------------- saved scans (on this phone only)
  const Store = (() => {
    let dbp = null, broken = false, mem = [];
    function open() {
      if (dbp) return dbp;
      dbp = new Promise((res, rej) => {
        try {
          const r = indexedDB.open("breakdecode", 1);
          r.onupgradeneeded = () => r.result.createObjectStore("scans", { keyPath: "id" });
          r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
        } catch (e) { rej(e); }
      });
      return dbp;
    }
    function run(mode, fn) {
      return open().then(db => new Promise((res, rej) => {
        const t = db.transaction("scans", mode), r = fn(t.objectStore("scans"));
        t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
      }));
    }
    return {
      async all() { if (broken) return mem.slice(); try { return (await run("readonly", s => s.getAll())) || []; } catch (e) { broken = true; return mem.slice(); } },
      async get(id) { return (await this.all()).find(x => x.id === id) || null; },
      async put(rec) { if (!broken) { try { await run("readwrite", s => s.put(rec)); return; } catch (e) { broken = true; } } mem.push(rec); },
      async del(id) { if (broken) { mem = mem.filter(x => x.id !== id); return; } try { await run("readwrite", s => s.delete(id)); } catch (e) { broken = true; mem = mem.filter(x => x.id !== id); } },
      async clear() { const n = (await this.all()).length; if (broken) mem = []; else { try { await run("readwrite", s => s.clear()); } catch (e) { broken = true; mem = []; } } return n; },
    };
  })();
  const sortOld = scans => scans.slice().sort((a, b) => a.t - b.t);
  const withInfo = scans => scans.filter(x => x.findings && (x.move || "flare") === "flare");

  // ---------------------------------------------------------------- progress logic (what got fixed, what keeps showing up)
  function progressRows(scans) {
    const hist = {};
    for (const k of AREA_ORDER) hist[k] = scans.map(sc => (sc.findings.areas || {})[k] || "na");
    const rows = [];
    for (const k of AREA_ORDER) {
      const states = hist[k].filter(x => x !== "na");
      if (!states.includes("issue")) continue;
      const last2 = states.slice(-2);
      let verdict, tone;
      if (states[states.length - 1] === "ok" && states.length >= 2 && last2[0] === "ok" && last2[1] === "ok") { verdict = "Fixed"; tone = "good"; }
      else if (states[states.length - 1] === "ok") { verdict = "Looking better. Scan again to confirm."; tone = "mid"; }
      else {
        let run = 0;
        for (let i = states.length - 1; i >= 0 && states[i] === "issue"; i--) run++;
        verdict = run >= 2 ? "Still showing up" : "Needs work"; tone = "bad";
      }
      rows.push({ key: k, verdict, tone });
    }
    return rows;
  }
  function shareCards(scans) {
    const cards = [];
    const ok = scans.filter(x => (x.findings.track || "ok") === "ok" && x.findings.rounds);
    if (ok.length) {
      const first = ok[0].findings.rounds, last = ok[ok.length - 1].findings.rounds;
      if (ok.length > 1 && last > first) {
        const word = n => n + " round" + (n === 1 ? "" : "s");
        cards.push({ kind: "progress", chip: "LEVEL UP", label: "MY FLARE PROGRESS", big: "+" + (last - first), title: last - first > 1 ? "ROUNDS" : "ROUND", lines: ["From " + word(first) + " to " + word(last), "Keep going."], then: String(first), now: String(last) });
      }
    }
    for (const r of progressRows(scans)) {
      if (r.tone === "good") cards.push({ kind: "fixed", chip: "FIXED", label: "FIXED", big: "✓", title: AREA_NAME[r.key].toUpperCase(), lines: ["Fixed. It stayed good", "in my last 2 scans."] });
    }
    const n = scans.length;
    if (n >= 3) cards.push({ kind: "milestone", chip: "MILESTONE", label: "MILESTONE", big: String(n), title: "SCANS DONE", lines: ["Showing up and", "working on my flares."] });
    if (!cards.length && n) {
      cards.push(n === 1 ? { kind: "first", chip: "DAY ONE", label: "FIRST STEP", big: "1", title: "FLARE SCANNED", lines: ["Day one of my", "flare journey."] }
        : { kind: "milestone", chip: "KEEP GOING", label: "KEEP GOING", big: String(n), title: "SCANS DONE", lines: ["Working on my flares."] });
    }
    return cards;
  }
  function reminderText(last) {
    if (!last) return REMIND_FIRST;
    if (!last.findings) return REMIND.none;
    return REMIND[last.findings.main] || REMIND.none;
  }

  // ---------------------------------------------------------------- the filming rules pop-up (first time, and from settings)
  const Gate = (() => {
    const KEY = "breaking_ai_rules_v4";
    let el, st, dots, nx, cl, i = 0, t, replay = false;
    function build() {
      el = document.createElement("div"); el.className = "gate"; el.id = "gate"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
      el.innerHTML = "<div class='gbox'><button class='gclose' id='gclose' hidden aria-label='Close'>&times;</button><div class='mono'>BEFORE YOU START</div><div class='gdots'>" + RULES.map(() => "<i></i>").join("") + "</div>" +
        RULES.map(r => "<div class='gstep' hidden><div class='gicon'>" + r[0] + "</div><h2>" + r[1] + "</h2><p>" + r[2] + "</p></div>").join("") +
        "<button class='btn' id='gnext' disabled>Next</button>" +
        "<div class='grow2' style='display:flex;gap:10px;margin-top:10px'><button type='button' class='btn ghost' id='glisten' style='margin:0;flex:1' hidden>Listen</button><button type='button' class='btn ghost' id='gskip' style='margin:0;flex:1'>Skip</button></div></div>";
      document.body.appendChild(el);
      st = $$(".gstep", el); dots = $$(".gdots i", el); nx = $("#gnext", el); cl = $("#gclose", el);
      nx.addEventListener("click", () => { stopSpeech(); if (i < st.length - 1) { i++; show(); } else { if (!replay) lsSet(KEY, "yes"); close(); } });
      cl.addEventListener("click", close);
      $("#gskip", el).addEventListener("click", () => { if (!replay) lsSet(KEY, "yes"); close(); });
      const ls = $("#glisten", el), tts = window.speechSynthesis;
      if (tts && window.SpeechSynthesisUtterance) {
        ls.hidden = false;
        ls.addEventListener("click", () => { if (speaking) { stopSpeech(); } else { speakFrom(i); } });
      }
    }
    // read the instructions out loud with the phone's own voice (nothing is sent anywhere)
    let speaking = false, token = 0;
    function pickVoice() {
      const vs = window.speechSynthesis.getVoices() || [], en = vs.filter(v => /^en/i.test(v.lang));
      return en.find(v => /en-AU/i.test(v.lang)) || en.find(v => /natural|enhanced|premium|neural/i.test(v.name)) || en.find(v => /en-(GB|US)/i.test(v.lang)) || en[0] || null;
    }
    function setListen() { const b = $("#glisten", el); if (b) b.textContent = speaking ? "Stop listening" : "Listen"; }
    function stopSpeech() { token++; speaking = false; try { window.speechSynthesis.cancel(); } catch (e) { } setListen(); }
    function speakFrom(k) {
      const my = ++token; try { window.speechSynthesis.cancel(); } catch (e) { }
      speaking = true; setListen(); i = k; show();
      const say = () => {
        if (my !== token) return;
        const r = RULES[i], u = new SpeechSynthesisUtterance((r[1] + ". " + String(r[2]).replace(/<[^>]*>/g, " ")).replace(/&amp;/g, "and"));
        const v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "en-AU";
        u.rate = 0.95;
        u.onend = () => { if (my !== token) return; if (i < st.length - 1) { i++; show(); setTimeout(say, 500); } else { speaking = false; setListen(); } };
        u.onerror = () => { if (my === token) { speaking = false; setListen(); } };
        window.speechSynthesis.speak(u);
      };
      say();
    }
    function show() {
      st.forEach((x, k) => { x.hidden = k !== i; x.className = "gstep"; if (k === i) { void x.offsetWidth; x.className = "gstep in"; } });
      dots.forEach((d, k) => { d.className = k <= i ? "on" : ""; });
      const last = i === st.length - 1, label = last ? (replay ? "Done" : "Start using the app") : "Next"; let s = 2;
      clearInterval(t);
      if (replay) { nx.disabled = false; nx.textContent = label; return; }
      nx.disabled = true; nx.textContent = label + " (" + s + ")";
      t = setInterval(() => { s--; if (s <= 0) { clearInterval(t); nx.disabled = false; nx.textContent = label; } else nx.textContent = label + " (" + s + ")"; }, 1000);
    }
    function close() { stopSpeech(); clearInterval(t); el.className = "gate"; document.body.style.overflow = ""; }
    function open(r) { if (!el) build(); replay = !!r; i = 0; cl.hidden = !replay; document.body.style.overflow = "hidden"; el.className = "gate on"; show(); }
    return { open, seen: () => lsGet(KEY, "") === "yes" };
  })();

  // ---------------------------------------------------------------- screens
  // each screen returns { css, html, cls?, init? }
  const BACK_MENU = "<a class='back' href='#/start'>&larr; Menu</a>";

  function home() {
    return {
      css: CSS.land + `.top{justify-content:center;position:relative;min-height:44px}.top .gear{position:absolute;right:0;top:3px;background:rgba(7,8,15,.55);backdrop-filter:blur(8px)}
.intro{position:fixed;inset:0;z-index:0;background:#04070c;overflow:hidden}.intro video{position:absolute;left:50%;top:43%;height:62%;width:auto;max-width:78%;aspect-ratio:9/16;object-fit:contain;transform:translate(-50%,-50%);opacity:0;transition:opacity .4s;-webkit-mask:linear-gradient(180deg,transparent,#000 14%,#000 86%,transparent),linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent);-webkit-mask-composite:source-in;mask:linear-gradient(180deg,transparent,#000 14%,#000 86%,transparent),linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent);mask-composite:intersect}.intro video.on{opacity:1}
.intro:after{content:"";position:absolute;left:0;right:0;bottom:0;height:34%;background:linear-gradient(180deg,transparent,rgba(7,8,15,.78) 55%,rgba(7,8,15,.92))}
.intro .stillbox{display:none;position:absolute;inset:0;align-items:center;justify-content:center;flex-direction:column;gap:18px}.intro.still .stillbox{display:flex}.intro.still video{display:none}.intro .stillbox img{width:86%;max-width:340px}
.intro .stillbox span{font:400 22px 'Bebas Neue',sans-serif;letter-spacing:.26em;color:#fff;text-shadow:0 0 18px rgba(0,170,243,.55)}
.mid{flex:1}.land .btn{position:relative;z-index:2}.land .top{z-index:2}`,
      cls: " land",
      html: "<div class='intro' id='intro'><video id='lrv' muted loop playsinline webkit-playsinline preload='auto' aria-label='BreakDecode'></video><div class='stillbox'><img src='icons/logo-wide.png' alt='BreakDecode'><span>AI BREAKING COACH</span></div></div>" +
        "<div class='top'><div class='logo' aria-label='BreakDecode'></div><a class='gear' href='#/settings' aria-label='Settings'>" + ico(P_GEAR, 22) + "</a></div>" +
        "<div class='mid'></div>" +
        "<a class='btn' href='#/start' style='margin-top:0'>Start now</a>" +
        (isStandalone() ? "" : "<button type='button' class='btn ghost' id='addhome' style='margin-top:10px;position:relative;z-index:2'>Install the app</button>"),
      init() {
        const b = $("#addhome"); if (b) b.onclick = addToHome;
        const v = $("#lrv"), box = $("#intro");
        if (!v) return;
        const still = () => box.classList.add("still");
        let reduce = false; try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { }
        if (reduce) return still();
        v.addEventListener("playing", () => v.classList.add("on"), { once: true });
        v.addEventListener("error", still);
        v.src = "anim/intro.mp4";
        const pr = v.play(); if (pr && pr.catch) pr.catch(still);
      },
    };
  }

  // ---- the menu screen: one big "today's focus" on top, a thin week bar, and a floating bottom bar
  const HUB_CSS = `
.hx{position:fixed;inset:0;overflow-x:hidden;overflow-y:auto;z-index:2}.hx .page{position:relative;min-height:100%;padding-bottom:130px}
.hx .bgimg{position:absolute;left:0;right:0;top:0;height:62svh;background-repeat:no-repeat;background-color:#04070d}
.hx .bgfade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(7,8,15,.6) 0,rgba(7,8,15,.05) 24%,rgba(7,8,15,.75) 44%,#07080f 60%)}
.hx .bgglow{position:absolute;left:-80px;top:-160px;width:520px;height:520px;background:radial-gradient(circle,rgba(var(--vrg),.45),transparent 65%)}
.hx .in{position:relative;z-index:2;padding:max(22px,env(safe-area-inset-top)) 22px 120px;display:flex;flex-direction:column;min-height:100svh;max-width:560px;margin:0 auto}
.hx .hbar{display:flex;justify-content:center;align-items:center;position:relative}
.hx .lgo{font:700 17px 'Bebas Neue',sans-serif;letter-spacing:-.02em;color:var(--txt);text-decoration:none}
.hx .pl{position:absolute;right:0;padding:8px 13px;border-radius:99px;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.12);font-size:13px;color:var(--txt)}
.hx .foc{margin-top:auto;padding-top:46vh}
.hx .k{font-size:13px;color:var(--dim)}
.hx h1{font:700 clamp(34px,10.5vw,48px)/1.02 'Bebas Neue',sans-serif;letter-spacing:-.045em;margin:8px 0 0;color:var(--txt)}
.hx .sub{margin:12px 0 0;color:#b4b9d8;font-size:16px;line-height:1.45}
.hx .acts{display:flex;gap:10px;margin-top:20px}
.hx .acts a.go{flex:1;height:56px;border-radius:99px;display:flex;align-items:center;justify-content:center;font:400 22px 'Bebas Neue',sans-serif;letter-spacing:.06em;color:#07080f;text-decoration:none;background:linear-gradient(90deg,#fff,var(--mint) 55%,var(--cyan));box-shadow:0 10px 50px rgba(var(--vrg),.45)}
.hx .acts button{width:56px;height:56px;border-radius:50%;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.09);color:#fff;font-size:16px;cursor:pointer}
.hx .wk{display:flex;gap:6px;margin-top:26px}.hx .wk i{flex:1;height:5px;border-radius:9px;background:rgba(255,255,255,.14)}.hx .wk i.on{background:linear-gradient(90deg,var(--violet),var(--cyan))}.hx .wk i.t{outline:1px solid rgba(255,255,255,.5);outline-offset:2px}
.hx .wt{margin-top:8px}
.hdock{position:fixed;left:0;right:0;margin:0 auto;width:max-content;bottom:max(18px,env(safe-area-inset-bottom));z-index:30;display:flex;align-items:center;gap:4px;padding:8px;border-radius:99px;background:rgba(18,20,38,.78);border:1px solid rgba(255,255,255,.12);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px)}
.hdock a{width:84px;height:56px;border-radius:99px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;color:#8a90b2;text-decoration:none}.hdock a span{font:400 13px 'Bebas Neue',sans-serif;letter-spacing:.08em}.hdock a.on{background:#fff;color:#07080f}.hdock a.sc{width:74px;height:54px;margin:0 6px;background:linear-gradient(135deg,var(--violet),var(--cyan));color:#fff;box-shadow:0 8px 30px rgba(var(--vrg),.55)}
.hx .bx{width:88px;height:88px;border-radius:23px;display:block;box-shadow:0 8px 34px rgba(var(--vrg),.5)}.hdock svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.hx h1.ht{white-space:nowrap;text-align:center;font:400 clamp(16px,4.6vw,19px)/1 'Bebas Neue',sans-serif;letter-spacing:.2em !important;margin:28px 0 8px;color:var(--txt)}.ht b{display:inline;background:linear-gradient(90deg,#c9b8ff,var(--cyan));-webkit-background-clip:text;background-clip:text;color:transparent}
.hx .big{display:flex;flex-direction:column;gap:12px;margin-top:22px}.bm{height:150px;border-radius:26px;position:relative;overflow:hidden;border:1px solid rgba(255,255,255,.1);background:radial-gradient(circle at 75% 25%,rgba(var(--vrg),.3),#0b1020 70%);display:block;color:var(--txt);text-decoration:none}.bm.soon{opacity:.5}.bm .pic{position:absolute;inset:0;background-size:cover;background-position:60% 25%}.bm .t{position:absolute;left:18px;bottom:16px;font:400 36px 'Bebas Neue',sans-serif;letter-spacing:.02em;z-index:2}.bm small{display:block;font:400 13px 'Inter',sans-serif;color:#b4b9d8;margin-top:3px;letter-spacing:0}.bm u{position:absolute;right:16px;bottom:16px;width:44px;height:44px;border-radius:50%;background:#fff;color:#07080f;display:grid;place-items:center;text-decoration:none;font-size:18px;z-index:2}.bm .ph{position:absolute;right:16px;top:14px;font-size:11px;color:#8f94b8;padding:5px 9px;border-radius:99px;border:1px dashed rgba(255,255,255,.25)}
.hx .in{padding-bottom:130px}.hx .chs{display:flex;flex-direction:column;align-items:center;gap:clamp(18px,4vh,34px);margin-top:clamp(40px,8vh,80px)}.hx .ch{display:flex;flex-direction:column;align-items:center;text-align:center;width:100%;max-width:240px;color:var(--txt);text-decoration:none}
.hx .disc{position:relative;width:clamp(112px,34vw,140px);aspect-ratio:1;border-radius:50%;display:grid;place-items:center;overflow:hidden;background:radial-gradient(circle at 30% 25%,rgba(var(--vrg),.55),rgba(11,16,32,.9) 70%);border:1px solid rgba(255,255,255,.18);box-shadow:0 0 0 8px rgba(255,255,255,.04),0 18px 60px rgba(var(--vrg),.4)}
.hx .disc svg{width:38%;height:38%;fill:none;stroke:#fff;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round;position:relative;z-index:1}.hx .disc .pic{position:absolute;inset:0;background-size:cover;background-position:center}
.hx .ch b{font:400 24px 'Bebas Neue',sans-serif;letter-spacing:.05em;margin-top:14px}.hx .ch small{color:var(--dim);font-size:13px;margin-top:3px}
.hx .ch.soon{opacity:.5}.hx .ch.soon .disc{box-shadow:none;background:radial-gradient(circle at 30% 25%,rgba(255,255,255,.08),rgba(11,16,32,.9) 70%)}
.hvid{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(3,4,10,.88);backdrop-filter:blur(14px)}.hvid.on{display:flex}
.hvid .c{position:relative;width:min(92vw,520px);border-radius:26px;overflow:hidden;background:#020611;border:1px solid rgba(255,255,255,.14)}.hvid video{display:block;width:100%;max-height:70vh;object-fit:contain}
.hvid .x{position:absolute;right:10px;top:10px;width:38px;height:38px;border-radius:50%;border:0;background:rgba(0,0,0,.55);color:#fff;font-size:24px;cursor:pointer}.hvid .t{padding:12px 16px 16px;text-align:center;font:600 13px 'Inter',sans-serif;color:var(--txt)}`;
  const _HUB_DO = { hands: "Open your legs and lift with one hand.", onward: "Keep going. Aim for 2 flares.", start: "Open your legs wider before you start.", legs: "Keep your legs open wide in the flare.", kick: "Kick your legs to the sides.", drop: "Push more momentum and keep your hips up.", lift: "Bring your hands closer together.", flip: "Push forward and up." };
  const _HUB_CLIPS = { kick: { file: "kick-sides", title: "Kick your legs to the sides", pos: "58% 22%", size: "auto 62%" }, handstand: { file: "press-handstand-2", title: "Press handstand", pos: "50% 18%", size: "auto 62%" } };
  const hubIco = d => "<svg viewBox='0 0 24 24'>" + d + "</svg>";

  // ---- first choice after "Start your journey": scan your moves, or learn moves
  // shared pieces of the two menu screens
  const hubTop = () => "<div class='hbar'><a class='lgo' href='#/start' aria-label='Home'><img class='bx' src='icons/icon-192.png' alt='BreakDecode'></a></div>";
  const hubDock = (on) => "<nav class='hdock' aria-label='Main'>" +
    "<a class='" + (on === "results" ? "on" : "") + "' href='#/results' aria-label='Track your progress'>" + hubIco("<circle cx='12' cy='13' r='7.5'/><path d='M12 9v4l2.5 2M9.5 2.8h5M12 2.8v2.7'/>") + "<span>Progress</span></a>" +
    "<a href='#/about' aria-label='About us'>" + hubIco("<circle cx='12' cy='12' r='9'/><path d='M12 11v5.5M12 7.6v.2'/>") + "<span>About us</span></a>" +
    "<a href='#/settings' aria-label='Settings'>" + hubIco("<circle cx='12' cy='12' r='3'/><path d='M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1'/>") + "<span>Settings</span></a></nav>";

  // first choice: scan my moves, or learn moves (round buttons; an animation can fill each circle later)
  async function hub() {
    const CARD_PIC = {}; // { scan: "anim/....jpg", learn: "anim/....jpg" }
    const disc = (href, name, sub, key, soon, icon) => {
      const pic = CARD_PIC[key] ? "<i class='pic' style=\"background-image:url('" + CARD_PIC[key] + "')\"></i>" : "";
      return "<" + (soon ? "div class='ch soon' role='note'" : "a class='ch' href='" + href + "'") + "><span class='disc'>" + pic + hubIco(icon) + "</span><b>" + E(name) + "</b><small>" + E(sub) + "</small></" + (soon ? "div" : "a") + ">";
    };
    return {
      css: "", cls: " fullframe",
      html: "<style>" + HUB_CSS + "</style><div class='hx'><div class='page'><div class='bgglow'></div><div class='in'>" + hubTop() +
        "<h1 class='ht'>How can I help <b>you today?</b></h1>" +
        "<div class='chs'>" + disc("#/pick", "Scan my moves", "Get coach tips", "scan", false, "<rect x='3' y='6.5' width='13' height='11' rx='3'/><path d='M16 10.5l5-3v9l-5-3'/>") +
        disc("", "Learn moves", "Coming soon", "learn", true, "<path d='M3 20h5v-5h5v-5h5V5h3'/><path d='M15.5 3.5H21V9'/>") + "</div>" +
        "</div></div></div>" + hubDock(),
    };
  }

  async function pickMove() {
    // an animation per power move goes here once Ralph sends them: { flare: "anim/flare-card.jpg" }
    const MOVE_PIC = {};
    const base = new URL(".", document.baseURI || location.href).href;
    const cards = MOVES.map(m => {
      const pic = MOVE_PIC[m.key] ? "<div class='pic' style=\"background-image:url('" + base + MOVE_PIC[m.key] + "')\"></div>" : "<span class='ph'>Animation soon</span>";
      const tag = m.ready ? (m.tag === "BETA" ? "Beta" : "Ready to scan") : "Coming soon";
      return "<a class='bm" + (m.ready ? "" : " soon") + "' href='#/move/" + m.key + "'>" + pic + "<div class='t'>" + E(m.name) + "<small>" + tag + "</small></div><u>&#8594;</u></a>";
    }).join("");
    return {
      css: "", cls: " fullframe",
      html: "<style>" + HUB_CSS + "</style><div class='hx'><div class='page'><div class='bgglow'></div><div class='in'>" + hubTop() +
        "<h1 class='ht'>Choose your <b>move</b></h1><div class='big'>" + cards + "</div></div></div></div>" + hubDock(),
    };
  }

  function aboutScreen() {
    return {
      css: ".ab{text-align:center;padding-top:10px}.ab img{width:96px;height:96px;border-radius:24px;box-shadow:0 10px 50px rgba(var(--vrg),.45)}.ab h1{margin-top:18px}.ab p{color:#b4b9d8;line-height:1.55;margin:12px auto 0;max-width:34ch}",
      html: "<a class='back' href='#/start'>&larr; Back</a><div class='ab'><img src='icons/icon-192.png' alt='BreakDecode'><h1>BreakDecode</h1>" +
        "<p>Your AI breaking coach. Film a move and get coach-style feedback, with the fixes in plain words.</p>" +
        "<p>Your videos never leave your phone, and they aren't saved. Only your results are, on this phone.</p>" +
        "<p>Early version. Flare is the move I can judge best so far. Windmill is in beta, and more moves are coming.</p></div>",
    };
  }

  function moves() {
    const cards = MOVES.map(m => m.ready
      ? "<a class='card ready' href='#/move/" + m.key + "'><span class='pill'>" + m.tag + "</span><h2>" + m.name + "</h2><p>" + m.blurb + "</p></a>"
      : "<div class='card soon'><span class='pill'>" + m.tag + "</span><h2>" + m.name + "</h2><p>" + m.blurb + "</p></div>").join("");
    return {
      css: "",
      html: BACK_MENU + "<div class='mono'>CHOOSE A MOVE</div><h1>Scan your <em>move.</em></h1>" +
        "<p class='lead'>Film yourself, and get coach-style feedback with the fixes in plain words. Pick a move to start.</p>" + cards +
        "<p class='small'>Your video never leaves your phone. This is an early version, so treat it as a second pair of eyes, not the final word.</p>",
    };
  }

  let pending = null;       // the video chosen on the "upload" screen, waiting to be scanned
  let lastProblem = null;   // why the last scan failed

  function moveScreen(key) {
    const m = MOVES.find(x => x.key === key);
    if (!m) return { redirect: "#/moves" };
    if (!m.ready) {
      return { css: "", html: "<a class='back' href='#/moves'>&larr; Moves</a><div class='mono'>COMING SOON</div><h1>" + m.name + " <em>soon.</em></h1><p class='lead'>I don't have a judge for this move yet, so I won't fake one. Flare is ready now.</p><a class='btn' href='#/move/flare'>Scan a flare instead</a>" };
    }
    return {
      css: "#trim{margin-top:14px}#tpv{display:block;width:100%;max-height:44vh;border-radius:18px;background:#05070c;border:1px solid rgba(255,255,255,.1)}.tr{position:relative;height:44px;margin-top:14px}.tr .tb{position:absolute;left:0;right:0;top:19px;height:6px;border-radius:9px;background:rgba(255,255,255,.14)}.tr .th{position:absolute;top:19px;height:6px;border-radius:9px;background:linear-gradient(90deg,var(--violet),var(--cyan))}.tr input[type=range]{position:absolute;left:0;top:0;width:100%;height:44px;margin:0;background:none;pointer-events:none;-webkit-appearance:none;appearance:none}.tr input[type=range]::-webkit-slider-runnable-track{background:none;height:44px}.tr input[type=range]::-moz-range-track{background:none}.tr input[type=range]::-webkit-slider-thumb{pointer-events:auto;-webkit-appearance:none;width:22px;height:38px;margin-top:3px;border-radius:9px;background:#fff;border:2px solid var(--violet);box-shadow:0 2px 12px rgba(0,0,0,.5)}.tr input[type=range]::-moz-range-thumb{pointer-events:auto;width:18px;height:34px;border-radius:9px;background:#fff;border:2px solid var(--violet)}.tl{display:flex;justify-content:space-between;align-items:center;font:600 13px 'Inter',sans-serif;color:var(--dim)}.tl b{color:var(--txt);font-weight:600}",
      html: "<a class='back' href='#/moves'>&larr; Moves</a><div class='mono'>" + m.name.toUpperCase() + " SCAN</div><h1>Upload your <em>" + m.name.toLowerCase() + ".</em></h1>" +
        "<p class='lead'>Choose a video from your gallery, or film a new one. You can trim it to the part with your " + m.name.toLowerCase() + " (up to " + MAX_SECONDS + " seconds).</p>" +
        "<form id='f'><input id='file' type='file' name='video' accept='video/*' required>" +
        "<div id='trim' hidden><video id='tpv' playsinline muted controls preload='metadata'></video>" +
        "<div class='tr'><i class='tb'></i><i class='th' id='th'></i><input type='range' id='ts' min='0' step='0.1' value='0' aria-label='Start'><input type='range' id='te' min='0' step='0.1' value='0' aria-label='End'></div>" +
        "<div class='tl'><span id='tls'>0:00.0</span><b id='tll'></b><span id='tle'>0:00.0</span></div><p class='small' style='margin:4px 0 0'>Drag the two handles to pick just the part with your move.</p></div>" +
        "<div class='seg' id='slow'><button type='button' data-f='1' class='on'>Normal speed</button><button type='button' data-f='4'>Slow-mo 120 fps</button><button type='button' data-f='8'>Slow-mo 240 fps</button></div>" +
        "<p class='small' id='slowhelp'>Filmed in slow motion? Pick it so I read the timing right. iPhone slow-mo is usually 240 fps.</p>" +
        "<button class='btn' id='go' type='submit'>Scan my " + m.name.toLowerCase() + "</button></form>" +
        "<p class='small' id='msg'></p><button type='button' class='btn ghost' id='again'>View filming guidelines</button>",
      init() {
        if (!Gate.seen()) Gate.open(false);
        const f = $("#f"), msg = $("#msg"), go = $("#go"), file = $("#file");
        $("#again").addEventListener("click", () => Gate.open(true));
        let slowF = 1, vdur = 0, tS = 0, tE = 0, purl = null;
        const tr = $("#trim"), pv = $("#tpv"), rs = $("#ts"), re = $("#te"), th = $("#th");
        const fmtT = x => { const mm = Math.floor(x / 60), ss = (x % 60).toFixed(1); return mm + ":" + (ss < 10 ? "0" : "") + ss; };
        const check = () => {
          if (!vdur) return;
          const real = (tE - tS) / slowF;
          $("#tls").textContent = fmtT(tS); $("#tle").textContent = fmtT(tE); $("#tll").textContent = (real).toFixed(1) + " s" + (slowF > 1 ? " real time" : "");
          if (real > MAX_SECONDS + 0.5) {
            msg.textContent = "Your section is about " + Math.round(real) + " seconds" + (slowF > 1 ? " in real time" : "") + ". The limit is " + MAX_SECONDS + " seconds." +
              (slowF === 1 && vdur > MAX_SECONDS ? " Drag the handles to shorten it. If it's a slow-motion video, choose the slow-motion option below." : " Drag the handles to shorten it.");
            msg.className = "small err"; go.disabled = true;
          } else { msg.textContent = ""; msg.className = "small"; go.disabled = false; }
        };
        const upd = who => {
          let a = +rs.value, b = +re.value;
          if (b - a < 0.5) { if (who === "s") a = Math.max(0, b - 0.5); else b = Math.min(vdur, a + 0.5); rs.value = a; re.value = b; }
          tS = a; tE = b;
          th.style.left = (a / vdur * 100) + "%"; th.style.width = ((b - a) / vdur * 100) + "%";
          try { pv.pause(); pv.currentTime = who === "e" ? Math.max(tS, tE - 0.05) : tS; } catch (e) { }
          check();
        };
        rs.oninput = () => upd("s"); re.oninput = () => upd("e");
        pv.addEventListener("timeupdate", () => { if (vdur && pv.currentTime >= tE) { pv.pause(); pv.currentTime = tS; } });
        pv.addEventListener("play", () => { if (pv.currentTime < tS || pv.currentTime >= tE - 0.05) pv.currentTime = tS; });
        $$("#slow button").forEach(b => { b.onclick = () => { slowF = +b.dataset.f; $$("#slow button").forEach(x => { x.className = x === b ? "on" : ""; }); check(); }; });
        file.addEventListener("change", () => {
          const fl = file.files[0]; if (!fl) return;
          if (purl) URL.revokeObjectURL(purl); purl = URL.createObjectURL(fl);
          pv.onloadedmetadata = () => {
            vdur = pv.duration; if (!isFinite(vdur) || vdur <= 0) { vdur = 0; return; }
            rs.max = re.max = vdur; rs.value = 0; re.value = vdur; tS = 0; tE = vdur; tr.hidden = false; upd("s");
          };
          pv.src = purl;
        });
        f.addEventListener("submit", e => {
          e.preventDefault(); const fl = file.files[0];
          if (!fl) { msg.textContent = "Please choose a video first."; msg.className = "small err"; return; }
          if (go.disabled) return;
          pending = { file: fl, move: m.key, slow: slowF, trim: (tS > 0.05 || (vdur && tE < vdur - 0.05)) ? { start: tS, end: tE } : null }; go.disabled = true; location.hash = "#/scan";
        });
      },
    };
  }

  function scanScreen() {
    const job = pending; pending = null;
    if (!job) return { redirect: "#/start" };
    let cancelled = false;
    return {
      css: ".pv{display:block;width:100%;max-height:46vh;object-fit:contain;border-radius:18px;margin-top:16px;background:#0a0f12;border:1px solid rgba(255,255,255,.08)}",
      html: "<div class='mono'>SCANNING</div><h1>Reading your <em>" + (job.move === "windmill" ? "windmill" : "flare") + ".</em></h1>" +
        "<div class='card' style='text-align:center'><div id='pct' style=\"font:700 64px 'Bebas Neue',sans-serif;background:linear-gradient(90deg,var(--mint),var(--cyan),var(--violet));-webkit-background-clip:text;background-clip:text;color:transparent\">0%</div>" +
        "<div class='track'><i id='fill'></i></div><p id='look' style='margin:14px 0 0;font-weight:600;color:var(--mint)'></p><p id='step' class='small' style='margin-top:8px'>Starting...</p><p class='small' id='eta'></p><canvas class='pv' id='pv' width='320' height='180'></canvas></div>" +
        "<p class='small'>Keep this screen open. Your video stays on your phone.</p><button type='button' class='btn ghost' id='cancel'>Cancel</button>",
      async init() {
        $("#cancel").onclick = () => { cancelled = true; location.hash = "#/start"; };
        const LOOKS = ["Scanning your legs...", "Finding your hands...", "Watching your hips...", "Checking your balance..."];
        let li = 0; const lk = $("#look"); lk.textContent = LOOKS[0];
        const lt = setInterval(() => { const el = document.getElementById("look"); if (!el) { clearInterval(lt); return; } li = (li + 1) % LOOKS.length; el.textContent = LOOKS[li]; }, 5200);
        const setP = (p, step, eta) => {
          if (cancelled) return; p = Math.min(100, p);
          $("#pct").textContent = Math.floor(p) + "%"; $("#fill").style.width = p + "%"; if (step) $("#step").textContent = step;
          const fmt = s => { s = Math.max(0, Math.round(s)); return s >= 60 ? Math.floor(s / 60) + " min " + (s % 60) + " s" : s + " s"; };
          $("#eta").textContent = eta != null ? "About " + fmt(eta) + " left" : (p < 5 ? "Working out how long this will take..." : "");
        };
        try {
          const o0 = { model: lsGet("bd_model2", "full"), slow: job.slow || 1, trim: job.trim || null, preview: $("#pv"), cancelled: () => cancelled, onProgress: (f, text, eta) => setP(f * 100, text, eta) };
          o0.engine = lsGet("bd_engine", "auto");
          let data;
          try { data = await POSE.scanVideo(job.file, o0); }
          catch (e) {   // if the Pro engine fails part-way, carry on with the standard one
            if (cancelled || (e && e.message === "cancelled") || o0.engine === "mp") throw e;
            data = await POSE.scanVideo(job.file, Object.assign({}, o0, { engine: "mp" }));
          }
          if (cancelled) return;
          setP(95, job.move === "windmill" ? "Looking at your windmill..." : "Judging your flare...", null);
          await new Promise(r => setTimeout(r, 30));
          const AN = job.move === "windmill" ? W.analyze : J.analyze;
          let res = AN(data), dbg = "Read " + data.read + " pictures, body found in " + Math.round(data.foundRate * 100) + "% (" + data.model + ", " + data.delegate + ").";
          if (res.reason !== "windmill" && (!res.ok || data.foundRate < 0.5)) {   // not happy with that: look again the plain, proven way and keep the better answer
            setP(4, "Taking a closer look...", null);
            const d2 = await POSE.scanVideo(job.file, Object.assign({}, o0, { simple: true }));
            if (cancelled) return;
            const r2 = AN(d2);
            dbg += " Second look: " + Math.round(d2.foundRate * 100) + "% (" + d2.model + ", " + d2.delegate + ").";
            if (r2.ok || (!res.ok && d2.foundRate > data.foundRate)) { data = d2; res = r2; }
          }
          if (!res.ok) { lastProblem = { kind: res.reason === "windmill" ? "windmill" : "noflare", debug: dbg, move: job.move }; location.hash = "#/problem"; return; }
          const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
          delete res.filmTips;
          await Store.put({ id, t: Date.now(), move: job.move, video: job.file, raw: data, thumb: data.thumb, findings: res.findings, res, stats: { slow: job.slow || 1, seconds: data.seconds, msPerFrame: data.msPerFrame, read: data.read, delegate: data.delegate, model: data.model, w: data.w, h: data.h, duration: data.duration } });
          try {   // keep the video of the last 2 scans only, so the phone's storage doesn't fill up
            const old = sortOld(await Store.all()).filter(x => x.raw && x.id !== id);
            for (const o of old) await Store.put(Object.assign({}, o, { raw: null, video: null }));
          } catch (e) { }
          setP(100, "Done", null);
          setTimeout(() => { location.hash = "#/result/" + id; }, 400);
        } catch (e) {
          if (cancelled || (e && e.message === "cancelled")) return;
          console.error(e);
          lastProblem = { kind: "error", msg: (e && e.message) || "Something went wrong." };
          location.hash = "#/problem";
        }
      },
    };
  }

  function problemScreen() {
    const p = lastProblem || { kind: "error", msg: "Something went wrong." };
    const why = p.kind === "noflare"
      ? "I couldn't find " + (p.move === "windmill" ? "a windmill" : "a flare") + " in that clip. Make sure the clip has at least one " + (p.move === "windmill" ? "windmill" : "flare") + ", with your whole body in the frame, then try again."
      : p.msg;
    if (p.kind === "windmill") {
      return {
        css: "",
        html: "<div class='mono'>NOT A FLARE</div><h1>That looks like a <em>windmill.</em></h1><p class='lead'>Scan it as a windmill, or pick a video of your flare.</p>" +
          "<a class='btn' href='#/move/windmill'>Scan a windmill</a><a class='btn ghost' href='#/move/flare'>Try another flare video</a>",
      };
    }
    const tips = RULES.map(r => "<li><b>" + r[1] + ".</b> " + r[2] + "</li>").join("");
    return {
      css: "",
      html: "<div class='mono' style='color:var(--coral)'>COULDN'T SCAN IT</div><h1>Let's <em>film it again.</em></h1><p class='lead'>" + E(why) + "</p>" +
        "<div class='card'><ul class='tips'>" + tips + "</ul></div>" + (p.debug ? "<p class='small mono' style='opacity:.6'>" + E(p.debug) + "</p>" : "") + "<a class='btn' href='#/move/" + (p.move === "windmill" ? "windmill" : "flare") + "'>Try another video</a><a class='btn ghost' href='#/'>Home</a>",
    };
  }

  async function resultScreen(id) {
    const sc = await Store.get(id);
    if (!sc) return { redirect: "#/results" };
    let videoURL = null; try { if (sc.video) videoURL = URL.createObjectURL(sc.video); } catch (e) { }
    const doc = window.BDResult.build(Object.assign({ filmTips: J.FILM_TIPS, videoURL, vw: sc.stats && sc.stats.w, vh: sc.stats && sc.stats.h, slow: (sc.stats && sc.stats.slow) || 1 }, sc.res));
    return {
      css: ".resframe{position:fixed;inset:0;width:100%;height:100%;border:0;background:#07090a;z-index:5}",
      cls: " fullframe",
      html: "<iframe class='resframe' id='rf' title='Your flare feedback'></iframe>",
      init() { $("#rf").srcdoc = doc; },
    };
  }

  async function previewScreen() {
    // a sample result, so you can see the result page and the tip animations without scanning a video
    let res; try { res = await (await fetch("review/sample-result.json")).json(); } catch (e) { return { redirect: "#/settings" }; }
    const doc = window.BDResult.build(Object.assign({ filmTips: J.FILM_TIPS }, res));
    return {
      css: ".resframe{position:fixed;inset:0;width:100%;height:100%;border:0;background:#07090a;z-index:5}",
      cls: " fullframe",
      html: "<iframe class='resframe' id='rf' title='Sample result'></iframe>",
      init() { $("#rf").srcdoc = doc; },
    };
  }

  async function resultsScreen(q) {
    const scans = sortOld(await Store.all()), wi = withInfo(scans), rows = wi.length ? progressRows(wi) : [];
    const REMARK = k => _HUB_DO[k] || (J.SHORT && J.SHORT[k]) || "Keep practising.";
    const remarkOf = sc => { const inf = sc.findings; if (!inf) return "Saved"; if (sc.move === "windmill") return "Windmill saved. Open it for your points."; return inf.main ? REMARK(inf.main) : "Clean flare. Nicely done."; };
    // numbers
    const days = {}; scans.forEach(s => { days[dayKey(s.t)] = 1; });
    let streak = 0; { const d = new Date(); if (!days[dayKey(d.getTime())]) d.setDate(d.getDate() - 1); while (days[dayKey(d.getTime())]) { streak++; d.setDate(d.getDate() - 1); } }
    const last = scans[scans.length - 1] || null;
    const stat = (n, l) => "<div class='pst'><b>" + n + "</b><span>" + l + "</span></div>";
    // the move tiles
    const byMove = k => scans.filter(s => (s.move || "flare") === k);
    const moveTiles = MOVES.filter(m => m.ready).map(m => {
      const a = byMove(m.key), l = a[a.length - 1];
      return "<div class='pmv'><div class='pn'>" + E(m.name) + "</div>" + (l ? "<div class='pc'>" + a.length + (a.length === 1 ? " scan" : " scans") + "</div><div class='pr'>Last: " + E(remarkOf(l)) + "</div><div class='pw'>" + E(whenText(l.t)) + "</div>" : "<div class='pc'>No scans yet</div><a class='pgo' href='#/move/" + m.key + "'>Scan it</a>") + "</div>";
    }).join("");
    // last ten scans as dots: filled = clean, ring = something to fix
    const dots = scans.slice(-10).map(s => "<i class='" + ((s.findings && s.findings.main) || s.move === "windmill" ? "fx" : "ok") + "' title='" + E(whenText(s.t)) + "'></i>").join("");
    let hero = "";
    if (last) {
      const inf = last.findings;
      hero = (inf && inf.main && last.move !== "windmill")
        ? "<a class='phero' href='#/result/" + last.id + "'><span class='pk'>Work on this</span><b>" + E(REMARK(inf.main)) + "</b><small>From your last scan, " + E(whenText(last.t)) + "</small></a>"
        : "<a class='phero good' href='#/result/" + last.id + "'><span class='pk'>Last scan</span><b>" + E(remarkOf(last)) + "</b><small>" + E(whenText(last.t)) + "</small></a>";
    }
    const shareBtn = wi.length && shareCards(wi).length ? "<a class='pshare' href='#/share'>Share my progress</a>" : "";
    let check = "";
    if (rows.length) {
      check = "<h3 class='ph3'>Your checklist</h3><div class='pcard'>" + rows.map(r => {
        const [cls, txt] = r.tone === "good" ? ["ok", "Fixed"] : r.tone === "mid" ? ["mid", "Looking better"] : ["bad", "Still needs work"];
        return "<div class='pcr'><span class='pb " + cls + "'></span><span class='pn2'>" + AREA_NAME[r.key] + "</span><span class='pt " + cls + "'>" + txt + "</span></div>";
      }).join("") + "</div>";
    }
    const items = scans.slice().reverse().map(sc => {
      const th = sc.thumb ? "<img src='" + sc.thumb + "' alt=''>" : "<i></i>";
      const mv = (sc.move || "flare") === "windmill" ? "Windmill" : "Flare";
      return "<div class='pit'><a class='pth' href='#/result/" + sc.id + "'>" + th + "</a><a class='ptx' href='#/result/" + sc.id + "'><span>" + mv + " &middot; " + E(whenText(sc.t)) + "</span><b>" + E(remarkOf(sc)) + "</b></a><button type='button' class='del' data-j='" + sc.id + "'>Delete</button></div>";
    }).join("");
    const body = scans.length
      ? "<div class='pstats'>" + stat(scans.length, scans.length === 1 ? "Scan" : "Scans") + stat(Object.keys(days).length, Object.keys(days).length === 1 ? "Day" : "Days") + stat(streak, "Day streak") + "</div>" + hero +
        "<h3 class='ph3'>Your moves</h3><div class='pmvs'>" + moveTiles + "</div>" +
        (scans.length > 1 ? "<h3 class='ph3'>Last " + Math.min(10, scans.length) + " scans</h3><div class='pcard'><div class='pdots'>" + dots + "</div><p class='small' style='margin:10px 0 0'>Filled = clean. Ring = something to fix.</p></div>" : "") +
        check + shareBtn + "<h3 class='ph3'>Every scan</h3><div class='plist'>" + items + "</div><p class='small' style='text-align:center'>Saved on this phone only. Delete any scan you don't want to keep.</p>"
      : "<div class='pcard' style='margin-top:22px;text-align:center'><b style=\"font:400 26px 'Bebas Neue',sans-serif;letter-spacing:.04em\">Nothing here yet</b><p class='small'>Your scans show up here after you film your first move.</p></div><a class='pshare' href='#/pick' style='margin-top:14px'>Scan a move</a>";
    const PR_CSS = `.pstats{display:flex;gap:10px;margin-top:22px}.pst{flex:1;border-radius:22px;background:rgba(255,255,255,.055);border:1px solid rgba(255,255,255,.09);padding:14px 10px;text-align:center}.pst b{display:block;font:400 38px/1 'Bebas Neue',sans-serif;letter-spacing:.03em;background:linear-gradient(90deg,#fff,var(--cyan));-webkit-background-clip:text;background-clip:text;color:transparent}.pst span{font-size:12px;color:var(--dim)}
.phero{display:block;margin-top:14px;border-radius:26px;padding:18px;color:var(--txt);text-decoration:none;background:radial-gradient(circle at 85% 0,rgba(var(--vrg),.5),rgba(12,14,28,.9) 65%);border:1px solid rgba(255,255,255,.12)}.phero .pk{font-size:12px;color:var(--dim)}.phero b{display:block;font:400 30px/1.05 'Bebas Neue',sans-serif;letter-spacing:.03em;margin-top:6px}.phero small{display:block;color:#b4b9d8;margin-top:8px;font-size:13px}
.ph3{font:400 20px 'Bebas Neue',sans-serif;letter-spacing:.12em;color:#b4b9d8;margin:26px 0 10px}
.pmvs{display:flex;gap:10px}.pmv{flex:1;border-radius:22px;background:rgba(255,255,255,.055);border:1px solid rgba(255,255,255,.09);padding:14px}.pmv .pn{font:400 24px 'Bebas Neue',sans-serif;letter-spacing:.05em}.pmv .pc{color:var(--cyan);font-size:13px;margin-top:2px}.pmv .pr{margin-top:10px;font-size:13px;line-height:1.35;color:var(--txt)}.pmv .pw{margin-top:6px;font-size:12px;color:var(--dim)}.pgo{display:inline-block;margin-top:12px;padding:8px 14px;border-radius:99px;background:rgba(255,255,255,.1);color:#fff;text-decoration:none;font-size:13px}
.pcard{border-radius:22px;background:rgba(255,255,255,.055);border:1px solid rgba(255,255,255,.09);padding:14px 16px}.pdots{display:flex;gap:8px;align-items:center}.pdots i{flex:1;max-width:26px;aspect-ratio:1;border-radius:50%}.pdots i.ok{background:linear-gradient(135deg,var(--violet),var(--cyan))}.pdots i.fx{border:2px solid var(--violet)}
.pcr{display:flex;align-items:center;gap:12px;padding:9px 0}.pcr+.pcr{border-top:1px solid rgba(255,255,255,.07)}.pb{width:12px;height:12px;border-radius:50%}.pb.ok{background:#4be3a7}.pb.mid{background:#ffd166}.pb.bad{background:#ff6b8a}.pn2{flex:1}.pt{font-size:13px}.pt.ok{color:#4be3a7}.pt.mid{color:#ffd166}.pt.bad{color:#ff6b8a}
.pshare{display:flex;align-items:center;justify-content:center;height:54px;margin-top:22px;border-radius:99px;font:400 22px 'Bebas Neue',sans-serif;letter-spacing:.06em;color:#07080f;text-decoration:none;background:linear-gradient(90deg,#fff,var(--mint) 55%,var(--cyan))}
.plist{display:flex;flex-direction:column;gap:10px}.pit{display:flex;align-items:center;gap:12px;padding:10px;border-radius:22px;background:rgba(255,255,255,.055);border:1px solid rgba(255,255,255,.09)}.pth{flex:0 0 64px;height:64px;border-radius:18px;overflow:hidden;background:#0b1020;display:block}.pth img{width:100%;height:100%;object-fit:cover;display:block}.pth i{display:block;width:100%;height:100%}.ptx{flex:1;min-width:0;color:var(--txt);text-decoration:none}.ptx span{display:block;font-size:12px;color:var(--dim)}.ptx b{display:block;font-weight:500;font-size:15px;line-height:1.3;margin-top:3px}
.pit .del{flex:0 0 auto;border:0;background:none;color:var(--dim);font-size:12px;padding:6px;cursor:pointer}.pit .del.arm{color:#ff6b8a}`;
    return {
      css: "", cls: " fullframe",
      html: "<style>" + HUB_CSS + PR_CSS + "</style><div class='hx'><div class='page'><div class='bgglow'></div><div class='in'>" + hubTop() +
        "<h1 class='ht'>Your <b>progress</b></h1>" + body + "</div></div></div>" + hubDock("results"),
      init() {
        $$(".del").forEach(b => {
          let armed = false, t;
          b.onclick = async () => {
            if (!armed) { armed = true; b.textContent = "Sure?"; b.className = "del arm"; clearTimeout(t); t = setTimeout(() => { armed = false; b.textContent = "Delete"; b.className = "del"; }, 3000); return; }
            await Store.del(b.dataset.j); render();
          };
        });
      },
    };
  }

  async function shareScreen() {
    const wi = withInfo(sortOld(await Store.all())), cards = shareCards(wi);
    const inner = cards.length
      ? "<p class='lead'>Pick a card and post it to your story.</p><div id='cards'></div><p class='small'>On your phone, tap Share to story and choose Instagram. On a computer, the picture downloads.</p>"
      : "<div class='card'><h2>Nothing to share yet</h2><p>Scan a flare and your first card shows up here. Scan again after practising and you can share your progress.</p></div><a class='btn' href='#/move/flare'>Scan a flare</a>";
    return {
      css: CSS.share,
      html: "<a class='back' href='#/results'>&larr; My results</a><div class='mono'>SHARE</div><h1>Share your <em>progress.</em></h1>" + inner,
      init() { if (cards.length) window.BDShare.render(cards, $("#cards")); },
    };
  }

  let installEvt = null;
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; });
  const isStandalone = () => (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  // "Add to Home Screen": one tap on Android, a short how-to on iPhone (Apple doesn't allow a one-tap button)
  function addToHome() {
    if (installEvt) { installEvt.prompt(); return; }
    const steps = isIOS
      ? ["Open this page in <b>Safari</b> if it isn't already.", "Tap the <b>Share</b> button (the square with an arrow).", "Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>."]
      : ["Tap the <b>menu</b> in your browser (the three dots).", "Tap <b>Install app</b> or <b>Add to Home screen</b>.", "Tap <b>Install</b>."];
    const el = document.createElement("div"); el.className = "gate on";
    el.innerHTML = "<div class='gbox'><div class='mono'>ADD TO HOME SCREEN</div><h2 style='margin:14px 0 12px'>Put it on your phone</h2>" +
      "<ol style='margin:0 0 4px 20px;color:var(--dim);line-height:1.55;font-size:15.5px'>" + steps.map(x => "<li style='margin-bottom:10px'>" + x + "</li>").join("") + "</ol>" +
      "<p class='small' style='margin-top:6px'>Then BreakDecode opens like a normal app, full screen.</p><button type='button' class='btn' id='hdone'>Got it</button></div>";
    document.body.appendChild(el);
    $("#hdone", el).onclick = () => el.remove();
  }

  function exercisesScreen(focus) {
    const X = window.BD_EXERCISES || {}, NAMES = window.BD_EXERCISE_NAMES || {};
    const card = ex => {
      let media = "";
      if (ex.video) media = /^https?:/.test(ex.video) ? "<a class='btn' style='margin:12px 0 0' target='_blank' rel='noopener' href='" + E(ex.video) + "'>Watch the video</a>" : "<video controls playsinline preload='metadata' style='width:100%;border-radius:14px;margin-top:12px' src='" + E(ex.video) + "'></video>";
      return "<div class='card'><h2>" + E(ex.title || "") + "</h2><p>" + E(ex.text || "") + "</p>" + media + "</div>";
    };
    const sec = key => {
      const list = X[key] || [];
      return "<h3 class='lh'>" + E(NAMES[key] || key) + "</h3>" + (list.length ? list.map(card).join("") : "<div class='card'><p class='small' style='margin:0'>Exercises for this are coming soon.</p></div>");
    };
    const keys = Object.keys(NAMES), one = focus && NAMES[focus];
    return {
      html: "<a class='back' href='javascript:history.back()'>&larr; Back</a><div class='mono'>EXERCISES</div><h1>" + (one ? E(NAMES[focus]) + " <em>fix.</em>" : "Train <em>it.</em>") + "</h1>" +
        (one ? sec(focus) + "<a class='btn ghost' href='#/exercises'>All exercises</a>" : keys.map(sec).join(""))
    };
  }

  function settingsScreen() {
    const installCard = isStandalone() ? "" :
      "<div class='card'><h2>Install the app</h2><p>Add BreakDecode to your home screen so it opens like a normal app.</p><button type='button' class='btn ghost' id='inst'>Install the app</button></div>";
    const model = lsGet("bd_model2", "full");
    return {
      css: CSS.settings + ".seg{display:flex;gap:10px;margin-top:12px}.seg button{flex:1;padding:13px 10px;border-radius:16px;border:1px solid var(--line);background:var(--card);color:var(--txt);font:600 15px 'Bebas Neue',sans-serif;cursor:pointer}.seg button.on{background:linear-gradient(90deg,var(--mint),var(--cyan));color:#04110d;border-color:transparent}",
      html: BACK_MENU + "<div class='mono'>SETTINGS</div><h1>Settings.</h1>" +
                "<div class='card'><h2>Scan engine</h2><p id='eng'>Checking...</p><div class='seg' id='engseg'><button type='button' data-e='auto'>Auto</button><button type='button' data-e='small'>Faster</button><button type='button' data-e='mp'>Standard</button></div></div><div class='card'><h2>Help me fix it</h2><p>If a replay looks wrong, save the last scan's raw data and send it to Ralph. It has no video, only body-point numbers.</p><button type='button' class='btn ghost' id='dump'>Save last scan data</button><p class='small' id='dumpmsg'></p></div><div class='card'><h2>Scan quality</h2><p>Sharper is the default. Best is the most detailed but a big download and slower. Fast is quickest but can get legs wrong.</p><div class='seg' id='seg'><button type='button' data-m='lite'>Fast</button><button type='button' data-m='full'>Sharper</button><button type='button' data-m='heavy'>Best</button></div></div>" +
        "<div class='card'><h2>Teach the model</h2><p>Fix the joints the scan got wrong, on your own videos. This is how the app learns your breaking.</p><a class='btn ghost' href='#/label'>Open</a></div>" +
        "<div class='card'><h2>Coach it</h2><p>Watch your flare videos and tap what you'd tell the dancer first, second and third. I keep track of the ones you've done.</p><a class='btn ghost' href='#/coach'>Open</a></div>" +
        "<div class='card'><h2>Preview a sample result</h2><p>See the result page with the tip animations, without scanning a video.</p><a class='btn ghost' href='#/preview'>Open preview</a></div>" +
        "<div class='card'><h2>Filming guidelines</h2><p>The five rules for a clean scan.</p><button type='button' class='btn ghost' id='rules'>View guidelines</button></div>" +
        installCard +
        "<div class='card'><h2>Your videos</h2><p>Your videos never leave your phone, and they aren't saved. Only your results and a small picture are, on this phone. You can delete them any time.</p>" +
        "<button type='button' class='btn ghost danger' id='del'>Delete all my results</button><p class='small' id='delmsg'></p></div>" +
        "<div class='card'><h2>About</h2><p>BreakDecode, early version. Flare is the only move I can judge so far. Windmill is in beta, with coaching points but no scoring yet. Airflare is coming later.</p><p class='small' id='spd'></p></div>",
      init() {
        const eg = lsGet("bd_engine", "auto");
        $$("#engseg button").forEach(b => { if (b.dataset.e === eg) b.className = "on"; b.onclick = () => { lsSet("bd_engine", b.dataset.e); $$("#engseg button").forEach(x => { x.className = x.dataset.e === b.dataset.e ? "on" : ""; }); }; });
        (window.BDRtm ? BDRtm.probe() : Promise.resolve(null)).then(m => {
          $("#eng").textContent = m ? "Pro engine installed. Auto uses the most accurate model your phone can run quickly. Faster always uses the smaller one. The first scan downloads the model once." : "Pro engine is not installed yet, so scans use the Standard engine.";
        });
        $("#dump").onclick = async () => {
          const m = $("#dumpmsg"), all = sortOld(await Store.all()).filter(x => x.raw), sc = all[all.length - 1];
          if (!sc) { m.textContent = "No scan data yet. Scan a video first."; return; }
          const r = sc.raw, rd = (v, k) => Array.from(v, q => Number.isFinite(q) ? Math.round(q * k) / k : null), J2 = {}, P2 = {};
          for (const n of Object.keys(r.joints)) { J2[n] = { x: rd(r.joints[n].x, 10), y: rd(r.joints[n].y, 10), c: rd(r.joints[n].c, 100) }; if (r.pre) P2[n] = { x: rd(r.pre[n].x, 10), y: rd(r.pre[n].y, 10) }; }
          const out = { app: "breakdecode", sw: "v10", when: new Date(sc.t).toISOString(), w: r.w, h: r.h, duration: r.duration, slow: r.slow, model: r.model, delegate: r.delegate, simple: r.simple, foundRate: r.foundRate, swapsFixed: r.swapsFixed, seconds: r.seconds, read: r.read, times: rd(r.times, 1000), found: r.found, joints: J2, before_fix: P2, findings: sc.findings };
          const f = new File([JSON.stringify(out)], "breakdecode-scan-data.json", { type: "application/json" });
          try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: "BreakDecode scan data" }); m.textContent = "Shared."; return; } } catch (e) { if (e && e.name === "AbortError") return; }
          const u = URL.createObjectURL(f), l = document.createElement("a"); l.href = u; l.download = f.name; l.click(); m.textContent = "Saved to your downloads as breakdecode-scan-data.json";
        };
        $$("#seg button").forEach(b => { if (b.dataset.m === model) b.className = "on"; b.onclick = () => { lsSet("bd_model2", b.dataset.m); $$("#seg button").forEach(x => { x.className = x.dataset.m === b.dataset.m ? "on" : ""; }); }; });
        Store.all().then(all => {
          const l = sortOld(all).filter(x => x.stats && x.stats.seconds).pop(), el = $("#spd");
          if (l && el) el.textContent = "Last scan: " + Math.round(l.stats.seconds) + " s to read a " + Math.round(l.stats.duration || 0) + " s video (" + (l.stats.delegate === "GPU" ? "graphics chip" : l.stats.delegate === "CPU" ? "processor only" : l.stats.delegate) + ", " + (l.stats.msPerFrame || "?") + " ms per picture).";
        });
        $("#rules").onclick = () => Gate.open(true);
        const inst = $("#inst"); if (inst) inst.onclick = addToHome;
        const del = $("#del"), msg = $("#delmsg"); let armed = false, t;
        del.onclick = async () => {
          if (!armed) { armed = true; del.textContent = "Tap again to confirm"; clearTimeout(t); t = setTimeout(() => { armed = false; del.textContent = "Delete all my results"; }, 4000); return; }
          armed = false; del.disabled = true; const n = await Store.clear();
          msg.textContent = n === 0 ? "Nothing to delete." : "Deleted " + n + " scan" + (n === 1 ? "" : "s") + "."; del.textContent = "Delete all my results"; del.disabled = false;
        };
      },
    };
  }

  // ---------------------------------------------------------------- router
  function parseHash() {
    const h = location.hash.replace(/^#/, "") || "/", i = h.indexOf("?");
    const path = i < 0 ? h : h.slice(0, i), q = {};
    if (i >= 0) new URLSearchParams(h.slice(i + 1)).forEach((v, k) => { q[k] = v; });
    return { path, q };
  }
  let renderId = 0;
  async function render() {
    const my = ++renderId, { path, q } = parseHash();
    let s;
    const seg = path.split("/").filter(Boolean);
    try {
      if (!seg.length) s = home();
      else if (seg[0] === "start") s = await hub();
      else if (seg[0] === "pick") s = await pickMove();
      else if (seg[0] === "moves") s = moves();
      else if (seg[0] === "move") s = moveScreen(seg[1]);
      else if (seg[0] === "scan") s = scanScreen();
      else if (seg[0] === "problem") s = problemScreen();
      else if (seg[0] === "result") s = await resultScreen(seg[1]);
      else if (seg[0] === "results") s = await resultsScreen(q);
      else if (seg[0] === "share") s = await shareScreen();
      else if (seg[0] === "settings") s = settingsScreen();
      else if (seg[0] === "about") s = aboutScreen();
      else if (seg[0] === "exercises") s = exercisesScreen(seg[1]);
      else if (seg[0] === "label") s = window.BDLabel.screen();
      else if (seg[0] === "coach") s = window.BDCoach.screen();
      else if (seg[0] === "preview") s = await previewScreen();
      else s = { redirect: "#/" };
    } catch (e) {
      console.error(e);
      s = { css: "", html: "<div class='mono' style='color:var(--coral)'>OOPS</div><h1>Something <em>broke.</em></h1><p class='lead'>" + E(e && e.message) + "</p><a class='btn' href='#/start'>Back to the menu</a>" };
    }
    if (my !== renderId) return;
    if (s.redirect) { location.hash = s.redirect; return; }
    routeStyle.textContent = s.css || "";
    app.className = "wrap" + (s.cls || "");
    document.body.classList.toggle("noscroll", (s.cls || "").indexOf("fullframe") >= 0);
    app.innerHTML = s.html;
    window.scrollTo(0, 0);
    if (s.init) s.init();
  }

  // ---------------------------------------------------------------- start
  document.getElementById("theme-css").textContent = window.BD_THEME || "";
  document.getElementById("base-css").textContent = CSS.base + ".seg{display:flex;gap:8px;margin:14px 0 6px}.seg button{flex:1;padding:12px 6px;border-radius:15px;border:1px solid var(--line);background:var(--card);color:var(--txt);font:600 13.5px 'Bebas Neue',sans-serif;cursor:pointer}.seg button.on{background:linear-gradient(90deg,var(--mint),var(--cyan));color:#04110d;border-color:transparent}[hidden]{display:none!important}.noscroll{overflow:hidden}.noscroll .wrap{padding:0;max-width:none}.sc canvas{display:block}";
  setTheme(lsGet("bd_theme", "violet"), false);
  // every fresh launch of the app starts on the "Start your journey" page
  try { if (!sessionStorage.getItem("bd_launched")) { sessionStorage.setItem("bd_launched", "1"); if (/^#\/start/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search); } } catch (e) { }
  window.addEventListener("hashchange", render);
  window.BD = { Store, render, setTheme, progressRows, shareCards, Gate };   // handy for testing
  render();
  setTimeout(() => { try { POSE.warmup(lsGet("bd_model2", "full")); } catch (e) { } }, 2500);
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    // check for a newer version every time the app opens or comes back to the front, and switch to it straight away
    let had = !!navigator.serviceWorker.controller, swapped = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (had && !swapped) { swapped = true; location.reload(); } had = true; });
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => {
      const chk = () => { try { r.update(); } catch (e) { } };
      document.addEventListener("visibilitychange", () => { if (!document.hidden) chk(); });
      chk();
    }).catch(() => { });
  }
})();
