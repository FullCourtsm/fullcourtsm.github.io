// Homepage: player cut-outs with their real quotes (hero rotator, photo tiles and quote cards).
// The list lives in the database (table home_quotes; Claude edits it on request). The entries below are only a fallback
// for when the database can't be reached. Players without a quote show with name and club only.
const HOME_API = "https://ryunpcdbcnylsmjtytib.supabase.co/rest/v1/home_quotes?select=name,meta,photo,quote&shown=eq.true&order=sort";
const HOME_KEY = "sb_publishable_HUwuQ-vKXCbMrtaWo9pooQ_GSH86L9u";
const HERO_PLAYERS = [
  // { photo: "img/hero/name.webp?v=2", name: "Player Name", meta: "SG · Club", quote: "Their real quote." },
  { photo: "img/hero/tyson-oghene.webp?v=2", name: "Tyson Oghene", meta: "SF · Sangalhos DC / CRB", quote: "It was my first professional season away from home and they handled everything with me: the contract, the travel and settling in. All I had to worry about was playing." },
  { photo: "img/hero/javion-may.webp?v=2", name: "Javion May", meta: "SG · Kyiv-Basket", quote: "I was kept in the loop the whole way, from the first offer to the signing. Even playing in another country, I never felt alone." },
];
(async () => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const tabs = [...document.querySelectorAll('.ptabs [role="tab"]')];
  const pick = (t, focus) => {
    tabs.forEach((x) => { const on = x === t; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1; $(x.getAttribute("aria-controls")).hidden = !on; });
    if (focus) t.focus();
    document.dispatchEvent(new CustomEvent("fc-tab", { detail: tabs.indexOf(t) }));
  };
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => pick(t));
    t.addEventListener("keydown", (e) => {
      const d = { ArrowRight: 1, ArrowLeft: -1, Home: -i, End: tabs.length - 1 - i }[e.key];
      if (d != null) { e.preventDefault(); pick(tabs[(i + d + tabs.length) % tabs.length], true); }
    });
  });

  let list = HERO_PLAYERS.slice();
  try {
    const r = await fetch(HOME_API, { headers: { apikey: HOME_KEY } });
    if (r.ok) { const rows = await r.json(); if (Array.isArray(rows) && rows.length) list = rows; }
  } catch (_) { /* keep fallback */ }
  const quoted = list.filter((p) => p.quote && p.quote.trim());
  if (!list.length) return;
  // Photo tiles in the approach grid: each tab moves the players one tile over and brings in the next one
  const tiles = [...document.querySelectorAll("[data-tile]")];
  const fill = (el, p, i) => {
    if (!p) { el.className = "b-tile b-stat b-stat-dark"; el.innerHTML = i === 2 ? "<b>7</b><span>leagues where our players play</span>" : "<b>50</b><span>players represented</span>"; return; }
    el.innerHTML = `<img src="${esc(p.photo)}" alt="${esc(p.name)}" decoding="async"><span class="b-cap"><b>${esc(p.name)}</b>${esc(p.meta)}</span>`;
  };
  const showTiles = (k, animate) => {
    const still = !animate || matchMedia("(prefers-reduced-motion: reduce)").matches;
    tiles.forEach((el) => {
      const i = +el.dataset.tile, p = i < list.length ? list[(i + k) % list.length] : null;
      if (still) { fill(el, p, i); return; }
      el.classList.add("swap");
      setTimeout(() => { fill(el, p, i); el.classList.remove("swap"); }, 280 + i * 80);
    });
  };
  showTiles(0, false);
  // preload the photos the tabs will show
  list.slice(tiles.length).forEach((p) => { const im = new Image(); im.src = p.photo; });
  document.addEventListener("fc-tab", (e) => { if (list.length > 1) showTiles(e.detail, true); });
  // Quote cards
  const g = $("vGrid");
  if (g && !quoted.length) g.closest("section").hidden = true;
  if (g && quoted.length) g.innerHTML = quoted.map((p) => `<figure class="vcard"><div class="v-img"><img src="${esc(p.photo)}" alt="" loading="lazy" decoding="async"></div><div class="v-body"><span class="v-mark" aria-hidden="true">“</span><blockquote>${esc(p.quote)}</blockquote><figcaption><b>${esc(p.name)}</b><small>${esc(p.meta)}</small></figcaption></div></figure>`).join("");

  // Hero rotator: random order, 7 s each, pauses on hover/focus, pause button, reduced motion = no auto play
  const order = list.slice().sort(() => Math.random() - 0.5);
  const box = $("hQuote"), ph = $("hPhoto");
  box.hidden = false;
    const hb = $("hBadge"); if (hb) { $("hbAv").innerHTML = list.map((p) => `<img src="${esc(p.photo)}" alt="">`).join(""); hb.hidden = false; }
  const imgs = order.map((p) => { const im = new Image(); im.src = p.photo; im.alt = ""; im.decoding = "async"; ph.appendChild(im); return im; });
  const dots = order.map((p, i) => { const b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", `Show ${p.name}`); b.onclick = () => { show(i); }; $("hqDots").appendChild(b); return b; });
  let cur = -1, timer = null, paused = matchMedia("(prefers-reduced-motion: reduce)").matches, hold = false;
  function show(i) {
    if (cur >= 0) { imgs[cur].classList.remove("on"); dots[cur].removeAttribute("aria-current"); }
    cur = i; const p = order[i];
    box.classList.remove("on"); void box.offsetWidth;
    $("hqText").textContent = p.quote || ""; $("hqText").hidden = !p.quote; $("hqName").textContent = p.name; $("hqMeta").textContent = p.meta || "";
    box.classList.add("on"); imgs[i].classList.add("on"); dots[i].setAttribute("aria-current", "true");
  }
  const tick = () => { clearTimeout(timer); if (!paused && !hold && order.length > 1) timer = setTimeout(() => { show((cur + 1) % order.length); tick(); }, 7000); };
  const setPaused = (v) => { paused = v; const b = $("hqPause"); b.classList.toggle("paused", v); b.setAttribute("aria-label", v ? "Play rotation" : "Pause rotation"); tick(); };
  $("hqPause").onclick = () => setPaused(!paused);
  if (order.length < 2) $("hqPause").parentElement.hidden = true;
  const card = document.querySelector(".x-card");
  card.addEventListener("mouseenter", () => { hold = true; tick(); });
  card.addEventListener("mouseleave", () => { hold = false; tick(); });
  box.addEventListener("focusin", () => { hold = true; tick(); });
  box.addEventListener("focusout", () => { hold = false; tick(); });
  document.addEventListener("visibilitychange", () => { hold = document.hidden; tick(); });
  show(0); setPaused(paused);
})();
