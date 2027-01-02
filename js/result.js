// FILE NAME: result.js
// Builds the feedback page for one scan (the coach's remark, the checks, drills, tips and the animated replay).
// It is shown inside the app in its own frame, so its styles never clash with the other screens.
(function () {
  "use strict";
  const E = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ICON_OK = '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_BAD = '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M12 6v8M12 18v.01" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>';
  const ICON_NA = '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M7 12h10" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';

  // the moving hologram at the top: the drawing itself lives in holo.js, in the app around this page
  const REPLAY_SCRIPT = `parent.BDHolo.play(document.getElementById('cv'), __REPLAY__, { clock: document.getElementById('clock'), bar: document.getElementById('prog') });`;

  function build(res) {
    const problems = res.problems, track = res.track;
    const J = window.BDJudge;
    // "Hands at the start" is only worth a mention when it needs work
    const shown = res.tiles.filter(t => t.key !== "hands" || t.state === "bad"), plain = shown.filter(t => t.state !== "bad");
    const tiles = shown.map(t => {
      const wide = plain.length % 2 === 1 && t === plain[plain.length - 1];
      if (t.state === "bad") return `<div class="tile bad tap" onclick="parent.location.hash='#/exercises/${t.key}'"><div class="trow"><span class="ti bad">${ICON_BAD}</span><span class="chip bad">WORK ON THIS</span></div><div class="tname">${E(t.name)}</div><p>${E((J.TIPS[t.key] || [t.short])[0])}</p><div class="tex">EXERCISES &rarr;</div></div>`;
      if (t.state === "ok") return `<div class="tile ok tap${wide ? " wide" : ""}" onclick="parent.location.hash='#/exercises/${t.key}'"><div class="trow"><span class="ti ok">${ICON_OK}</span><span class="chip ok">SOLID</span></div><div class="tname">${E(t.name)}</div><div class="td">${E(t.desc)}</div><div class="tex">EXERCISES &rarr;</div></div>`;
      return `<div class="tile na${wide ? " wide" : ""}"><div class="trow"><span class="ti na">${ICON_NA}</span><span class="chip na">NOT IN VIDEO</span></div><div class="tname">${E(t.name)}</div><div class="td">${E(t.desc)}</div></div>`;
    }).join("");

    const WM = res.kind === "windmill", MV = WM ? "Windmill" : "Flare";
    // short clips that show a tip (files live in the anim/ folder). A clip loads only when its picture is tapped.
    const CLIPS = {
      handstand: { file: "press-handstand-2", title: "Press handstand", keys: ["drop", "onward"] },
      kick: { file: "kick-sides", title: "Kick your legs to the sides", keys: ["kick"] },
    };
    const animSeen = {}; let animModal = "";
    const animFor = key => {
      const id = Object.keys(CLIPS).find(k => !animSeen[k] && CLIPS[k].keys.includes(key));
      if (!id) return "";
      animSeen[id] = true;
      const c = CLIPS[id], base = new URL("anim/", document.baseURI || location.href).href;
      animModal += `<div class="am" id="am-${id}" onclick="closeAnim('${id}')"><div class="amc" onclick="event.stopPropagation()"><button class="amx" onclick="closeAnim('${id}')" aria-label="Close">&times;</button><video id="amv-${id}" muted loop playsinline webkit-playsinline poster="${base}${c.file}.jpg" data-src="${base}${c.file}.mp4"></video><div class="amt">${c.title}</div></div></div>`;
      return `<button type="button" class="tipvid" onclick="openAnim('${id}')" aria-label="Watch: ${c.title}"><img src="${base}${c.file}.jpg" alt=""><i>&#9654;</i><span>Tap to see how</span></button>`;
    };
    let more = "", focus, drills = "", badge, h1, live, checks = "", tipsSec = "", notice = "";
    const drillCards = res.drills.map((d, i) => `<div class="drill"><div class="num">${String(i + 1).padStart(2, "0")}</div><div><div class="for">FOR: ${E(d.for.toUpperCase())}</div><p>${E(d.text)}</p></div></div>`).join("");
    if (WM) {
      badge = '<span class="check"><svg viewBox="0 0 24 24" width="16" height="16"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#04120e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>SCAN COMPLETE';
      h1 = "Windmill<br>scan <em>done</em>";
      live = '<span class="live"><i></i>BETA</span>';
      focus = `
    <div class="head rise" style="--d:.3s"><span class="idx">01</span><span class="label">WATCH FOR THESE IN YOUR REPLAY</span></div>
    <section class="focus rise" style="--d:.35s">
      <div class="rings"></div>
      <div class="tag"><i></i>WINDMILL BETA</div>
      <h2>I TRACKED YOUR WINDMILL</h2>
      <p>I'm still learning to judge windmills, so I won't give you a pass or fail yet. Watch your replay and check these yourself:</p>
    </section>
    <div class="drills rise" style="--d:.4s">${res.points.slice(0, 1).map((p, i) => `<div class="drill"><div class="num">01</div><div><div class="for">${E(p[0])}</div><p>${E(p[1])}</p></div></div>`).join("")}</div>`;
      more = `<div class="mh">ALSO WATCH FOR</div><div class="drills">${res.points.slice(1).map((p, i) => `<div class="drill"><div class="num">${String(i + 2).padStart(2, "0")}</div><div><div class="for">${E(p[0])}</div><p>${E(p[1])}</p></div></div>`).join("")}</div>` +
        `<div class="mh">MORE DRILLS</div><div class="drills">${res.practice.slice(1).map((p, i) => `<div class="drill"><div class="num">${String(i + 2).padStart(2, "0")}</div><div><div class="for">${E(p[0])}</div><p>${E(p[1])}</p></div></div>`).join("")}</div>`;
      drills = `
    <section class="rise" style="--d:.55s">
      <div class="head"><span class="idx">02</span><span class="label">PRACTISE THIS</span></div>
      <div class="drills">${res.practice.slice(0, 1).map((p, i) => `<div class="drill"><div class="num">01</div><div><div class="for">${E(p[0])}</div><p>${E(p[1])}</p></div></div>`).join("")}</div>
      <a href="#" onclick="parent.location.hash='#/exercises/windmill';return false" class="exlink" style="margin-top:12px"><span class="exic">&#9654;</span><span><b>WINDMILL EXERCISES</b><br>Drills and videos</span><span class="exar">&rarr;</span></a>
    </section>`;
      tipsSec = `
  <section class="rise" style="--d:.65s">
    <div class="head"><span class="idx">03</span><span class="label">WINDMILL STYLES</span><span class="swipe">SWIPE →</span></div>
    <div class="nexts">${res.tips.map(t => `<div class="next"><div class="nn">${E(t.badge)}</div><h4>${E(t.title)}</h4><p>${E(t.text)}</p></div>`).join("")}</div>
  </section>`;
    } else if (track === "refuse") {
      focus = `
    <div class="head rise" style="--d:.3s"><span class="idx bad">01</span><span class="label">WHAT HAPPENED</span></div>
    <section class="focus bad rise" style="--d:.35s">
      <div class="tag bad"><i></i>RESCAN NEEDED</div>
      <h2>I COULDN'T SEE YOU CLEARLY</h2>
      <p>I won't guess at your flare when I can't see it. Here is what went wrong:</p>
      <ul class="reasons">${res.refuseReasons.map(r => `<li>${E(r)}</li>`).join("")}</ul>
    </section>`;
      drills = `
    <section class="rise" style="--d:.55s">
      <div class="head"><span class="idx">02</span><span class="label">HOW TO FILM IT AGAIN</span></div>
      <div class="drills">${res.filmTips.map((t, i) => `<div class="drill"><div class="num">${String(i + 1).padStart(2, "0")}</div><div><div class="for">FOR: A BETTER VIDEO</div><p>${E(t)}</p></div></div>`).join("")}</div>
    </section>`;
      badge = '<span class="check bad"><svg viewBox="0 0 24 24" width="16" height="16"><path d="M12 6v8M12 18v.01" fill="none" stroke="#1a0904" stroke-width="3" stroke-linecap="round"/></svg></span>SCAN NOT CLEAR';
      h1 = 'Flare<br>scan <em class="bad">unclear</em>';
      live = '<span class="live bad"><i></i>RESCAN NEEDED</span>';
    } else {
      badge = '<span class="check"><svg viewBox="0 0 24 24" width="16" height="16"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#04120e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>SCAN COMPLETE';
      h1 = "Flare<br>scan <em>success</em>";
      live = '<span class="live"><i></i>ANALYSIS DONE</span>';
      if (problems.length) {
        const tips = J.tipsFor(problems);
        focus = `
    <div class="head rise" style="--d:.3s"><span class="idx">01</span><span class="label">YOUR TIPS</span></div>
    ${tips.map((t, i) => `<section class="focus tip rise" style="--d:${(.35 + i * .05).toFixed(2)}s">
      <div class="tag"><i></i>TIP ${i + 1}</div>
      <h2>${E(t.title)}</h2>
      <p>${E(t.text)}</p>
      ${animFor(t.key)}
    </section>`).join("")}`;
        drills = `
    <section class="rise" style="--d:.55s">
      <div class="head"><span class="idx">02</span><span class="label">EXERCISES</span></div>
      <a href="#" onclick="parent.location.hash='#/exercises/${tips[0].key}';return false" class="exlink"><span class="exic">&#9654;</span><span><b>SEE THE EXERCISES</b></span><span class="exar">&rarr;</span></a>
    </section>`;
      } else {
        focus = `
    <div class="head rise" style="--d:.3s"><span class="idx">01</span><span class="label">COACH'S REMARK</span></div>
    <section class="focus rise" style="--d:.35s">
      <div class="rings"></div>
      <div class="tag"><i></i>LOOKING GOOD</div>
      <h2>CLEAN FLARES</h2>
      <p>Nice flares. I can't see anything clearly wrong here. Keep practising, repetition is the next step.</p>${res.fewRounds ? `<div class="why"><div class="wl">// NEXT LEVEL</div><p>The more rounds you stack in a row, the higher, fresher and cleaner every flare gets, and even your first few start to look better. Aim for 10. If you can't get there yet, push one more round each time and it will come.</p></div>` : ""}
    </section>`;
      }
      checks = `
  <section class="rise" style="--d:.45s">
    <div class="head"><span class="idx">${problems.length ? "03" : "02"}</span><span class="label">WHAT I SAW</span></div>
    <div class="grid">${tiles}</div>
  </section>`;
      const nxt = res.tips.map(t => { const wm = /WINDMILL/i.test(t.title); return `<div class="next${"?!".includes(t.badge) ? " ask" : ""}"${wm ? ` onclick="parent.location.hash='#/exercises/windmill'" style="cursor:pointer"` : ""}><div class="nn">${E(t.badge)}</div><h4>${E(t.title)}</h4><p>${E(t.text)}</p>${wm ? `<div class="go">SEE WINDMILL EXERCISES &rarr;</div>` : ""}</div>`; }).join("");
      tipsSec = `
  <section class="rise" style="--d:.65s">
    <div class="head"><span class="idx">${problems.length ? "04" : "03"}</span><span class="label">FOR EVERY FLARE</span><span class="swipe">SWIPE →</span></div>
    <div class="nexts">${nxt}</div>
  </section>`;
    }
    const moreBlock = (more || checks || tipsSec) ? `<details class="more rise" style="--d:.7s"><summary>MORE DETAILS<i></i></summary><div class="mb">${more}${checks}${tipsSec}</div></details>` : "";
    const hasAnim = !!(window.BDHolo && window.BDHolo.canPlay(res.replay));
    const tracking = { ok: "CLEAN", caution: "PARTIAL", refuse: "POOR" }[track];
    const chips = "";
    const replayJSON = hasAnim ? JSON.stringify(res.replay).replace(/<\//g, "<\\/") : "";
    const script = hasAnim ? REPLAY_SCRIPT.replace("__REPLAY__", () => replayJSON) : "";   // no body found, no player, so no replay script
    const nav = `<div style="position:fixed;left:14px;right:14px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:99;display:flex;gap:10px;padding:8px;border-radius:24px;background:rgba(7,9,10,.72);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border:1px solid rgba(255,255,255,.12);box-shadow:0 14px 40px rgba(0,0,0,.5);font-family:system-ui,sans-serif">
<a href="#" onclick="parent.location.hash='#/start';return false" style="flex:1;text-align:center;padding:13px;border-radius:17px;background:rgba(255,255,255,.07);color:#e8f3f0;text-decoration:none;font-weight:600">Menu</a>
<a href="#" onclick="parent.location.hash='#/move/${MV.toLowerCase()}';return false" style="flex:2;text-align:center;padding:13px;border-radius:17px;background:linear-gradient(90deg,#fff,#cfc8ff 55%,#9fe9ff);color:#07080f;text-decoration:none;font-weight:700">Scan another ${MV.toLowerCase()}</a></div><div style="height:96px"></div>`;
    const themeR = () => { try { const cs = getComputedStyle(document.documentElement), g = n => cs.getPropertyValue(n).trim(); return (window.BD_THEME_R || '') + ':root{--mint:' + g('--mint') + ';--cyan:' + g('--cyan') + ';--violet:' + g('--violet') + '}'; } catch (e) { return window.BD_THEME_R || ''; } };
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark">
<title>${MV} feedback</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Bebas+Neue&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet">
<style>@font-face{font-family:'Bebas Neue';font-weight:100 900;src:url(${new URL('fonts/bebas-neue-latin-400-normal.woff2', document.baseURI).href}) format('woff2')}${window.BD_CSS.feedback.replace(/46,\s*242,\s*192/g,'150,125,255').replace(/24,\s*150,\s*140/g,'70,50,180').replace(/24,\s*60,\s*58/g,'30,26,70').replace(/39,\s*200,\s*255/g,'0,212,255').replace(/#2ef2c0/gi,'var(--mint)').replace(/#27c8ff/gi,'var(--cyan)').replace(/#0f8f86/gi,'#4a35c8').replace(/#0b7fa8/gi,'#2a6fd6').replace(/#b9fff0/gi,'#e3dcff').replace(/#04120e/gi,'#07080f')}${themeR()}
.player{margin-bottom:28px}.hud-bot #clock{font-size:17px;line-height:1}.tip+.tip{margin-top:12px}.tipvid{position:relative;display:block;width:100%;margin-top:16px;padding:0;border:1px solid rgba(255,255,255,.16);border-radius:18px;overflow:hidden;background:#020611;cursor:pointer}.tipvid img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover}.tipvid i{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,var(--violet),var(--cyan));color:#fff;font-style:normal;font-size:18px;padding-left:3px}.tipvid span{position:absolute;left:0;right:0;bottom:0;padding:22px 14px 12px;background:linear-gradient(transparent,rgba(2,6,17,.9));color:#fff;font:600 14px 'Inter',sans-serif;text-align:center}
.am{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(3,4,10,.86);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}.am.on{display:flex}.amc{position:relative;width:min(92vw,520px);border-radius:26px;overflow:hidden;background:#020611;border:1px solid rgba(255,255,255,.14)}.amc video{display:block;width:100%;max-height:70vh;object-fit:contain;background:#020611}.amx{position:absolute;right:10px;top:10px;z-index:2;width:38px;height:38px;border-radius:50%;border:0;background:rgba(0,0,0,.55);color:#fff;font-size:24px;line-height:1;cursor:pointer}.amt{padding:12px 16px 16px;text-align:center;font:600 13px 'Inter',sans-serif;color:var(--text)}
.more{margin:22px 0 4px}.more summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;padding:16px 18px;border-radius:18px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);font-family:'Space Mono',monospace;font-size:11.5px;letter-spacing:.16em;color:var(--text)}.more summary::-webkit-details-marker{display:none}.more summary i{width:9px;height:9px;border-right:2px solid var(--mint);border-bottom:2px solid var(--mint);transform:rotate(45deg);transition:transform .2s}.more[open] summary i{transform:rotate(-135deg)}.mb{padding-top:14px}.mh{margin:18px 0 8px;font-family:'Space Mono',monospace;font-size:10.5px;letter-spacing:.16em;color:var(--cyan)}.mt{margin:0 0 6px;font-size:18px}.focus.good{border-color:rgba(46,242,192,.3)}.tap{cursor:pointer}.tex{margin-top:10px;font-family:'Space Mono',monospace;font-size:9.5px;letter-spacing:.14em;color:var(--cyan)}.exlink{display:flex;align-items:center;gap:14px;padding:16px;border-radius:22px;text-decoration:none;color:var(--text);background:linear-gradient(150deg,rgba(46,242,192,.14),rgba(255,255,255,.03) 65%);border:1px solid rgba(46,242,192,.35);font-size:14px;line-height:1.4;color:#b7c3c0}.exlink b{font-family:'Space Mono',monospace;font-size:11.5px;letter-spacing:.16em;color:var(--text)}.exic{flex:none;width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:linear-gradient(135deg,var(--mint),var(--cyan));color:#04120e;font-size:14px}.exar{margin-left:auto;color:var(--mint);font-size:20px}.next .go{margin-top:14px;font-family:'Space Mono',monospace;font-size:10.5px;letter-spacing:.14em;color:var(--cyan)}</style></head>
<body>
<div class="bg"><i class="blob b1"></i><i class="blob b2"></i><i class="blob b3"></i><div class="grid-bg"></div><div class="grain"></div></div>
<main class="phone">
  <div class="top">
    <div class="brand"><svg width="22" height="22" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#2ef2c0" stroke-width="2"/><circle cx="12" cy="12" r="3.2" fill="#2ef2c0"/></svg>${MV.toUpperCase()}<span>//</span>CHECK</div>
    ${live}
  </div>
  <div class="success rise">${badge}</div>
  <h1 class="rise" style="--d:.05s">${h1}</h1>
  <div class="pills rise" style="--d:.1s">${chips}</div>
  ${hasAnim ? `  <div class="player rise" style="--d:.15s">
    <div class="prings"></div><div class="scan"></div>
    <canvas id="cv" width="1140" height="840"></canvas>
    <span class="corner c1"></span><span class="corner c2"></span><span class="corner c3"></span><span class="corner c4"></span>
    <div class="hud-top"><span>// YOUR ${MV.toUpperCase()}, SCANNED</span><span class="rec"><i></i>REPLAY</span></div>
    <div class="hud-bot"><div id="clock">00:00.0</div><div class="track"><i id="prog"></i></div></div>
  </div>` : ""}
  ${notice}
  ${focus}
  ${drills}
  ${moreBlock}
  <div class="foot">KEEP TRAINING</div>
</main>
${nav}
${animModal}
<script>function openAnim(id){var m=document.getElementById('am-'+id),v=document.getElementById('amv-'+id);if(!m)return;if(!v.src)v.src=v.getAttribute('data-src');m.classList.add('on');v.currentTime=0;var p=v.play();if(p&&p.catch)p.catch(function(){});}function closeAnim(id){var m=document.getElementById('am-'+id),v=document.getElementById('amv-'+id);if(!m)return;m.classList.remove('on');v.pause();}<\/script>
<script>${script}<\/script>
</body></html>`;
  }

  window.BDResult = { build };
})();
