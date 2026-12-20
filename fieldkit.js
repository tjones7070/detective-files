/*!
 * Detective's Field Kit: shared detective tools for Detective Files games.
 *
 * Add to any game page (just before </body>, after notepad.js if you use it):
 *   <script src="fieldkit.js" data-game="my-game-id"></script>
 * Optional: data-tools="ring,codes,mirror" shows only those tools.
 *
 * A FIELD KIT button sits above the notepad button. Drag it anywhere (it remembers the spot; double-click puts it back).
 * Tapping it opens a drawer from the left; the page moves over to make room (body.fk-open, CSS var --fk-w). Tools:
 *   ring     Decoder ring: spin the inner wheel to crack a shift cipher
 *   codes    Code breaker: number code (A=1), backwards alphabet, reversed text, phone keypad
 *   mirror   Hand mirror: drag it over anything to see it reversed (backwards writing marked data-fk-mirror reads normally)
 *   uv       Blacklight: sweep it over the page to reveal anything marked data-fk-uv
 *   lens     Magnifying glass: hold it by the handle (the pointer or your finger) and move it over anything, like tiny print marked data-fk-tiny
 *   red      Red decoder lens: drag it over a data-fk-redword pattern to see the hidden word
 *   morse    Morse and tap code card, with a translator
 *   pigpen   Pigpen key, with a translator
 *   compass  Compass and pace grid for map clues
 *   prints   Fingerprint kit: compare prints marked data-fk-print
 *   kit      Paper Field Kit: a printable page with a cut-out decoder ring and code cards
 *
 * Clue markup the Field Kit understands (put it in any clue):
 *   <span data-fk-mirror>Backwards writing</span>          reads normally in the hand mirror
 *   <span data-fk-uv>Invisible ink</span>                   glows under the blacklight
 *   <span data-fk-tiny>Very small print</span>              readable through the magnifying glass
 *   <span data-fk-redword="WORD"></span>                    a red-and-blue scribble hiding WORD
 *   <span data-fk-pigpen="MEET AT DAWN"></span>             drawn in pigpen symbols
 *   <span data-fk-print="loop:5"></span>                    a fingerprint: arch, tented, loop, whorl or double, then a number; add :partial for a smudge
 *   <div data-fk-lock="SHA-256 of the code" data-fk-digits="4" data-fk-reveal="#secret"></div>   a padlock that opens #secret
 *
 * JS API: DetectiveFieldKit.open(tool), .close(), .render(rootElement) after adding clue markup to the page.
 */
(function () {
  "use strict";
  if (window.DetectiveFieldKit) return;
  var me = document.currentScript;
  var GAME = (me && me.getAttribute("data-game")) || location.pathname.replace(/\W+/g, "-");
  var ONLY = me && me.getAttribute("data-tools") ? me.getAttribute("data-tools").split(/[\s,]+/) : null;
  var AZ = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  if (!document.getElementById("np-fonts")) {
    var lk = document.createElement("link");
    lk.id = "tb-fonts"; lk.rel = "stylesheet";
    lk.href = "https://fonts.googleapis.com/css2?family=Patrick+Hand&family=Special+Elite&display=swap";
    document.head.appendChild(lk);
  }

  /* ---------- styles ---------- */
  var css = `
.tb-fab{touch-action:none;position:fixed;right:18px;bottom:104px;z-index:74;width:66px;height:66px;border:none;background:none;padding:0;cursor:pointer;filter:drop-shadow(0 4px 6px rgba(0,0,0,.35));transition:transform .15s;-webkit-tap-highlight-color:transparent}
.tb-fab:hover{transform:rotate(6deg) scale(1.06)}
.tb-fab span{position:absolute;left:50%;bottom:-6px;transform:translateX(-50%);background:#2b1d12;color:#f3e3c3;font:11px "Special Elite","Courier New",monospace;padding:2px 7px;border-radius:4px;letter-spacing:.06em;white-space:nowrap}
body.np-open .tb-fab:not(.tb-moved){right:calc(var(--np-w) + 18px)}
.tb-fab.tb-moved{transition:none}
.tb-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.tb-grid button{background:#f3e3c3;color:#2b1d12;border:none;border-radius:10px;padding:8px 4px;min-height:74px;cursor:pointer;font:14px/1.15 "Patrick Hand","Comic Sans MS",cursive;display:flex;flex-direction:column;align-items:center;gap:4px}
.tb-grid button svg{width:30px;height:30px}
.tb-grid button.on{background:#f9a825}
.tb-kitbtn{margin-top:10px;width:100%;background:#c62828;color:#fff;border:none;border-radius:10px;min-height:44px;font:16px "Special Elite","Courier New",monospace;cursor:pointer}
.tb-min{background:#f3e3c3;color:#2b1d12;border:none;border-radius:50%;width:32px;height:32px;font-size:20px;line-height:1;cursor:pointer;flex:none}
.tb-win.tb-folded .tb-body{display:none}
.tb-win.tb-folded{width:min(260px,calc(100vw - 20px))}
.tb-x{background:#c62828;color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:16px;cursor:pointer;flex:none}
.tb-win{position:fixed;z-index:79;width:min(380px,calc(100vw - 20px));max-height:calc(100vh - 24px);overflow:auto;background:#fdf6d8;color:#2b1d12;border-radius:12px;box-shadow:0 16px 44px rgba(0,0,0,.5);font:17px/1.4 "Patrick Hand","Comic Sans MS",cursive}
.tb-win .tb-bar{display:flex;align-items:center;gap:8px;padding:8px 10px 8px 14px;background:#5a3a22;color:#f3e3c3;cursor:move;touch-action:none;border-radius:12px 12px 0 0;position:sticky;top:0;z-index:2}
.tb-win .tb-bar b{flex:1;font:400 16px "Special Elite","Courier New",monospace;letter-spacing:.08em}
.tb-body{padding:12px 14px 14px}
.tb-body p{margin:0 0 8px}
.tb-body textarea,.tb-body input[type=text],.tb-body select{width:100%;box-sizing:border-box;font:18px "Patrick Hand","Comic Sans MS",cursive;padding:8px;border:1px solid #c9b88f;border-radius:8px;background:#fff;color:#1a237e}
.tb-body textarea{min-height:64px;resize:vertical}
.tb-out{min-height:32px;margin-top:8px;padding:8px;border-radius:8px;background:#efe3bf;font:20px "Special Elite","Courier New",monospace;letter-spacing:.06em;overflow-wrap:anywhere;color:#8e1b1b}
.tb-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}
.tb-btn{background:#5a3a22;color:#f3e3c3;border:none;border-radius:8px;min-height:40px;padding:0 14px;font:16px "Patrick Hand","Comic Sans MS",cursive;cursor:pointer}
.tb-btn.on{background:#f9a825;color:#2b1d12}
.tb-ring{display:block;width:100%;max-width:320px;margin:0 auto;touch-action:none;cursor:grab;user-select:none}
.tb-ring text{font:700 15px "Special Elite","Courier New",monospace;user-select:none}
.tb-tbl{width:100%;border-collapse:collapse;font:15px "Special Elite","Courier New",monospace}
.tb-tbl td{border:1px solid #d8c99f;padding:3px 5px;text-align:center}
.tb-tap td{width:20%;padding:6px}
[data-fk-mirror]{display:inline-block;transform:scaleX(-1);transition:transform .5s}
.tb-hm{position:fixed;z-index:80;width:248px;height:300px;cursor:grab;touch-action:none;filter:drop-shadow(0 10px 16px rgba(0,0,0,.4));-webkit-user-select:none;user-select:none}.tb-hm:active{cursor:grabbing}.tb-hm>svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3}.tb-hm-glass{position:absolute;left:14px;top:14px;width:220px;height:170px;border-radius:50%;overflow:hidden;background:rgba(225,235,245,.12)}.tb-hm-ref{position:absolute;inset:0;overflow:hidden}.tb-hm-glass:after{content:"";position:absolute;inset:0;border-radius:50%;pointer-events:none;z-index:2;background:linear-gradient(125deg,rgba(255,255,255,.38) 0,rgba(255,255,255,.1) 18%,transparent 30%,transparent 52%,rgba(255,255,255,.16) 58%,transparent 64%,transparent 72%,rgba(255,255,255,.1) 76%,transparent 82%),radial-gradient(ellipse at 30% 22%,rgba(255,255,255,.28),transparent 45%),linear-gradient(180deg,rgba(210,225,240,.1),rgba(160,180,200,.14));box-shadow:inset 0 0 22px rgba(255,255,255,.45),inset 0 -8px 18px rgba(80,90,110,.18)}
[data-fk-uv]{color:transparent!important;text-shadow:none!important;transition:color .25s,text-shadow .25s}
[data-fk-uv].tb-glow{color:#d4ff3a!important;text-shadow:0 0 6px #b2ff00,0 0 14px #7cff00!important}
[data-fk-tiny]{font-size:5px!important;line-height:1.2;letter-spacing:0;opacity:.85}
.tb-dark{position:fixed;inset:0;z-index:77;pointer-events:none;background:radial-gradient(circle 120px at var(--x,50%) var(--y,50%),rgba(150,70,255,.28),rgba(30,0,60,.55) 70%,rgba(5,0,15,.72) 160px)}
.tb-glass{position:fixed;z-index:80;width:300px;height:300px;pointer-events:none;filter:drop-shadow(0 10px 16px rgba(0,0,0,.4))}
.tb-glass>svg{position:absolute;inset:0;width:100%;height:100%;z-index:3;overflow:visible}
.tb-lg{position:absolute;width:190px;height:190px;border-radius:50%;overflow:hidden;background:rgba(235,244,252,.18)}
.tb-lg:after{content:"";position:absolute;inset:0;border-radius:50%;z-index:2;pointer-events:none;background:linear-gradient(130deg,rgba(255,255,255,.34) 0,rgba(255,255,255,.08) 20%,transparent 32%,transparent 60%,rgba(255,255,255,.12) 66%,transparent 72%),radial-gradient(circle at 32% 26%,rgba(255,255,255,.3),transparent 40%);box-shadow:inset 0 0 20px rgba(255,255,255,.5),inset 0 -8px 16px rgba(60,70,90,.18)}
.tb-mag{position:absolute;inset:0;overflow:hidden;border-radius:50%}
html.tb-nocursor,html.tb-nocursor *{cursor:none!important}
html.tb-nocursor .tb-win,html.tb-nocursor .tb-win *{cursor:auto!important}
html.tb-nocursor .tb-win .tb-bar{cursor:move!important}
.tb-redlens{position:fixed;z-index:80;width:240px;height:150px;border-radius:12px;border:6px solid rgba(43,29,18,.7);background:#ff1a1a;mix-blend-mode:multiply;cursor:move;touch-action:none;box-shadow:0 8px 20px rgba(0,0,0,.35)}
.tb-redlens span{position:absolute;left:8px;top:4px;font:12px "Special Elite",monospace;color:#000;opacity:.6}
.tb-grid-ov{position:fixed;inset:0;z-index:76;pointer-events:none;background-image:linear-gradient(rgba(198,40,40,.35) 1px,transparent 1px),linear-gradient(90deg,rgba(198,40,40,.35) 1px,transparent 1px);background-size:40px 40px}
.tb-compass{opacity:.85;position:fixed;z-index:80;width:190px;height:190px;touch-action:none;cursor:move;filter:drop-shadow(0 6px 10px rgba(0,0,0,.45))}
.tb-pp{display:inline-flex;flex-wrap:wrap;gap:4px 2px;vertical-align:middle}
.tb-pp svg{width:1.6em;height:1.6em;overflow:visible}
.tb-pp .sp{width:.8em}
.tb-print{display:inline-block;width:92px;height:112px;cursor:pointer;vertical-align:middle;background:#fff;border-radius:6px;box-shadow:0 0 0 1px rgba(0,0,0,.15)}
.tb-print.pick{box-shadow:0 0 0 3px #f9a825}
.tb-cmp{display:grid;grid-template-columns:1fr 1fr;gap:10px;text-align:center}
.tb-cmp svg{width:100%;height:auto;background:#fff;border-radius:8px;box-shadow:0 0 0 1px #d8c99f}
.tb-types{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;text-align:center;font-size:13px}
.tb-types svg{width:100%;height:auto;background:#fff;border-radius:6px}
.tb-lock{display:inline-flex;flex-direction:column;align-items:center;gap:8px;background:linear-gradient(#c9a227,#8a6b12);padding:16px 18px 14px;border-radius:14px 14px 18px 18px;position:relative;margin-top:44px;box-shadow:0 8px 16px rgba(0,0,0,.35)}
.tb-lock:before{content:"";position:absolute;top:-40px;left:50%;width:70px;height:56px;margin-left:-35px;border:10px solid #9e9e9e;border-bottom:none;border-radius:40px 40px 0 0;transition:transform .4s}
.tb-lock.open:before{transform:translateY(-14px) rotate(-12deg)}
.tb-wheels{display:flex;gap:6px}
.tb-wheel{display:flex;flex-direction:column;align-items:center;background:#1e1e1e;border-radius:8px;padding:2px}
.tb-wheel button{background:none;border:none;color:#f3e3c3;width:42px;height:28px;font-size:16px;cursor:pointer}
.tb-wheel b{display:block;width:42px;text-align:center;font:700 26px "Special Elite",monospace;color:#fff;background:#3a3a3a;border-radius:4px;padding:2px 0}
.tb-lock .tb-btn{background:#2b1d12}
.tb-lockmsg{font:14px "Special Elite",monospace;color:#2b1d12;min-height:1.2em}
@media (max-width:600px){.tb-fab{right:12px;bottom:88px;width:56px;height:56px}}
:root{--fk-w:min(380px,92vw)}
body{transition:padding-left .32s cubic-bezier(.2,.8,.25,1),padding-right .32s cubic-bezier(.2,.8,.25,1)}
@media (min-width:700px){:root{--fk-w:min(380px,40vw)}body.fk-open{padding-left:var(--fk-w)}body.fk-open dialog[open]{margin-left:calc(var(--fk-w) + 12px)}body.fk-open .modal{padding-left:calc(var(--fk-w) + 12px)}}
body.fk-resizing,body.fk-resizing dialog{transition:none!important;user-select:none;-webkit-user-select:none}
.fk-drawer{position:fixed;top:0;left:0;bottom:0;width:var(--fk-w);z-index:78;display:flex;transform:translateX(-105%);transition:transform .32s cubic-bezier(.2,.8,.25,1);background:rgba(43,29,18,.8);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:#f3e3c3;box-shadow:8px 0 24px rgba(0,0,0,.35);border-radius:0 14px 14px 0;font-family:"Special Elite","Courier New",monospace}
.fk-drawer.on{transform:none}
.fk-drawer.fk-resizing{transition:none}
.fk-in{flex:1;min-width:0;overflow-y:auto;padding:12px 20px 18px 14px}
.fk-head{display:flex;align-items:center;gap:8px;margin-bottom:10px}
.fk-head b{flex:1;font-weight:400;font-size:18px;letter-spacing:.1em}
.fk-grip{position:absolute;right:0;top:0;bottom:0;width:14px;cursor:ew-resize;touch-action:none;z-index:3;border-radius:0 14px 14px 0}
.fk-grip:after{content:"";position:absolute;right:4px;top:calc(50% - 24px);width:6px;height:48px;border-radius:3px;background:radial-gradient(circle,#f3e3c3 1.4px,transparent 1.9px) 0 0/6px 8px;opacity:.6}
.fk-grip:hover:after{opacity:1}
.fk-handle{position:absolute;right:-30px;top:50%;margin-top:-43px;width:30px;height:86px;border:none;border-radius:0 10px 10px 0;background:rgba(43,29,18,.8);color:#f3e3c3;font-size:22px;cursor:pointer;display:none}
.fk-drawer.on .fk-handle{display:block}
.fk-drawer .tb-grid{grid-template-columns:repeat(auto-fill,minmax(86px,1fr))}
.fk-drawer .tb-grid button{background:rgba(243,227,195,.88)}
.fk-drawer .tb-grid button.on{background:rgba(249,168,37,.95)}
.fk-cards{margin-top:12px;display:flex;flex-direction:column;gap:10px}
.fk-empty{opacity:.8;font-size:14px;margin:4px 0;line-height:1.4}
.fk-drawer .tb-win{position:static;width:auto;max-height:none;overflow:visible;background:rgba(253,246,216,.9);box-shadow:0 6px 16px rgba(0,0,0,.3)}
.fk-drawer .tb-win .tb-bar{cursor:default;position:static;background:rgba(90,58,34,.92)}
.fk-drawer .tb-win.tb-folded{width:auto}
.tb-fab.tb-hide{opacity:0;pointer-events:none}
.tb-fab.tb-busy:before{content:"";position:absolute;top:4px;right:4px;width:14px;height:14px;border-radius:50%;background:#7cff00;box-shadow:0 0 8px #7cff00;border:2px solid #2b1d12;z-index:2}
html.tb-nocursor .fk-drawer,html.tb-nocursor .fk-drawer *{cursor:auto!important}
@media print{.fk-drawer,.tb-fab,.tb-panel,.tb-win,.tb-dark,.tb-glass,.tb-hm,.tb-redlens,.tb-grid-ov,.tb-compass{display:none!important}}
`;
  var st = document.createElement("style"); st.id = "tb-style"; st.textContent = css; document.head.appendChild(st);

  /* ---------- helpers ---------- */
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function shift(text, n) {
    return text.toUpperCase().replace(/[A-Z]/g, function (c) { return AZ[(AZ.indexOf(c) + n + 2600) % 26]; });
  }
  // The topmost open modal dialog, if any: tools must live inside it to stay usable while a clue is open.
  function host() {
    var ds = document.querySelectorAll("dialog[open]"), top = null;
    for (var i = 0; i < ds.length; i++) { try { if (ds[i].matches(":modal")) top = ds[i]; } catch (e) {} }
    return top || document.body;
  }
  var floaters = [];
  function float(node) { floaters.push(node); host().appendChild(node); return node; }
  function unfloat(node) { floaters = floaters.filter(function (n) { return n !== node; }); if (node.parentNode) node.parentNode.removeChild(node); }
  function rehost() {
    var h = host();
    floaters.forEach(function (n) { if (n.parentNode !== h) h.appendChild(n); });
  }
  setInterval(rehost, 300);
  function drag(handle, box, onMove) {
    var id = null, ox = 0, oy = 0;
    handle.addEventListener("pointerdown", function (e) {
      if (e.target.closest("button,input,select,textarea")) return;
      id = e.pointerId; var r = box.getBoundingClientRect(); ox = e.clientX - r.left; oy = e.clientY - r.top;
      try { handle.setPointerCapture(id); } catch (x) {}
      e.preventDefault();
    });
    handle.addEventListener("pointermove", function (e) {
      if (e.pointerId !== id) return;
      var x = Math.max(0, Math.min(innerWidth - 60, e.clientX - ox)), y = Math.max(0, Math.min(innerHeight - 40, e.clientY - oy));
      box.style.left = x + "px"; box.style.top = y + "px"; box.style.right = "auto"; box.style.bottom = "auto";
      if (onMove) onMove();
    });
    function end(e) { if (e.pointerId === id) id = null; }
    handle.addEventListener("pointerup", end); handle.addEventListener("pointercancel", end);
  }

  /* ---------- icons ---------- */
  var IC = {
    ring: '<circle cx="16" cy="16" r="13" fill="#c9a227" stroke="#2b1d12" stroke-width="2"/><circle cx="16" cy="16" r="8" fill="#fdf6d8" stroke="#2b1d12" stroke-width="2"/><text x="16" y="20" text-anchor="middle" font-size="10" font-family="monospace" fill="#2b1d12">A</text>',
    codes: '<rect x="3" y="6" width="26" height="20" rx="3" fill="#fdf6d8" stroke="#2b1d12" stroke-width="2"/><text x="16" y="20" text-anchor="middle" font-size="10" font-family="monospace" fill="#c62828">1=A</text>',
    mirror: '<ellipse cx="16" cy="13" rx="9" ry="11" fill="#bfe3ff" stroke="#6d4c2f" stroke-width="3"/><path d="M12 8l4 3M11 13l7 4" stroke="#fff" stroke-width="2"/><path d="M16 24v6" stroke="#6d4c2f" stroke-width="3"/>',
    uv: '<rect x="6" y="14" width="20" height="9" rx="3" fill="#2b1d12"/><path d="M8 14l4-9h8l4 9z" fill="#8e44ff"/><path d="M4 28h24" stroke="#b2ff00" stroke-width="3" stroke-dasharray="3 3"/>',
    lens: '<circle cx="13" cy="13" r="9" fill="#e3f2fd" stroke="#6d4c2f" stroke-width="3"/><path d="M20 20l8 8" stroke="#6d4c2f" stroke-width="4" stroke-linecap="round"/>',
    red: '<rect x="4" y="7" width="24" height="16" rx="3" fill="#ff3b3b" stroke="#2b1d12" stroke-width="2"/><path d="M8 27h16" stroke="#2b1d12" stroke-width="3"/>',
    morse: '<circle cx="7" cy="16" r="3" fill="#2b1d12"/><rect x="12" y="14" width="9" height="4" rx="2" fill="#2b1d12"/><circle cx="26" cy="16" r="3" fill="#2b1d12"/>',
    pigpen: '<path d="M11 4v24M21 4v24M4 11h24M4 21h24" stroke="#2b1d12" stroke-width="2.5"/><circle cx="16" cy="16" r="2" fill="#c62828"/>',
    compass: '<circle cx="16" cy="16" r="13" fill="#fdf6d8" stroke="#2b1d12" stroke-width="2"/><path d="M16 5l4 11h-8z" fill="#c62828"/><path d="M16 27l-4-11h8z" fill="#2b1d12"/>',
    prints: '<g fill="none" stroke="#2b1d12" stroke-width="1.8"><path d="M9 26c-3-5-3-14 7-15s10 8 7 15"/><path d="M12 26c-2-4-2-10 4-11s7 6 5 11"/><path d="M15 26c-1-3 0-7 2-7s3 4 2 7"/></g>'
  };
  function icon(k) { return '<svg viewBox="0 0 32 32" aria-hidden="true">' + IC[k] + "</svg>"; }

  /* ---------- the tools ---------- */
  var TOOLS = [
    ["ring", "Decoder ring"], ["codes", "Code breaker"], ["mirror", "Mirror"], ["uv", "Blacklight"], ["lens", "Magnifier"],
    ["red", "Red lens"], ["morse", "Morse & tap"], ["pigpen", "Pigpen key"], ["compass", "Compass"], ["prints", "Fingerprints"]
  ].filter(function (t) { return !ONLY || ONLY.indexOf(t[0]) >= 0; });

  var fab = el("button", "tb-fab");
  fab.type = "button"; fab.setAttribute("aria-label", "Open the detective Field Kit");
  fab.innerHTML = '<svg viewBox="0 0 66 66" aria-hidden="true"><rect x="6" y="20" width="54" height="38" rx="6" fill="#8e1b1b"/><rect x="6" y="20" width="54" height="10" fill="#6d1414"/><path d="M24 20v-8h18v8" fill="none" stroke="#2b1d12" stroke-width="4"/><rect x="28" y="27" width="10" height="8" rx="2" fill="#f9a825"/><circle cx="22" cy="46" r="6" fill="#e3f2fd" stroke="#f3e3c3" stroke-width="2"/><path d="M26 50l5 5" stroke="#f3e3c3" stroke-width="3" stroke-linecap="round"/><circle cx="44" cy="46" r="6" fill="#c9a227" stroke="#f3e3c3" stroke-width="2"/></svg><span>FIELD KIT</span>';
  /* The Field Kit is a drawer that slides out from the left. The page moves over to make room. */
  var drawer = el("aside", "fk-drawer");
  drawer.setAttribute("aria-label", "Detective Field Kit"); drawer.setAttribute("aria-hidden", "true");
  drawer.innerHTML = '<button class="fk-handle" type="button" aria-label="Close Field Kit">&lsaquo;</button><div class="fk-grip" title="Drag to resize" aria-hidden="true"></div><div class="fk-in">' +
    '<div class="fk-head"><b>DETECTIVE FIELD KIT</b><button class="tb-x" type="button" aria-label="Close Field Kit">✕</button></div><div class="tb-grid">' +
    TOOLS.map(function (t) { return '<button type="button" data-tool="' + t[0] + '">' + icon(t[0]) + t[1] + "</button>"; }).join("") +
    '</div>' + (!ONLY || ONLY.indexOf("kit") >= 0 ? '<button class="tb-kitbtn" type="button" data-tool="kit">🖨 Print the paper Field Kit</button>' : "") +
    '<div class="fk-cards"><p class="fk-empty">Pick a tool above. The blacklight, magnifier, mirror, red lens and compass keep working after you close this drawer.</p></div></div>';
  var cards = drawer.querySelector(".fk-cards");
  var active = {}, isOpen = false;
  var OVERLAY = { uv: 1, lens: 1, red: 1, compass: 1 };
  function mark() {
    drawer.querySelectorAll("[data-tool]").forEach(function (b) { b.classList.toggle("on", !!active[b.dataset.tool]); });
    var n = Object.keys(active).length;
    fab.classList.toggle("tb-busy", n > 0);
    cards.querySelector(".fk-empty").hidden = n > 0;
  }
  function toggleDrawer(on) {
    var show = on == null ? !isOpen : on;
    isOpen = show;
    drawer.classList.toggle("on", show); drawer.setAttribute("aria-hidden", String(!show));
    document.body.classList.toggle("fk-open", show);
    fab.classList.toggle("tb-hide", show);
  }

  /* drag the drawer's right edge to resize it */
  var WKEY = "dfk:w", gid = null, grip = drawer.querySelector(".fk-grip");
  function setW(px) { px = Math.round(Math.max(280, Math.min(px, innerWidth * 0.9, 640))); document.documentElement.style.setProperty("--fk-w", px + "px"); return px; }
  try { var sw = +localStorage.getItem(WKEY); if (sw) setW(sw); } catch (e) {}
  grip.addEventListener("pointerdown", function (e) { e.preventDefault(); gid = e.pointerId; try { grip.setPointerCapture(gid); } catch (x) {} drawer.classList.add("fk-resizing"); document.body.classList.add("fk-resizing"); });
  grip.addEventListener("pointermove", function (e) { if (e.pointerId === gid) setW(e.clientX); });
  function gripUp(e) {
    if (e.pointerId !== gid) return; gid = null; drawer.classList.remove("fk-resizing"); document.body.classList.remove("fk-resizing");
    try { localStorage.setItem(WKEY, String(drawer.getBoundingClientRect().width)); } catch (x) {}
  }
  grip.addEventListener("pointerup", gripUp); grip.addEventListener("pointercancel", gripUp);
  grip.addEventListener("dblclick", function () { document.documentElement.style.removeProperty("--fk-w"); try { localStorage.removeItem(WKEY); } catch (x) {} });

  /* drag the Field Kit button anywhere; a tap opens the drawer */
  var POSKEY = "dfk:pos", fid = null, fsx = 0, fsy = 0, fox = 0, foy = 0, moved = false, justDragged = false;
  function setFab(x, y) {
    var w = fab.offsetWidth || 66, h = fab.offsetHeight || 66;
    x = Math.max(4, Math.min(innerWidth - w - 4, x)); y = Math.max(4, Math.min(innerHeight - h - 10, y));
    fab.style.left = x + "px"; fab.style.top = y + "px"; fab.style.right = "auto"; fab.style.bottom = "auto";
    fab.classList.add("tb-moved");
    return [x, y];
  }
  try { var sp = JSON.parse(localStorage.getItem(POSKEY)); if (sp && sp.length === 2) requestAnimationFrame(function () { setFab(sp[0] * innerWidth, sp[1] * innerHeight); }); } catch (e) {}
  fab.addEventListener("pointerdown", function (e) {
    fid = e.pointerId; moved = false; fsx = e.clientX; fsy = e.clientY;
    var r = fab.getBoundingClientRect(); fox = e.clientX - r.left; foy = e.clientY - r.top;
    try { fab.setPointerCapture(fid); } catch (x) {}
  });
  fab.addEventListener("pointermove", function (e) {
    if (e.pointerId !== fid) return;
    if (!moved && Math.abs(e.clientX - fsx) + Math.abs(e.clientY - fsy) < 8) return;
    moved = true; e.preventDefault();
    setFab(e.clientX - fox, e.clientY - foy);
  });
  function fabUp(e) {
    if (e.pointerId !== fid) return;
    fid = null;
    if (moved) {
      justDragged = true; setTimeout(function () { justDragged = false; }, 50);
      var r = fab.getBoundingClientRect();
      try { localStorage.setItem(POSKEY, JSON.stringify([r.left / innerWidth, r.top / innerHeight])); } catch (x) {}
    }
  }
  fab.addEventListener("pointerup", fabUp); fab.addEventListener("pointercancel", fabUp);
  fab.addEventListener("dblclick", function () {
    fab.classList.remove("tb-moved"); fab.style.left = fab.style.top = fab.style.right = fab.style.bottom = "";
    try { localStorage.removeItem(POSKEY); } catch (x) {}
  });
  addEventListener("resize", function () {
    var cw = parseFloat(document.documentElement.style.getPropertyValue("--fk-w")); if (cw) setW(cw);
    if (!fab.classList.contains("tb-moved")) return;
    var r = fab.getBoundingClientRect(); setFab(r.left, r.top);
  });
  fab.addEventListener("click", function () { if (justDragged) return; toggleDrawer(); });
  drawer.querySelector(".fk-head .tb-x").addEventListener("click", function () { toggleDrawer(false); });
  drawer.querySelector(".fk-handle").addEventListener("click", function () { toggleDrawer(false); });
  drawer.addEventListener("click", function (e) {
    var b = e.target.closest("[data-tool]"); if (!b) return;
    var k = b.dataset.tool;
    if (k === "kit") { fieldKit(); return; }
    if (active[k]) close(k); else open(k);
  });

  // Each tool opens as a card inside the drawer.
  function win(k, title, body) {
    var w = el("div", "tb-win");
    w.innerHTML = '<div class="tb-bar"><b>' + title + '</b><button class="tb-min" type="button" aria-label="Fold up ' + title + '" aria-expanded="true">–</button><button class="tb-x" type="button" aria-label="Turn off ' + title + '">✕</button></div><div class="tb-body"></div>';
    w.querySelector(".tb-body").appendChild(body);
    w.querySelector(".tb-x").addEventListener("click", function () { close(k); });
    var mn = w.querySelector(".tb-min");
    mn.addEventListener("click", function () {
      var folded = w.classList.toggle("tb-folded");
      mn.textContent = folded ? "+" : "–"; mn.setAttribute("aria-expanded", String(!folded));
    });
    cards.insertBefore(w, cards.firstChild.nextSibling);
    try { w.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (x) {}
    return w;
  }

  function open(k) {
    if (active[k]) return;
    var f = BUILD[k]; if (!f) return;
    toggleDrawer(true);
    active[k] = f() || {};
    mark();
    // On a phone the drawer covers the page, so slide it away for tools you use on the page itself.
    if (innerWidth < 700 && OVERLAY[k]) setTimeout(function () { toggleDrawer(false); }, 900);
  }
  function close(k) {
    var a = active[k]; if (!a) return;
    if (a.stop) a.stop();
    (a.nodes || []).forEach(unfloat);
    delete active[k]; mark();
  }

  var BUILD = {};

  /* Decoder ring */
  BUILD.ring = function () {
    var b = el("div");
    b.innerHTML = '<p>Spin the inner wheel with your finger or mouse. Each outer letter in the code becomes the inner letter beneath it.</p>' +
      '<svg class="tb-ring" viewBox="0 0 300 300" role="img" aria-label="Decoder ring"></svg>' +
      '<div class="tb-row"><button class="tb-btn" data-d="-1" aria-label="Turn left">◀</button><b class="tb-sh" style="flex:1;text-align:center"></b><button class="tb-btn" data-d="1" aria-label="Turn right">▶</button></div>' +
      '<input type="text" placeholder="Type the coded message" aria-label="Coded message"><div class="tb-out" aria-live="polite"></div>';
    var svg = b.querySelector("svg"), sh = b.querySelector(".tb-sh"), inp = b.querySelector("input"), out = b.querySelector(".tb-out");
    var outer = '<circle cx="150" cy="150" r="146" fill="#c9a227" stroke="#2b1d12" stroke-width="3"/><circle cx="150" cy="150" r="114" fill="#8a6b12"/>';
    var inner = '<g class="tb-inner"><circle cx="150" cy="150" r="110" fill="#fdf6d8" stroke="#2b1d12" stroke-width="3"/><circle cx="150" cy="150" r="34" fill="#c62828"/><text x="150" y="155" text-anchor="middle" fill="#fff" font-size="12">SPIN</text>';
    for (var i = 0; i < 26; i++) {
      var a = i * 360 / 26;
      outer += '<text transform="rotate(' + a + ' 150 150)" x="150" y="30" text-anchor="middle" fill="#2b1d12">' + AZ[i] + '</text>';
      outer += '<line transform="rotate(' + (a + 180 / 26) + ' 150 150)" x1="150" y1="8" x2="150" y2="36" stroke="#2b1d12" stroke-width="1"/>';
      inner += '<text transform="rotate(' + a + ' 150 150)" x="150" y="64" text-anchor="middle" fill="#8e1b1b">' + AZ[i] + '</text>';
      inner += '<line transform="rotate(' + (a + 180 / 26) + ' 150 150)" x1="150" y1="42" x2="150" y2="72" stroke="#d8c99f" stroke-width="1"/>';
    }
    svg.innerHTML = outer + inner + '</g><path d="M150 2l7 10h-14z" fill="#c62828"/>';
    var g = svg.querySelector(".tb-inner"), rot = 0, n = 0, id = null, start = 0, base = 0;
    function ang(e) { var r = svg.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; }
    function show() {
      g.setAttribute("transform", "rotate(" + rot + " 150 150)");
      n = ((Math.round(-rot / (360 / 26)) % 26) + 26) % 26;
      sh.textContent = "Shift " + n + "  ·  A → " + AZ[n];
      out.textContent = inp.value ? shift(inp.value, n) : "Your decoded message appears here";
    }
    function snap() { rot = -n * 360 / 26; show(); }
    svg.addEventListener("pointerdown", function (e) { id = e.pointerId; start = ang(e); base = rot; try { svg.setPointerCapture(id); } catch (x) {} e.preventDefault(); });
    svg.addEventListener("pointermove", function (e) { if (e.pointerId !== id) return; rot = base + ang(e) - start; show(); });
    function end(e) { if (e.pointerId === id) { id = null; snap(); } }
    svg.addEventListener("pointerup", end); svg.addEventListener("pointercancel", end);
    b.querySelectorAll("[data-d]").forEach(function (x) { x.addEventListener("click", function () { n = (n + (+x.dataset.d) + 26) % 26; snap(); }); });
    inp.addEventListener("input", show);
    show();
    return { nodes: [win("ring", "DECODER RING", b)] };
  };

  /* Code breaker */
  var KEYPAD = { 2: "ABC", 3: "DEF", 4: "GHI", 5: "JKL", 6: "MNO", 7: "PQRS", 8: "TUV", 9: "WXYZ" };
  var CODES = {
    num: ["Number code (A=1, B=2…)", function (t) {
      if (/\d/.test(t)) return t.split(/[^\d\/]+/).filter(Boolean).map(function (x) { return x === "/" ? " " : (AZ[+x - 1] || "?"); }).join("");
      return t.toUpperCase().replace(/[A-Z]/g, function (c) { return (AZ.indexOf(c) + 1) + " "; }).replace(/ \s+/g, " / ").trim();
    }],
    atbash: ["Backwards alphabet (A↔Z)", function (t) { return t.toUpperCase().replace(/[A-Z]/g, function (c) { return AZ[25 - AZ.indexOf(c)]; }); }],
    rev: ["Reversed text", function (t) { return t.split("").reverse().join(""); }],
    phone: ["Phone keypad (44 = H)", function (t) {
      if (/\d/.test(t)) return t.split(/\s+/).map(function (x) { if (x === "0" || x === "/") return " "; var k = KEYPAD[x[0]]; return k ? k[(x.length - 1) % k.length] : "?"; }).join("");
      return t.toUpperCase().split("").map(function (c) { if (c === " ") return "0"; for (var d in KEYPAD) { var i = KEYPAD[d].indexOf(c); if (i >= 0) return new Array(i + 2).join(d); } return ""; }).filter(Boolean).join(" ");
    }]
  };
  BUILD.codes = function () {
    var b = el("div");
    b.innerHTML = '<p>Pick a code, then type numbers or letters. It works both ways.</p><select aria-label="Code type">' +
      Object.keys(CODES).map(function (k) { return '<option value="' + k + '">' + CODES[k][0] + "</option>"; }).join("") +
      '</select><div style="height:8px"></div><textarea placeholder="Type the code here, like 12 25 12 5" aria-label="Code to translate"></textarea><div class="tb-out" aria-live="polite"></div>';
    var s = b.querySelector("select"), t = b.querySelector("textarea"), o = b.querySelector(".tb-out");
    function go() { o.textContent = t.value.trim() ? CODES[s.value][1](t.value.trim()) : "The translation appears here"; }
    s.addEventListener("change", go); t.addEventListener("input", go); go();
    return { nodes: [win("codes", "CODE BREAKER", b)] };
  };

  /* Mirror: a gold hand mirror you drag over the page. The glass shows a reversed copy of whatever is under it. */
  BUILD.mirror = function () {
    var W = 220, H = 170, OX = 14, OY = 14;
    var beads = "";
    for (var i = 0; i < 28; i++) { var t = i / 28 * Math.PI * 2; beads += '<circle cx="' + (124 + 117 * Math.cos(t)).toFixed(1) + '" cy="' + (99 + 92 * Math.sin(t)).toFixed(1) + '" r="2.1" fill="#fff4c4" opacity=".85"/>'; }
    var svg = '<svg viewBox="0 0 248 300" aria-hidden="true"><defs>' +
      '<linearGradient id="fkmg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".25" stop-color="#e2b23a"/><stop offset=".5" stop-color="#a87a10"/><stop offset=".72" stop-color="#ffe27a"/><stop offset="1" stop-color="#8a6205"/></linearGradient>' +
      '<linearGradient id="fkmh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a6205"/><stop offset=".35" stop-color="#ffe27a"/><stop offset=".6" stop-color="#d9a52e"/><stop offset="1" stop-color="#7a5603"/></linearGradient></defs>' +
      '<path d="M113 186 h22 l-3 86 q-8 9 -16 0 z" fill="url(#fkmh)" stroke="#6b4c02" stroke-width="1"/>' +
      '<rect x="105" y="196" width="38" height="9" rx="4" fill="url(#fkmg)" stroke="#6b4c02"/><rect x="110" y="250" width="28" height="7" rx="3.5" fill="url(#fkmg)" stroke="#6b4c02"/>' +
      '<circle cx="124" cy="284" r="10" fill="url(#fkmg)" stroke="#6b4c02"/><circle cx="121" cy="281" r="3" fill="#fff6d0" opacity=".8"/>' +
      '<ellipse cx="124" cy="99" rx="117" ry="92" fill="none" stroke="url(#fkmg)" stroke-width="15"/>' +
      '<ellipse cx="124" cy="99" rx="124.5" ry="99.5" fill="none" stroke="#6b4c02" stroke-width="1.2"/>' +
      '<ellipse cx="124" cy="99" rx="109.5" ry="84.5" fill="none" stroke="#6b4c02" stroke-width="1.4"/>' + beads +
      '<path d="M98 12 q26 -20 52 0 q-14 -6 -26 6 q-12 -12 -26 -6z" fill="url(#fkmg)" stroke="#6b4c02"/>' +
      '<circle cx="124" cy="8" r="5.5" fill="#b3202a" stroke="#ffe27a" stroke-width="1.5"/><circle cx="122.5" cy="6.5" r="1.6" fill="#fff" opacity=".8"/></svg>';
    var m = float(el("div", "tb-hm", '<div class="tb-hm-glass"><div class="tb-hm-ref"></div></div>' + svg));
    m.setAttribute("role", "img"); m.setAttribute("aria-label", "Hand mirror. Drag it over a clue to see it reversed.");
    var ref = m.querySelector(".tb-hm-ref"), src = null, copy = null, raf = 0;
    m.style.left = Math.max(10, innerWidth / 2 - 124) + "px"; m.style.top = Math.max(70, innerHeight / 2 - 150) + "px";
    function isBlock(n) { var d = getComputedStyle(n).display; return !/^inline/.test(d) || n.tagName === "IMG" || n.tagName === "CANVAS"; }
    function pick(x, y) {
      m.style.pointerEvents = "none";
      var n = document.elementFromPoint(x, y);
      m.style.pointerEvents = "";
      if (!n || n.closest(".tb-hm,.tb-glass,.tb-win,.tb-fab,.fk-drawer")) return null;
      var media = n.closest("img,svg,canvas,table");
      if (media) n = media;
      while (n && n !== document.body && !isBlock(n)) n = n.parentElement;
      if (!n || n === document.body || n === document.documentElement) return null;
      var r = n.getBoundingClientRect();
      if (r.width > 1400 || r.height > 900) return null;
      // Reflect the whole clue card, not just one line.
      for (var up = n.parentElement; up && up !== document.body && up !== document.documentElement; up = up.parentElement) {
        var ur = up.getBoundingClientRect();
        if (ur.width > 1000 || ur.height > 800 || getComputedStyle(up).position === "fixed") break;
        n = up;
      }
      return n;
    }
    function bgOf(n) {
      for (; n && n.nodeType === 1; n = n.parentElement) {
        var c = getComputedStyle(n).backgroundColor;
        if (c && c !== "transparent" && !/rgba\(.*,\s*0\)$/.test(c)) return c;
      }
      return "#fff";
    }
    function build(n) {
      var r = n.getBoundingClientRect(), cs = getComputedStyle(n), k;
      if (n.tagName === "CANVAS") {
        k = document.createElement("canvas"); k.width = n.width; k.height = n.height; k.getContext("2d").drawImage(n, 0, 0);
      } else {
        k = n.cloneNode(true);
        [k].concat(Array.prototype.slice.call(k.querySelectorAll("[id]"))).forEach(function (x) { if (x.removeAttribute) x.removeAttribute("id"); });
        // The copy loses page styles that sized its pictures, so pin each picture to its real size.
        var om = n.querySelectorAll("svg,img,canvas"), km = k.querySelectorAll("svg,img,canvas");
        for (var j = 0; j < om.length && j < km.length; j++) {
          var orr = om[j].getBoundingClientRect();
          km[j].style.width = orr.width + "px"; km[j].style.height = orr.height + "px";
          km[j].style.maxWidth = "none"; km[j].style.maxHeight = "none";
          if (om[j].tagName === "CANVAS") { try { km[j].getContext("2d").drawImage(om[j], 0, 0); } catch (x) {} }
        }
        ["fontFamily", "fontSize", "fontWeight", "fontStyle", "lineHeight", "color", "textAlign", "letterSpacing", "whiteSpace", "padding", "backgroundColor", "backgroundImage", "border", "borderRadius"].forEach(function (p) { k.style[p] = cs[p]; });
      }
      k.style.position = "absolute"; k.style.left = "0"; k.style.top = "0"; k.style.margin = "0";
      k.style.width = r.width + "px"; k.style.height = r.height + "px"; k.style.boxSizing = "border-box";
      k.style.transformOrigin = "0 0"; k.style.maxWidth = "none"; k.style.maxHeight = "none"; k.style.transition = "none";
      ref.innerHTML = ""; ref.appendChild(k); ref.style.background = bgOf(n);
      return k;
    }
    function draw() {
      raf = 0;
      var mr = m.getBoundingClientRect(), gx = mr.left + OX, gy = mr.top + OY;
      var n = pick(gx + W / 2, gy + H / 2);
      if (!n) { src = null; ref.innerHTML = ""; ref.style.background = "transparent"; return; }
      if (n !== src) { src = n; copy = build(n); }
      var r = n.getBoundingClientRect();
      // Flip around the middle of the glass, like a real mirror.
      copy.style.transform = "translate(" + (W - (r.left - gx)) + "px," + (r.top - gy) + "px) scale(-1,1)";
    }
    function req() { if (!raf) raf = requestAnimationFrame(draw); }
    function scroll() { src = null; req(); }
    drag(m, m, req);
    addEventListener("scroll", scroll, true); addEventListener("resize", scroll);
    req();
    var b = el("div");
    b.innerHTML = '<p>Drag the gold hand mirror over a clue. Whatever is under the glass shows up reversed, so backwards writing reads the right way.</p><p>Test it: type anything and see it in mirror writing.</p><input type="text" aria-label="Text to mirror"><div class="tb-out"><span style="display:inline-block;transform:scaleX(-1)"></span></div>';
    var inp = b.querySelector("input"), o = b.querySelector(".tb-out span");
    inp.addEventListener("input", function () { o.textContent = inp.value; });
    return {
      nodes: [m, win("mirror", "MIRROR", b)],
      stop: function () { removeEventListener("scroll", scroll, true); removeEventListener("resize", scroll); if (raf) cancelAnimationFrame(raf); }
    };
  };

  /* Blacklight */
  BUILD.uv = function () {
    var d = float(el("div", "tb-dark")), last = null;
    function mv(e) {
      d.style.setProperty("--x", e.clientX + "px"); d.style.setProperty("--y", e.clientY + "px");
      document.querySelectorAll("[data-fk-uv]").forEach(function (u) {
        var r = u.getBoundingClientRect();
        var dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right), dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
        u.classList.toggle("tb-glow", dx * dx + dy * dy < 120 * 120);
      });
    }
    addEventListener("pointermove", mv, true); addEventListener("pointerdown", mv, true);
    var b = el("div");
    b.innerHTML = '<p>The lights are off. Move your mouse, or drag a finger, slowly over the clues. Invisible ink glows under the light.</p>';
    return {
      nodes: [d, win("uv", "BLACKLIGHT", b)],
      stop: function () { removeEventListener("pointermove", mv, true); removeEventListener("pointerdown", mv, true); document.querySelectorAll(".tb-glow").forEach(function (u) { u.classList.remove("tb-glow"); }); }
    };
  };

  /* Magnifier */
  BUILD.lens = function () {
    // A real lens with a handle: the pointer (or finger) holds the end of the handle, and the glass shows an enlarged copy of what is under it.
    var S = 3, C = 95, REACH = 182;
    var svg = '<svg viewBox="0 0 300 300" aria-hidden="true"><defs>' +
      '<linearGradient id="fklg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".25" stop-color="#e2b23a"/><stop offset=".5" stop-color="#a87a10"/><stop offset=".72" stop-color="#ffe27a"/><stop offset="1" stop-color="#8a6205"/></linearGradient>' +
      '<linearGradient id="fklh" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#3a2412"/><stop offset=".45" stop-color="#8a5a32"/><stop offset=".6" stop-color="#6b4223"/><stop offset="1" stop-color="#2e1c0e"/></linearGradient></defs>' +
      '<g class="tb-lgf">' +
      '<path d="M200 186 L298 284 Q301 298 286 296 L188 198 Z" fill="url(#fklh)" stroke="#24150a" stroke-width="1"/>' +
      '<path d="M214 210 l8 -8 M238 234 l8 -8 M262 258 l8 -8" stroke="#c9a04a" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M178 192 L192 178 L206 192 L192 206 Z" fill="url(#fklg)" stroke="#6b4c02"/>' +
      '<circle cx="290" cy="290" r="6" fill="url(#fklg)" stroke="#6b4c02"/>' +
      '<circle cx="110" cy="110" r="101" fill="none" stroke="url(#fklg)" stroke-width="13"/>' +
      '<circle cx="110" cy="110" r="107.5" fill="none" stroke="#6b4c02" stroke-width="1.2"/>' +
      '<circle cx="110" cy="110" r="94.5" fill="none" stroke="#6b4c02" stroke-width="1.2"/></g></svg>';
    var g = float(el("div", "tb-glass", '<div class="tb-lg"><div class="tb-mag"></div></div>' + svg));
    var mag = g.querySelector(".tb-mag"), lg = g.querySelector(".tb-lg"), frame = g.querySelector(".tb-lgf"), src = null, copy = null, raf = 0, last = null;
    document.documentElement.classList.add("tb-nocursor");
    function place(px, py) {
      // Normally the glass sits up and to the left of the handle; near the top or left edge it swings around.
      var fx = px - REACH < 100 ? -1 : 1, fy = py - REACH < 100 ? -1 : 1;
      g.style.left = (fx > 0 ? px - 292 : px - 8) + "px"; g.style.top = (fy > 0 ? py - 292 : py - 8) + "px";
      frame.setAttribute("transform", "translate(" + (fx > 0 ? 0 : 300) + "," + (fy > 0 ? 0 : 300) + ") scale(" + fx + "," + fy + ")");
      lg.style.left = (fx > 0 ? 15 : 95) + "px"; lg.style.top = (fy > 0 ? 15 : 95) + "px";
      return [px - REACH * fx, py - REACH * fy];
    }
    place(innerWidth / 2 + REACH / 2, innerHeight / 2 + REACH / 2);
    function isBlock(n) { var d = getComputedStyle(n).display; return !/^inline/.test(d) || n.tagName === "IMG" || n.tagName === "CANVAS"; }
    function pick(x, y) {
      var n = document.elementFromPoint(x, y);
      if (!n || n.closest(".tb-glass,.tb-hm,.tb-win,.tb-fab,.fk-drawer")) return null;
      var media = n.closest("img,svg,canvas,table");
      if (media) n = media;
      while (n && n !== document.body && !isBlock(n)) n = n.parentElement;
      if (!n || n === document.body || n === document.documentElement) return null;
      var r = n.getBoundingClientRect();
      return r.width > 1400 || r.height > 900 ? null : n;
    }
    function bgOf(n) {
      for (; n && n.nodeType === 1; n = n.parentElement) {
        var c = getComputedStyle(n).backgroundColor;
        if (c && c !== "transparent" && !/rgba\(.*,\s*0\)$/.test(c)) return c;
      }
      return "#fff";
    }
    function build(n) {
      var r = n.getBoundingClientRect(), cs = getComputedStyle(n), k;
      if (n.tagName === "CANVAS") {
        k = document.createElement("canvas"); k.width = n.width; k.height = n.height; k.getContext("2d").drawImage(n, 0, 0);
      } else {
        k = n.cloneNode(true);
        [k].concat(Array.prototype.slice.call(k.querySelectorAll("[id]"))).forEach(function (x) { if (x.removeAttribute) x.removeAttribute("id"); });
        // The copy loses page styles that sized its pictures, so pin each picture to its real size.
        var om = n.querySelectorAll("svg,img,canvas"), km = k.querySelectorAll("svg,img,canvas");
        for (var j = 0; j < om.length && j < km.length; j++) {
          var orr = om[j].getBoundingClientRect();
          km[j].style.width = orr.width + "px"; km[j].style.height = orr.height + "px";
          km[j].style.maxWidth = "none"; km[j].style.maxHeight = "none";
          if (om[j].tagName === "CANVAS") { try { km[j].getContext("2d").drawImage(om[j], 0, 0); } catch (x) {} }
        }
        ["fontFamily", "fontSize", "fontWeight", "fontStyle", "lineHeight", "color", "textAlign", "letterSpacing", "whiteSpace", "padding", "backgroundColor", "backgroundImage", "border", "borderRadius"].forEach(function (p) { k.style[p] = cs[p]; });
      }
      k.style.position = "absolute"; k.style.left = "0"; k.style.top = "0"; k.style.margin = "0";
      k.style.width = r.width + "px"; k.style.height = r.height + "px"; k.style.boxSizing = "border-box";
      k.style.transformOrigin = "0 0"; k.style.maxWidth = "none"; k.style.maxHeight = "none";
      mag.innerHTML = ""; mag.appendChild(k); mag.style.background = bgOf(n);
      return k;
    }
    function draw() {
      raf = 0; if (!last) return;
      var c = place(last.clientX, last.clientY), x = c[0], y = c[1];
      var n = pick(x, y);
      if (!n) { src = null; mag.innerHTML = ""; mag.style.background = "transparent"; return; }
      if (n !== src) { src = n; copy = build(n); }
      var r = n.getBoundingClientRect();
      copy.style.transform = "translate(" + (C - (x - r.left) * S) + "px," + (C - (y - r.top) * S) + "px) scale(" + S + ")";
    }
    function mv(e) { last = e; if (!raf) raf = requestAnimationFrame(draw); }
    function scroll() { src = null; if (!raf) raf = requestAnimationFrame(draw); }
    addEventListener("pointermove", mv, true); addEventListener("pointerdown", mv, true); addEventListener("scroll", scroll, true);
    var b = el("div");
    b.innerHTML = '<p>You are holding the magnifying glass by its handle. Move it over any clue to see it up close, and tiny print becomes easy to read. On a phone or tablet, drag your finger and the glass rides along above it.</p>';
    return {
      nodes: [g, win("lens", "MAGNIFIER", b)],
      stop: function () {
        removeEventListener("pointermove", mv, true); removeEventListener("pointerdown", mv, true); removeEventListener("scroll", scroll, true);
        document.documentElement.classList.remove("tb-nocursor"); if (raf) cancelAnimationFrame(raf);
      }
    };
  };

  /* Red lens */
  BUILD.red = function () {
    var l = float(el("div", "tb-redlens", "<span>drag me</span>"));
    l.style.left = Math.max(10, innerWidth / 2 - 120) + "px"; l.style.top = Math.max(70, innerHeight / 2 - 75) + "px";
    drag(l, l);
    var b = el("div");
    b.innerHTML = '<p>Drag the red lens over a red-and-blue scribble. The red disappears and the hidden word shows through.</p>';
    return { nodes: [l, win("red", "RED DECODER LENS", b)] };
  };

  /* Morse & tap code */
  var MORSE = { A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....", I: "..", J: ".---", K: "-.-", L: ".-..", M: "--", N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-", V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..", 0: "-----", 1: ".----", 2: "..---", 3: "...--", 4: "....-", 5: ".....", 6: "-....", 7: "--...", 8: "---..", 9: "----." };
  var TAP = "ABCDEFGHIJLMNOPQRSTUVWXYZ";
  BUILD.morse = function () {
    var b = el("div"), rows = "", keys = AZ.split("");
    for (var i = 0; i < 26; i += 4) rows += "<tr>" + keys.slice(i, i + 4).map(function (k) { return "<td><b>" + k + "</b> " + MORSE[k].replace(/\./g, "•").replace(/-/g, "–") + "</td>"; }).join("") + "</tr>";
    var tap = "<tr><td></td>" + [1, 2, 3, 4, 5].map(function (n) { return "<td><b>" + n + "</b></td>"; }).join("") + "</tr>";
    for (var r = 0; r < 5; r++) tap += "<tr><td><b>" + (r + 1) + "</b></td>" + TAP.slice(r * 5, r * 5 + 5).split("").map(function (c) { return "<td>" + (c === "C" ? "C/K" : c) + "</td>"; }).join("") + "</tr>";
    b.innerHTML = '<div class="tb-row"><button class="tb-btn on" data-m="m">Morse code</button><button class="tb-btn" data-m="t">Tap code</button></div>' +
      '<div data-p="m"><table class="tb-tbl">' + rows + '</table><p style="margin-top:8px">Type dots and dashes (a space between letters, / between words) or plain words:</p></div>' +
      '<div data-p="t" hidden><table class="tb-tbl tb-tap">' + tap + '</table><p style="margin-top:8px">Taps come in pairs: row, then column. 2 3 = H. Type pairs of numbers:</p></div>' +
      '<input type="text" aria-label="Code to translate"><div class="tb-out" aria-live="polite"></div>';
    var mode = "m", inp = b.querySelector("input"), out = b.querySelector(".tb-out");
    var REV = {}; Object.keys(MORSE).forEach(function (k) { REV[MORSE[k]] = k; });
    function go() {
      var v = inp.value.trim();
      if (!v) { out.textContent = "The translation appears here"; return; }
      if (mode === "m") {
        var s = v.replace(/[•·]/g, ".").replace(/[–—_]/g, "-");
        out.textContent = /^[.\-\s\/|]+$/.test(s) ? s.split(/\s*[\/|]\s*/).map(function (w) { return w.split(/\s+/).map(function (c) { return REV[c] || "?"; }).join(""); }).join(" ")
          : v.toUpperCase().split(" ").map(function (w) { return w.split("").map(function (c) { return MORSE[c] || ""; }).filter(Boolean).join(" "); }).join(" / ");
      } else {
        var d = v.replace(/\D/g, "");
        out.textContent = d.length > 1 ? (d.match(/\d\d/g) || []).map(function (p) { return TAP[(+p[0] - 1) * 5 + (+p[1] - 1)] || "?"; }).join("") : "Type pairs like 23 15 31 31 34";
      }
    }
    b.querySelectorAll("[data-m]").forEach(function (x) {
      x.addEventListener("click", function () {
        mode = x.dataset.m;
        b.querySelectorAll("[data-m]").forEach(function (y) { y.classList.toggle("on", y === x); });
        b.querySelectorAll("[data-p]").forEach(function (p) { p.hidden = p.dataset.p !== mode; });
        go();
      });
    });
    inp.addEventListener("input", go); go();
    return { nodes: [win("morse", "MORSE & TAP CODE", b)] };
  };

  /* Pigpen */
  function pigGlyph(c) {
    var i = AZ.indexOf(c); if (i < 0) return "";
    var p = "", dot = false;
    if (i < 18) {
      dot = i >= 9; var k = i % 9, r = Math.floor(k / 3), col = k % 3;
      if (r > 0) p += "M2 2H18"; if (r < 2) p += "M2 18H18"; if (col > 0) p += "M2 2V18"; if (col < 2) p += "M18 2V18";
    } else {
      dot = i >= 22; var q = (i - 18) % 4;
      p = ["M2 2L10 16L18 2", "M2 2L16 10L2 18", "M18 2L4 10L18 18", "M2 18L10 4L18 18"][q];
    }
    var dp = i < 18 ? "10,10" : ["10,7", "7,10", "13,10", "10,13"][(i - 18) % 4];
    return '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="' + p + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' + (dot ? '<circle cx="' + dp.split(",")[0] + '" cy="' + dp.split(",")[1] + '" r="1.8" fill="currentColor"/>' : "") + "</svg>";
  }
  function pigpen(text) {
    return '<span class="tb-pp" role="img" aria-label="Pigpen code">' + text.toUpperCase().split("").map(function (c) { return c === " " ? '<span class="sp"></span>' : pigGlyph(c); }).join("") + "</span>";
  }
  function pigKey() {
    var h = '<div style="display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:6px 4px;text-align:center;font:13px \'Special Elite\',monospace">';
    for (var i = 0; i < 26; i++) h += '<div>' + pigGlyph(AZ[i]).replace("<svg ", '<svg style="width:26px;height:26px;color:#2b1d12" ') + "<br>" + AZ[i] + "</div>";
    return h + "</div>";
  }
  BUILD.pigpen = function () {
    var b = el("div");
    b.innerHTML = "<p>Each letter is the shape of its box in the grid. Letters with a dot come from the dotted grids.</p>" + pigKey() +
      '<p style="margin-top:10px">Type words to see them in pigpen:</p><input type="text" aria-label="Words to write in pigpen"><div class="tb-out" style="color:#2b1d12"></div>';
    var i = b.querySelector("input"), o = b.querySelector(".tb-out");
    i.addEventListener("input", function () { o.innerHTML = pigpen(i.value.replace(/[^A-Za-z ]/g, "")); });
    return { nodes: [win("pigpen", "PIGPEN KEY", b)] };
  };

  /* Compass & grid */
  BUILD.compass = function () {
    var c = float(el("div", "tb-compass"));
    c.innerHTML = '<svg viewBox="0 0 200 200" width="190" height="190"><circle cx="100" cy="100" r="96" fill="#c9a227" stroke="#2b1d12" stroke-width="3"/><circle cx="100" cy="100" r="80" fill="#fdf6d8"/>' +
      '<g class="tb-rose"><path d="M100 24l12 76h-24z" fill="#c62828"/><path d="M100 176l-12-76h24z" fill="#2b1d12"/><path d="M24 100l76-9v18z" fill="#8a6b12"/><path d="M176 100l-76 9v-18z" fill="#8a6b12"/>' +
      '<g font-family="Special Elite,monospace" font-size="18" font-weight="700" text-anchor="middle"><text x="100" y="20" fill="#c62828">N</text><text x="100" y="196" fill="#2b1d12">S</text><text x="12" y="106">W</text><text x="188" y="106">E</text></g></g><circle cx="100" cy="100" r="6" fill="#2b1d12"/></svg>';
    c.style.left = Math.max(10, innerWidth - 240) + "px"; c.style.top = "90px";
    drag(c, c);
    var grid = null, b = el("div"), rose = c.querySelector(".tb-rose"), deg = 0;
    b.innerHTML = '<p>Drag the compass onto a map. Turn it so N points to north on the map.</p><div class="tb-row"><button class="tb-btn" data-r="-15">↺ Turn</button><button class="tb-btn" data-r="15">Turn ↻</button><button class="tb-btn" data-g>Pace grid</button></div><p>The pace grid draws squares over the page. Count one square for each pace in a clue like “ten paces north.”</p>';
    b.querySelectorAll("[data-r]").forEach(function (x) { x.addEventListener("click", function () { deg += +x.dataset.r; rose.setAttribute("transform", "rotate(" + deg + " 100 100)"); }); });
    b.querySelector("[data-g]").addEventListener("click", function () {
      if (grid) { unfloat(grid); grid = null; this.classList.remove("on"); }
      else { grid = float(el("div", "tb-grid-ov")); this.classList.add("on"); }
    });
    return { nodes: [c, win("compass", "COMPASS", b)], stop: function () { if (grid) unfloat(grid); } };
  };

  /* Fingerprints */
  function rnd(seed) { var s = seed * 9301 + 49297; return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
  function printSVG(spec, big) {
    var parts = String(spec).split(":"), type = parts[0], seed = +parts[1] || 1, partial = parts[2] === "partial";
    var R = rnd(seed + type.length * 31), p = "", i, j = R() * 6 - 3;
    var cx = 50 + j, cy = 62 + R() * 8;
    if (type === "arch" || type === "tented") {
      for (i = 0; i < 13; i++) {
        var y = 108 - i * 7, h = (type === "tented" ? 14 + i * 2.6 : 8 + i * 1.8) + R() * 3;
        p += type === "tented" ? "M8 " + y + "L" + (cx + R() * 2) + " " + (y - h) + "L92 " + y : "M8 " + y + "Q" + cx + " " + (y - h * 2) + " 92 " + y;
      }
    } else if (type === "whorl") {
      for (i = 1; i < 11; i++) { var rx = i * 4.2 + R() * 1.5, ry = i * 5 + R() * 1.5; p += "M" + (cx - rx) + " " + cy + "a" + rx + " " + ry + " 0 1 1 " + rx * 2 + " 0a" + rx + " " + ry + " 0 1 1 " + (-rx * 2 + 3) + " 0"; }
      for (i = 0; i < 4; i++) p += "M6 " + (112 - i * 6) + "Q50 " + (96 - i * 6) + " 94 " + (112 - i * 6);
    } else if (type === "double") {
      for (i = 1; i < 9; i++) { var r1 = i * 4.4 + R(); p += "M" + (cx - 6) + " " + (cy - r1) + "a" + r1 + " " + r1 + " 0 1 0 0 " + r1 * 2 + "M" + (cx + 6) + " " + (cy + r1) + "a" + r1 + " " + r1 + " 0 1 0 0 " + (-r1 * 2); }
      for (i = 0; i < 4; i++) p += "M6 " + (112 - i * 6) + "Q50 " + (98 - i * 6) + " 94 " + (112 - i * 6);
    } else { // loop
      var dir = seed % 2 ? 1 : -1;
      for (i = 1; i < 11; i++) {
        var w = i * 4 + R() * 1.5, x0 = cx + dir * 4, top = cy - i * 4.6 - R();
        p += "M" + (x0 - dir * w) + " 112L" + (x0 - dir * w) + " " + cy + "Q" + (x0 - dir * w) + " " + top + " " + x0 + " " + top + "Q" + (x0 + dir * w) + " " + top + " " + (x0 + dir * w * 1.3) + " " + (cy + 6) + "L" + (x0 + dir * (w * 1.3 + 20)) + " 112";
      }
      for (i = 0; i < 3; i++) p += "M6 " + (20 + i * 7) + "Q50 " + (8 + i * 7) + " 94 " + (20 + i * 7);
    }
    var id = "tbc" + Math.random().toString(36).slice(2, 8);
    var clip = partial ? '<clipPath id="' + id + '"><path d="M20 30Q60 10 84 40Q96 80 60 96Q24 90 18 60z"/></clipPath>' : '<clipPath id="' + id + '"><ellipse cx="50" cy="60" rx="44" ry="54"/></clipPath>';
    return '<svg viewBox="0 0 100 120"' + (big ? "" : ' class="tb-print"') + ' data-spec="' + esc(spec) + '" role="img" aria-label="Fingerprint"><defs>' + clip + '</defs><g clip-path="url(#' + id + ')"><path d="' + p + '" fill="none" stroke="#2b2b2b" stroke-width="2.2" stroke-linecap="round"' + (partial ? ' stroke-dasharray="7 2 3 2" opacity=".85"' : "") + "/></g></svg>";
  }
  BUILD.prints = function () {
    var b = el("div"), picks = [];
    b.innerHTML = '<p>The five print patterns:</p><div class="tb-types">' + ["arch", "tented", "loop", "whorl", "double"].map(function (t) {
      return "<div>" + printSVG(t + ":1", true) + (t === "tented" ? "tented arch" : t === "double" ? "double loop" : t) + "</div>";
    }).join("") + '</div><p style="margin-top:10px">Tap any two prints on the clues to compare them side by side.</p><div class="tb-cmp"><div class="a">First print</div><div class="b">Second print</div></div>';
    var A = b.querySelector(".a"), B = b.querySelector(".b");
    function pick(e) {
      var s = e.target.closest && e.target.closest(".tb-print"); if (!s || b.contains(s)) return;
      e.preventDefault(); e.stopPropagation();
      picks.push(s); if (picks.length > 2) picks.shift().classList.remove("pick");
      s.classList.add("pick");
      A.innerHTML = picks[0] ? printSVG(picks[0].dataset.spec, true) + "First print" : "First print";
      B.innerHTML = picks[1] ? printSVG(picks[1].dataset.spec, true) + "Second print" : "Second print";
    }
    document.addEventListener("click", pick, true);
    return { nodes: [win("prints", "FINGERPRINT KIT", b)], stop: function () { document.removeEventListener("click", pick, true); picks.forEach(function (s) { s.classList.remove("pick"); }); } };
  };

  /* ---------- clue markup ---------- */
  function redWord(word, seed) {
    var c = document.createElement("canvas"), w = 320, h = 110, dpr = Math.min(devicePixelRatio || 1, 2);
    c.width = w * dpr; c.height = h * dpr; c.style.width = "100%"; c.style.maxWidth = w + "px"; c.style.display = "block";
    c.setAttribute("role", "img"); c.setAttribute("aria-label", "A red and blue scribble");
    var x = c.getContext("2d"), R = rnd(seed || 7);
    x.scale(dpr, dpr); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h);
    x.font = "bold 56px Georgia, serif"; x.textAlign = "center"; x.textBaseline = "middle";
    x.fillStyle = "rgb(70,120,235)"; x.fillText(word, w / 2, h / 2 + 4);
    for (var i = 0; i < 900; i++) {
      x.strokeStyle = "rgba(255," + (30 + R() * 60 | 0) + "," + (30 + R() * 60 | 0) + "," + (0.55 + R() * 0.45) + ")";
      x.lineWidth = 1 + R() * 3; x.beginPath();
      var px = R() * w, py = R() * h; x.moveTo(px, py); x.quadraticCurveTo(px + R() * 30 - 15, py + R() * 30 - 15, px + R() * 40 - 20, py + R() * 40 - 20); x.stroke();
    }
    for (i = 0; i < 40; i++) { x.fillStyle = "rgba(255,40,40,.9)"; x.font = (14 + R() * 30 | 0) + "px Georgia"; x.fillText(AZ[R() * 26 | 0], R() * w, R() * h); }
    return c;
  }
  async function sha(s) {
    var b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
    return Array.from(new Uint8Array(b)).map(function (v) { return v.toString(16).padStart(2, "0"); }).join("");
  }
  function lock(node) {
    var n = Math.max(1, Math.min(8, +node.dataset.fkDigits || 4)), vals = [];
    var L = el("div", "tb-lock"), wheels = el("div", "tb-wheels");
    for (var i = 0; i < n; i++) {
      vals.push(0);
      var wv = el("div", "tb-wheel", '<button type="button" aria-label="Digit ' + (i + 1) + ' up">▲</button><b>0</b><button type="button" aria-label="Digit ' + (i + 1) + ' down">▼</button>');
      (function (k, wv) {
        var bs = wv.querySelectorAll("button"), d = wv.querySelector("b");
        bs[0].onclick = function () { vals[k] = (vals[k] + 1) % 10; d.textContent = vals[k]; };
        bs[1].onclick = function () { vals[k] = (vals[k] + 9) % 10; d.textContent = vals[k]; };
      })(i, wv);
      wheels.appendChild(wv);
    }
    var go = el("button", "tb-btn", "Try the lock"), msg = el("div", "tb-lockmsg");
    go.type = "button";
    go.onclick = async function () {
      var ok = (await sha(vals.join(""))) === String(node.dataset.fkLock).toLowerCase();
      msg.textContent = ok ? "Click! It's open." : "Still locked.";
      L.classList.toggle("open", ok);
      if (ok) {
        var t = node.dataset.fkReveal && document.querySelector(node.dataset.fkReveal);
        if (t) { t.hidden = false; t.style.display = ""; }
        node.dispatchEvent(new CustomEvent("lock-open", { bubbles: true }));
      }
    };
    L.appendChild(wheels); L.appendChild(go); L.appendChild(msg);
    node.innerHTML = ""; node.appendChild(L);
  }
  function render(root) {
    root = root || document;
    root.querySelectorAll("[data-fk-pigpen]:not([data-tb])").forEach(function (n) { n.dataset.tb = 1; n.innerHTML = pigpen(n.dataset.fkPigpen); });
    root.querySelectorAll("[data-fk-print]:not([data-tb])").forEach(function (n) { n.dataset.tb = 1; n.innerHTML = printSVG(n.dataset.fkPrint); });
    root.querySelectorAll("[data-fk-redword]:not([data-tb])").forEach(function (n) { n.dataset.tb = 1; n.innerHTML = ""; n.style.display = "block"; n.appendChild(redWord(n.dataset.fkRedword.toUpperCase(), n.dataset.fkRedword.length * 13)); });
    root.querySelectorAll("[data-fk-lock]:not([data-tb])").forEach(function (n) { n.dataset.tb = 1; lock(n); });
  }
  var mo = new MutationObserver(function () { rehost(); render(); });

  /* ---------- Field Kit (printable) ---------- */
  function fieldKit() {
    var ring = function (r, ri, inner) {
      var s = '<svg viewBox="0 0 400 400" style="width:' + (inner ? "4.4in" : "6in") + ';height:auto"><circle cx="200" cy="200" r="' + r + '" fill="none" stroke="#000" stroke-width="2" stroke-dasharray="6 4"/>';
      for (var i = 0; i < 26; i++) {
        var a = i * 360 / 26;
        s += '<text transform="rotate(' + a + ' 200 200)" x="200" y="' + (200 - ri) + '" text-anchor="middle" font-family="Georgia" font-weight="700" font-size="' + (inner ? 22 : 24) + '">' + AZ[i] + "</text>";
        s += '<line transform="rotate(' + (a + 180 / 26) + ' 200 200)" x1="200" y1="' + (200 - r) + '" x2="200" y2="' + (200 - ri + 12) + '" stroke="#000"/>';
      }
      return s + '<circle cx="200" cy="200" r="4" fill="none" stroke="#000"/><text x="200" y="' + (inner ? 250 : 270) + '" text-anchor="middle" font-family="Courier New" font-size="14">' + (inner ? "INNER WHEEL" : "OUTER WHEEL") + "</text></svg>";
    };
    var morse = AZ.split("").map(function (k) { return "<td><b>" + k + "</b> " + MORSE[k].replace(/\./g, "•").replace(/-/g, "–") + "</td>"; });
    var mt = ""; for (var i = 0; i < 26; i += 6) mt += "<tr>" + morse.slice(i, i + 6).join("") + "</tr>";
    var tap = ""; for (var r = 0; r < 5; r++) tap += "<tr><th>" + (r + 1) + "</th>" + TAP.slice(r * 5, r * 5 + 5).split("").map(function (c) { return "<td>" + (c === "C" ? "C/K" : c) + "</td>"; }).join("") + "</tr>";
    var nums = AZ.split("").map(function (c, i) { return "<td><b>" + c + "</b><br>" + (i + 1) + "<br>" + AZ[25 - i] + "</td>"; }).join("");
    var html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Paper Field Kit</title><style>' +
      'body{font-family:Georgia,serif;color:#000;margin:0.4in}h1{font-family:"Courier New",monospace;letter-spacing:.15em;margin:0 0 4px}h2{font-family:"Courier New",monospace;margin:18px 0 6px;font-size:18px}' +
      'p{margin:4px 0}.pg{page-break-after:always}.rings{display:flex;flex-wrap:wrap;gap:.3in;align-items:center;justify-content:center;margin-top:10px}' +
      'table{border-collapse:collapse;width:100%;font-family:"Courier New",monospace;font-size:13px}td,th{border:1px solid #000;padding:4px;text-align:center}' +
      '.pp{display:grid;grid-template-columns:repeat(9,1fr);gap:8px;text-align:center;font-family:"Courier New";font-size:13px}.pp svg{width:34px;height:34px}' +
      '.cut{border:2px dashed #000;padding:12px;margin-top:10px}.np{margin:10px 0}@media print{.np{display:none}}</style></head><body>' +
      '<div class="np"><button onclick="print()" style="font-size:18px;padding:10px 18px">Print the paper Field Kit</button></div>' +
      '<div class="pg"><h1>PAPER FIELD KIT</h1><p><b>Decoder ring.</b> Print at 100% scale on card stock if you can. Cut out both wheels along the dashed circles. Put the small wheel on top of the big one and push a brad (paper fastener) through both centers. Turn the inner wheel to line up letters: each outer letter in a code becomes the inner letter under it.</p>' +
      '<div class="rings">' + ring(196, 176, false) + ring(146, 128, true) + "</div></div>" +
      '<div class="pg"><h1>CODE CARDS</h1><div class="cut"><h2>Number code and backwards alphabet</h2><p>Top row: letter. Middle: its number (A=1). Bottom: its backwards-alphabet partner (A↔Z).</p><table><tr>' + nums + "</tr></table></div>" +
      '<div class="cut"><h2>Morse code</h2><table>' + mt + '</table></div><div class="cut"><h2>Tap code</h2><p>Taps come in pairs: row, then column. 2 then 3 = H.</p><table style="width:60%"><tr><th></th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th></tr>' + tap + "</table></div>" +
      '<div class="cut"><h2>Pigpen key</h2>' + pigKey().replace(/color:#2b1d12/g, "color:#000") + '</div><div class="cut"><h2>Red decoder lens</h2><p>Tape a piece of red cellophane or a red plastic folder over the cut-out window below. Hold it over red-and-blue scribbles to see the hidden word.</p><div style="width:3.2in;height:2in;border:3px solid #000;border-radius:10px;margin:8px auto;position:relative"><div style="position:absolute;inset:.35in;border:2px dashed #000"></div></div></div></div>' +
      "</body></html>";
    var wdw = window.open("", "_blank");
    if (!wdw) { alert("Please allow pop-ups to print the paper Field Kit."); return; }
    wdw.document.open(); wdw.document.write(html); wdw.document.close();
    setTimeout(function () { try { wdw.focus(); wdw.print(); } catch (e) {} }, 400);
  }

  /* ---------- mount ---------- */
  function mount() {
    float(fab);
    float(drawer);
    render();
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["open"] });
  }
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && isOpen && !document.querySelector("dialog[open]")) toggleDrawer(false); });

  window.DetectiveFieldKit = window.DetectiveToolbox = {
    open: function (k) { if (k === "kit") fieldKit(); else open(k); },
    close: function (k) { if (k) close(k); else { Object.keys(active).forEach(close); toggleDrawer(false); } },
    toggle: function (on) { toggleDrawer(on); },
    render: render,
    pigpen: pigpen,
    shift: shift,
    sha256: sha
  };
})();
