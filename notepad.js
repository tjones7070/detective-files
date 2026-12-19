/*!
 * Detective's Notepad: shared notes drawer for Detective Files games.
 *
 * Add to any game page (just before </body>):
 *   <script src="notepad.js" data-game="my-game-id"></script>
 *
 * - A notepad button sits in the bottom-right corner. Tap it to slide the notebook out from the right.
 * - Kids can type notes or draw with a finger, stylus or mouse. Notes save on the device, per game.
 * - Any element with data-notepad opens it too. data-notepad="Exhibit A" (or
 *   data-notepad-from="#someTitle") adds a "Pin to notes" button for that clue.
 * - JS API: DetectiveNotepad.open(ref), .close(), .toggle(), .clear()  (clear wipes this game's notes)
 * - While open, <body> has class "np-open" and CSS var --np-w (drawer width) so a page can make room.
 */
(function () {
  "use strict";
  if (window.DetectiveNotepad) return;
  var me = document.currentScript;
  var GAME = (me && me.getAttribute("data-game")) || location.pathname.replace(/\W+/g, "-");
  var KEY = "dnp:" + GAME;
  var MAX_PAGES = 30;

  /* ---------- fonts ---------- */
  if (!document.getElementById("np-fonts")) {
    var lk = document.createElement("link");
    lk.id = "np-fonts"; lk.rel = "stylesheet";
    lk.href = "https://fonts.googleapis.com/css2?family=Patrick+Hand&family=Special+Elite&display=swap";
    document.head.appendChild(lk);
  }

  /* ---------- styles ---------- */
  var css = `
:root{--np-w:min(440px,94vw)}
@media (min-width:700px){:root{--np-w:min(440px,42vw)}body.np-open{padding-right:var(--np-w)}}
body{transition:padding-right .32s cubic-bezier(.2,.8,.25,1)}
.np-fab{position:fixed;right:18px;bottom:18px;z-index:74;width:66px;height:74px;border:none;background:none;padding:0;cursor:pointer;
 filter:drop-shadow(0 4px 6px rgba(0,0,0,.35));transition:transform .15s;-webkit-tap-highlight-color:transparent}
.np-fab:hover{transform:rotate(-6deg) scale(1.06)}
.np-fab:active{transform:scale(.94)}
.np-fab .np-fab-lbl{position:absolute;left:50%;bottom:-6px;transform:translateX(-50%);background:#2b1d12;color:#f3e3c3;font:11px "Special Elite","Courier New",monospace;
 padding:2px 7px;border-radius:4px;letter-spacing:.06em;white-space:nowrap}
.np-fab.np-hide{opacity:0;pointer-events:none}
.np-drawer{position:fixed;top:0;right:0;bottom:0;width:var(--np-w);z-index:76;display:flex;flex-direction:column;
 transform:translateX(105%);transition:transform .32s cubic-bezier(.2,.8,.25,1);background:#5a3a22;
 background-image:linear-gradient(90deg,rgba(0,0,0,.25),transparent 14px),repeating-linear-gradient(45deg,rgba(255,255,255,.025) 0 2px,transparent 2px 5px);
 box-shadow:-8px 0 24px rgba(0,0,0,.4);border-radius:14px 0 0 14px;font-family:"Patrick Hand","Comic Sans MS","Segoe Print",cursive;color:#2b2b2b}
.np-drawer.on{transform:translateX(0)}
.np-handle{position:absolute;left:-30px;top:50%;transform:translateY(-50%);width:30px;height:86px;border:none;border-radius:10px 0 0 10px;background:#5a3a22;
 color:#f3e3c3;font-size:20px;cursor:pointer;box-shadow:-4px 0 8px rgba(0,0,0,.25);display:none}
.np-drawer.on .np-handle{display:block}
.np-drawer{container-type:inline-size}
.np-grip{position:absolute;left:0;top:0;bottom:0;width:16px;cursor:ew-resize;touch-action:none;z-index:4;border-radius:14px 0 0 14px}
.np-grip:after{content:"";position:absolute;left:5px;top:calc(50% - 96px);width:6px;height:48px;border-radius:3px;background:radial-gradient(circle,#f3e3c3 1.4px,transparent 1.9px) 0 0/6px 8px;opacity:.65}
.np-grip:hover:after,.np-drawer.resizing .np-grip:after{opacity:1}
.np-drawer.resizing{transition:none}
body.np-resizing{transition:none!important;user-select:none;-webkit-user-select:none}
@container (max-width:350px){.np-stamp{display:none}.np-seg button{padding:4px 9px}.np-foot [data-p=prev],.np-foot [data-p=next],.np-wd{display:none}}
.np-head{padding:12px 14px 4px 18px;display:flex;align-items:center;gap:10px;color:#f3e3c3}
.np-title{flex:1;font-family:"Special Elite","Courier New",monospace;line-height:1.1}
.np-title b{display:block;font-size:20px;letter-spacing:.08em}
.np-title small{font-size:11px;opacity:.75;letter-spacing:.14em}
.np-stamp{font-family:"Special Elite","Courier New",monospace;border:2px solid #e57373;color:#e57373;padding:1px 6px;border-radius:4px;transform:rotate(-8deg);font-size:12px;letter-spacing:.08em}
.np-x{background:#c62828;color:#fff;border:none;border-radius:50%;width:34px;height:34px;font-size:17px;cursor:pointer;flex:none}
.np-pin{margin:4px 14px 0 18px;background:rgba(255,255,255,.12);border:1px dashed rgba(243,227,195,.6);border-radius:8px;color:#f3e3c3;
 display:none;align-items:center;gap:8px;padding:6px 10px;font-size:15px}
.np-pin.on{display:flex}
.np-pin span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.np-pin button{background:#f9a825;color:#2b1d12;border:none;border-radius:6px;padding:4px 10px;font:inherit;font-size:14px;cursor:pointer;white-space:nowrap}
.np-tools{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px 14px 8px 18px}
.np-seg{display:flex;background:rgba(0,0,0,.25);border-radius:20px;padding:3px}
.np-seg button{border:none;background:none;color:#f3e3c3;font:inherit;font-size:16px;padding:4px 12px;border-radius:16px;cursor:pointer}
.np-seg button.on{background:#f3e3c3;color:#2b1d12}
.np-draw-tools{display:none;gap:6px;align-items:center;flex-wrap:wrap}
.np-drawer.draw .np-draw-tools{display:flex}
.np-dot{width:26px;height:26px;border-radius:50%;border:3px solid #f3e3c3;cursor:pointer;padding:0}
.np-dot.on{outline:3px solid #f9a825;outline-offset:1px}
.np-tb{background:rgba(255,255,255,.14);color:#f3e3c3;border:none;border-radius:8px;min-width:34px;height:32px;font-size:16px;cursor:pointer;padding:0 8px}
.np-tb.on{background:#f9a825;color:#2b1d12}
.np-tb:disabled{opacity:.35;cursor:default}
.np-book{flex:1;position:relative;margin:4px 12px 0 16px;min-height:0}
.np-spiral{position:absolute;left:6px;right:6px;top:-2px;height:22px;z-index:3;pointer-events:none;
 background:radial-gradient(circle at 50% 70%,#1d1d1d 0 4px,transparent 4.5px) 0 0/22px 22px repeat-x}
.np-spiral:before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 7px,#9e9e9e 7px 9px,#e0e0e0 9px 11px,#757575 11px 13px,transparent 13px 22px);
 -webkit-mask:linear-gradient(#000 0 13px,transparent 13px);mask:linear-gradient(#000 0 13px,transparent 13px);border-radius:4px}
.np-page{position:absolute;inset:10px 0 0 0;background:#fdf6d8;border-radius:4px 4px 0 0;overflow:hidden;
 box-shadow:0 0 0 1px rgba(0,0,0,.15),3px 0 0 #efe5c0,6px 0 0 #e2d6ab;
 background-image:radial-gradient(circle at 82% 78%,transparent 34px,rgba(139,90,43,.13) 35px,rgba(139,90,43,.06) 39px,transparent 41px),
 linear-gradient(90deg,transparent 46px,rgba(229,57,53,.55) 46px,rgba(229,57,53,.55) 48px,transparent 48px),
 repeating-linear-gradient(180deg,transparent 0 31px,#b3cde0 31px 32px);background-position:0 0,0 0,0 58px}
.np-text{position:absolute;inset:58px 10px 0 54px;border:none;background:transparent;resize:none;outline:none;
 font:22px/32px "Patrick Hand","Comic Sans MS","Segoe Print",cursive;color:#1a237e;padding:0;margin:0;overflow-y:auto;z-index:1}
.np-text::placeholder{color:#9aa7b8}
.np-drawer .np-name{position:absolute;width:auto;box-shadow:none;top:14px;left:54px;right:44px;height:38px;border:none;border-bottom:2px solid rgba(198,40,40,.55);background:transparent;outline:none;padding:0;margin:0;border-radius:0;font:26px/38px "Patrick Hand","Comic Sans MS","Segoe Print",cursive;color:#8e1b1b;z-index:1}
.np-drawer .np-name::placeholder{color:#c9a9a0;font-size:20px}
.np-drawer .np-name:focus{border-color:transparent;border-bottom-color:#c62828}
.np-canvas{position:absolute;inset:0;z-index:2;pointer-events:none;touch-action:none}
.np-drawer.draw .np-canvas{pointer-events:auto;cursor:crosshair}
.np-drawer.draw.erase .np-canvas{cursor:cell}
.np-pageno{position:absolute;right:12px;top:2px;font:13px "Special Elite","Courier New",monospace;color:#8d6e63;z-index:1;pointer-events:none}
.np-foot{display:flex;align-items:center;gap:8px;padding:8px 14px 12px 18px;color:#f3e3c3;font-family:"Special Elite","Courier New",monospace;font-size:14px}
.np-foot .np-pg{flex:1;min-width:0;text-align:center;text-align-last:center;background:transparent;color:#f3e3c3;border:1px solid rgba(243,227,195,.35);border-radius:8px;height:32px;font:inherit;font-size:14px;padding:0 6px;cursor:pointer;text-overflow:ellipsis}
.np-foot .np-pg option{color:#2b1d12;background:#fdf6d8}
.np-foot .np-tb{font-family:inherit;font-size:14px}
.np-toast{position:absolute;left:50%;bottom:64px;transform:translateX(-50%);background:#2b1d12;color:#f3e3c3;padding:6px 14px;border-radius:8px;font-size:15px;
 opacity:0;transition:opacity .2s;pointer-events:none;z-index:5;white-space:nowrap}
.np-toast.on{opacity:1}
.np-open-btn{display:inline-flex;align-items:center;gap:6px;background:#5a3a22;color:#f3e3c3;border:none;border-radius:18px;padding:5px 12px 5px 6px;
 font:14px "Special Elite","Courier New",monospace;cursor:pointer;box-shadow:0 2px 0 #3b2414}
.np-open-btn svg{width:26px;height:28px}
@media (max-width:600px){.np-fab{right:12px;bottom:12px;width:56px;height:64px}}
@media print{.np-fab,.np-drawer{display:none!important}}
`;
  var st = document.createElement("style"); st.id = "np-style"; st.textContent = css; document.head.appendChild(st);

  /* ---------- icon ---------- */
  var ICON = '<svg viewBox="0 0 64 72" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<rect x="6" y="8" width="48" height="60" rx="5" fill="#5a3a22"/>' +
    '<rect x="10" y="12" width="42" height="54" rx="3" fill="#fdf6d8"/>' +
    '<line x1="18" y1="12" x2="18" y2="66" stroke="#e53935" stroke-width="1.5"/>' +
    '<g stroke="#9fbdd4" stroke-width="1.5"><line x1="10" y1="26" x2="52" y2="26"/><line x1="10" y1="34" x2="52" y2="34"/><line x1="10" y1="42" x2="52" y2="42"/><line x1="10" y1="50" x2="52" y2="50"/><line x1="10" y1="58" x2="52" y2="58"/></g>' +
    '<path d="M22 30c4-3 8 2 12-1s7-1 9 0M22 38c3-2 6 1 10-1" fill="none" stroke="#1a237e" stroke-width="1.8" stroke-linecap="round"/>' +
    '<g fill="none" stroke="#333" stroke-width="2.6" stroke-linecap="round"><path d="M15 4v10"/><path d="M24 4v10"/><path d="M33 4v10"/><path d="M42 4v10"/></g>' +
    '<g fill="none" stroke="#b0b0b0" stroke-width="1" stroke-linecap="round"><path d="M14.3 5v8"/><path d="M23.3 5v8"/><path d="M32.3 5v8"/><path d="M41.3 5v8"/></g>' +
    '<g transform="rotate(38 48 52)"><rect x="44" y="30" width="8" height="30" rx="1.5" fill="#f9a825"/><rect x="44" y="30" width="8" height="5" fill="#e57373"/><rect x="44" y="35" width="8" height="2.5" fill="#bdbdbd"/>' +
    '<path d="M44 60l4 8 4-8z" fill="#f3d7a5"/><path d="M47 66l1 2 1-2z" fill="#333"/></g>' +
    '<circle cx="38" cy="54" r="6" fill="none" stroke="#c62828" stroke-width="2" opacity=".85"/>' +
    '</svg>';

  /* ---------- state ---------- */
  function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
  var D = load();
  if (!D || !Array.isArray(D.pages) || !D.pages.length) D = { cur: 0, pages: [{ t: "", s: [] }] };
  D.cur = Math.min(Math.max(0, D.cur | 0), D.pages.length - 1);
  var saveT = null;
  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(function () { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { toast("Notebook is full on this device"); } }, 250);
  }
  function page() { return D.pages[D.cur]; }

  /* ---------- DOM ---------- */
  var fab = document.createElement("button");
  fab.className = "np-fab"; fab.type = "button"; fab.setAttribute("aria-label", "Open detective notepad");
  fab.innerHTML = ICON + '<span class="np-fab-lbl">NOTES</span>';

  var dr = document.createElement("aside");
  dr.className = "np-drawer"; dr.setAttribute("aria-label", "Detective notepad"); dr.setAttribute("aria-hidden", "true");
  dr.innerHTML =
    '<button class="np-handle" type="button" aria-label="Close notepad">›</button>' +
    '<div class="np-grip" title="Drag to resize" aria-hidden="true"></div>' +
    '<div class="np-head"><div class="np-title"><b>CASE NOTES</b><small>DETECTIVE\'S NOTEBOOK</small></div><span class="np-stamp">CONFIDENTIAL</span>' +
    '<button class="np-x" type="button" aria-label="Close notepad">✕</button></div>' +
    '<div class="np-pin"><span></span><button type="button">📌 Pin to notes</button></div>' +
    '<div class="np-tools"><div class="np-seg"><button type="button" data-m="write" class="on">✏️ Write</button><button type="button" data-m="draw">🖍️ Draw</button></div>' +
    '<div class="np-draw-tools">' +
    '<button type="button" class="np-dot on" data-c="#37474f" style="background:#37474f" aria-label="Pencil"></button>' +
    '<button type="button" class="np-dot" data-c="#c62828" style="background:#c62828" aria-label="Red"></button>' +
    '<button type="button" class="np-dot" data-c="#1565c0" style="background:#1565c0" aria-label="Blue"></button>' +
    '<button type="button" class="np-dot" data-c="#2e7d32" style="background:#2e7d32" aria-label="Green"></button>' +
    '<button type="button" class="np-tb" data-t="size" aria-label="Pen size">●</button>' +
    '<button type="button" class="np-tb" data-t="erase" aria-label="Eraser">🧽</button>' +
    '<button type="button" class="np-tb" data-t="undo" aria-label="Undo">↶</button>' +
    '</div></div>' +
    '<div class="np-book"><div class="np-spiral"></div><div class="np-page"><div class="np-pageno"></div>' +
    '<input class="np-name" type="text" maxlength="40" spellcheck="false" placeholder="Page name (optional)" aria-label="Page name">' +
    '<textarea class="np-text" spellcheck="false" placeholder="Write your clues, suspects and theories here…"></textarea>' +
    '<canvas class="np-canvas"></canvas></div></div>' +
    '<div class="np-foot"><button type="button" class="np-tb" data-p="prev" aria-label="Previous page">◀</button>' +
    '<select class="np-pg" aria-label="Go to page"></select><button type="button" class="np-tb" data-p="next" aria-label="Next page">▶</button>' +
    '<button type="button" class="np-tb" data-p="new">＋<span class="np-wd"> Page</span></button><button type="button" class="np-tb" data-p="clear" aria-label="Erase this page">🗑️</button></div>' +
    '<div class="np-toast"></div>';

  var q = function (s) { return dr.querySelector(s); };
  var ta = q(".np-text"), cv = q(".np-canvas"), pg = q(".np-page"), ctx = cv.getContext("2d");
  var pin = q(".np-pin"), pinRef = "";

  /* ---------- open / close ---------- */
  var isOpen = false;
  function open(ref) {
    isOpen = true;
    dr.classList.add("on"); dr.setAttribute("aria-hidden", "false");
    fab.classList.add("np-hide"); document.body.classList.add("np-open");
    pinRef = ref ? String(ref).trim() : "";
    pin.classList.toggle("on", !!pinRef);
    pin.querySelector("span").textContent = pinRef ? "🔎 " + pinRef : "";
    pin.querySelector("button").textContent = "📌 Pin to notes";
    requestAnimationFrame(resize);
  }
  function close() {
    isOpen = false;
    dr.classList.remove("on"); dr.setAttribute("aria-hidden", "true");
    fab.classList.remove("np-hide"); document.body.classList.remove("np-open");
    try { ta.blur(); } catch (e) {}
  }
  fab.addEventListener("click", function () { open(); });
  q(".np-x").addEventListener("click", close);
  q(".np-handle").addEventListener("click", close);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && isOpen) { e.stopImmediatePropagation(); close(); }
  }, true);
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-notepad],[data-notepad-from]");
    if (!b || dr.contains(b)) return;
    e.preventDefault(); e.stopPropagation();
    var ref = b.getAttribute("data-notepad") || "";
    var from = b.getAttribute("data-notepad-from");
    if (from) { var el = document.querySelector(from); if (el) ref = el.textContent; }
    open(ref);
  }, true);

  pin.querySelector("button").addEventListener("click", function () {
    if (!pinRef) return;
    var p = page(), line = "🔎 " + pinRef + ":";
    p.t = p.t.replace(/\s+$/, "");
    p.t += (p.t ? "\n" : "") + line + "\n";
    ta.value = p.t; save();
    this.textContent = "✓ Pinned";
    setMode("write");
    ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); ta.scrollTop = ta.scrollHeight;
  });

  /* ---------- modes & tools ---------- */
  var mode = "write", color = "#37474f", sizes = [0.006, 0.011, 0.02], sizeI = 0, erasing = false;
  function setMode(m) {
    mode = m; dr.classList.toggle("draw", m === "draw");
    dr.querySelectorAll(".np-seg button").forEach(function (b) { b.classList.toggle("on", b.dataset.m === m); });
    if (m === "draw") ta.blur();
  }
  dr.querySelectorAll(".np-seg button").forEach(function (b) { b.addEventListener("click", function () { setMode(b.dataset.m); }); });
  dr.querySelectorAll(".np-dot").forEach(function (b) {
    b.addEventListener("click", function () {
      color = b.dataset.c; erasing = false; dr.classList.remove("erase");
      q('[data-t="erase"]').classList.remove("on");
      dr.querySelectorAll(".np-dot").forEach(function (x) { x.classList.toggle("on", x === b); });
    });
  });
  var sizeBtn = q('[data-t="size"]');
  function sizeLabel() { sizeBtn.style.fontSize = [10, 16, 24][sizeI] + "px"; }
  sizeLabel();
  sizeBtn.addEventListener("click", function () { sizeI = (sizeI + 1) % sizes.length; sizeLabel(); });
  q('[data-t="erase"]').addEventListener("click", function () {
    erasing = !erasing; this.classList.toggle("on", erasing); dr.classList.toggle("erase", erasing);
    dr.querySelectorAll(".np-dot").forEach(function (x) { x.classList.toggle("on", !erasing && x.dataset.c === color); });
  });
  q('[data-t="undo"]').addEventListener("click", function () { page().s.pop(); redraw(); save(); });

  ta.addEventListener("input", function () { page().t = ta.value; save(); });

  /* ---------- page names ---------- */
  var nm = q(".np-name"), sel = q(".np-pg");
  nm.addEventListener("input", function () { page().n = nm.value; save(); fillPages(); });
  nm.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); ta.focus(); } });
  sel.addEventListener("change", function () { D.cur = +sel.value; save(); render(); });
  function fillPages() {
    sel.innerHTML = "";
    D.pages.forEach(function (p, i) {
      var n = (p.n || "").trim();
      sel.appendChild(new Option("Page " + (i + 1) + " of " + D.pages.length + (n ? ": " + n : ""), String(i)));
    });
    sel.value = String(D.cur);
  }

  /* ---------- pages ---------- */
  var clearArm = 0;
  dr.querySelector(".np-foot").addEventListener("click", function (e) {
    var b = e.target.closest("[data-p]"); if (!b) return;
    var a = b.dataset.p;
    if (a === "prev" && D.cur > 0) D.cur--;
    else if (a === "next" && D.cur < D.pages.length - 1) D.cur++;
    else if (a === "new") {
      if (D.pages.length >= MAX_PAGES) { toast("That's the last page!"); return; }
      D.pages.splice(D.cur + 1, 0, { t: "", s: [] }); D.cur++;
    } else if (a === "clear") {
      if (Date.now() - clearArm > 3000) { clearArm = Date.now(); toast("Tap 🗑️ again to erase this page"); return; }
      clearArm = 0;
      if (D.pages.length > 1 && !page().t && !page().s.length) { D.pages.splice(D.cur, 1); D.cur = Math.max(0, D.cur - 1); }
      else { D.pages[D.cur] = { t: "", s: [] }; }
    } else return;
    save(); render();
  });

  function render() {
    ta.value = page().t || ""; ta.scrollTop = 0;
    nm.value = page().n || ""; fillPages();
    q(".np-pageno").textContent = "#" + (D.cur + 1);
    q('[data-p="prev"]').disabled = D.cur === 0;
    q('[data-p="next"]').disabled = D.cur >= D.pages.length - 1;
    redraw();
  }

  var tt;
  function toast(msg) {
    var t = q(".np-toast"); t.textContent = msg; t.classList.add("on");
    clearTimeout(tt); tt = setTimeout(function () { t.classList.remove("on"); }, 1800);
  }

  /* ---------- drawing ---------- */
  // Points are stored relative to the page width, so drawings keep their shape when the drawer resizes.
  var W = 1, H = 1, dpr = 1;
  function resize() {
    var r = pg.getBoundingClientRect();
    if (!r.width) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    redraw();
  }
  window.addEventListener("resize", function () { if (userW) setW(userW); if (isOpen) resize(); });

  /* ---------- drag to resize ---------- */
  var WKEY = "dnp:width", userW = 0, grip = q(".np-grip"), dragId = null;
  try { userW = +localStorage.getItem(WKEY) || 0; } catch (e) {}
  function vw() { return document.documentElement.clientWidth || window.innerWidth; }
  function setW(px) {
    px = Math.round(Math.max(280, Math.min(px, vw() * 0.9, 760)));
    document.documentElement.style.setProperty("--np-w", px + "px");
    return px;
  }
  if (userW) setW(userW);
  grip.addEventListener("pointerdown", function (e) {
    e.preventDefault(); dragId = e.pointerId;
    try { grip.setPointerCapture(e.pointerId); } catch (x) {}
    dr.classList.add("resizing"); document.body.classList.add("np-resizing");
  });
  grip.addEventListener("pointermove", function (e) {
    if (e.pointerId !== dragId) return;
    userW = setW(vw() - e.clientX); resize();
  });
  function stopDrag(e) {
    if (e.pointerId !== dragId) return;
    dragId = null; dr.classList.remove("resizing"); document.body.classList.remove("np-resizing");
    try { if (userW) localStorage.setItem(WKEY, String(userW)); } catch (x) {}
  }
  grip.addEventListener("pointerup", stopDrag);
  grip.addEventListener("pointercancel", stopDrag);
  grip.addEventListener("dblclick", function () {
    userW = 0; document.documentElement.style.removeProperty("--np-w");
    try { localStorage.removeItem(WKEY); } catch (x) {}
    resize();
  });

  function strokePath(s) {
    var p = s.p; if (!p.length) return;
    ctx.globalCompositeOperation = s.e ? "destination-out" : "source-over";
    ctx.strokeStyle = s.c; ctx.fillStyle = s.c;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    var base = s.w * W * (s.e ? 3 : 1);
    if (p.length === 1) {
      ctx.beginPath(); ctx.arc(p[0][0] * W, p[0][1] * W, base * (0.5 + p[0][2]) / 2, 0, Math.PI * 2); ctx.fill(); return;
    }
    for (var i = 1; i < p.length; i++) {
      var a = p[i - 1], b = p[i];
      ctx.lineWidth = Math.max(1, base * (0.5 + (a[2] + b[2]) / 2));
      ctx.beginPath();
      if (i > 1) {
        var z = p[i - 2];
        ctx.moveTo((z[0] + a[0]) / 2 * W, (z[1] + a[1]) / 2 * W);
        ctx.quadraticCurveTo(a[0] * W, a[1] * W, (a[0] + b[0]) / 2 * W, (a[1] + b[1]) / 2 * W);
      } else { ctx.moveTo(a[0] * W, a[1] * W); ctx.lineTo((a[0] + b[0]) / 2 * W, (a[1] + b[1]) / 2 * W); }
      ctx.stroke();
    }
    var l = p[p.length - 1], m = p[p.length - 2];
    ctx.beginPath(); ctx.moveTo((m[0] + l[0]) / 2 * W, (m[1] + l[1]) / 2 * W); ctx.lineTo(l[0] * W, l[1] * W); ctx.stroke();
  }
  function redraw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    page().s.forEach(strokePath);
    ctx.globalCompositeOperation = "source-over";
  }

  var cur = null, penSeen = false;
  function pt(e) {
    var r = cv.getBoundingClientRect();
    var pr = e.pointerType === "pen" ? (e.pressure || 0.5) : 0.5;
    return [+((e.clientX - r.left) / W).toFixed(4), +((e.clientY - r.top) / W).toFixed(4), +pr.toFixed(2)];
  }
  cv.addEventListener("pointerdown", function (e) {
    if (mode !== "draw") return;
    if (e.pointerType === "pen") penSeen = true;
    else if (e.pointerType === "touch" && penSeen) return; // ignore resting palm when using a stylus
    e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch (x) {}
    cur = { id: e.pointerId, c: erasing ? "#000" : color, w: sizes[sizeI], e: erasing ? 1 : 0, p: [pt(e)] };
    page().s.push(cur); redraw();
  });
  cv.addEventListener("pointermove", function (e) {
    if (!cur || e.pointerId !== cur.id) return;
    e.preventDefault();
    var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    if (!evs.length) evs = [e];
    evs.forEach(function (ev) {
      var n = pt(ev), l = cur.p[cur.p.length - 1];
      if (Math.abs(n[0] - l[0]) + Math.abs(n[1] - l[1]) > 0.002) cur.p.push(n);
    });
    redraw();
  });
  function end(e) { if (cur && e.pointerId === cur.id) { cur = null; save(); } }
  cv.addEventListener("pointerup", end);
  cv.addEventListener("pointercancel", end);

  /* ---------- mount ---------- */
  function mount() { document.body.appendChild(fab); document.body.appendChild(dr); render(); }
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);

  /* ---------- public API ---------- */
  window.DetectiveNotepad = {
    open: open, close: close,
    toggle: function (ref) { isOpen ? close() : open(ref); },
    isOpen: function () { return isOpen; },
    icon: ICON,
    clear: function () { D = { cur: 0, pages: [{ t: "", s: [] }] }; try { localStorage.removeItem(KEY); } catch (e) {} render(); }
  };
})();
