// Homepage: player cut-outs with their real quotes (hero rotator, photo tiles and quote cards).
// The list lives in the database (table home_quotes; Claude edits it on request). The entries below are only a fallback
// for when the database can't be reached. Players without a quote show with name and club only.
const HOME_API = "https://ryunpcdbcnylsmjtytib.supabase.co/rest/v1/home_quotes?select=name,meta,photo,quote,first&shown=eq.true&order=sort";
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
  // Five tiles: three players, one text card and one icon card. Each tab moves every item one tile on,
  // brings in the next players and changes the text and icon to match the tab.
  const slots = [...document.querySelectorAll("[data-slot]")];
  // Roster players for these tiles (different from the quote players in the hero)
  const TILE_PLAYERS = ["elves-action:Elves Mavunda", "rodrigo-almeida:Rodrigo Almeida", "brandon-adelman:Brandon Adelman", "xavier-griffith:Xavier Griffith"]
    .map((s) => { const [f, name] = s.split(":"); return { photo: `img/tiles/${f}.webp?v=4`, name }; });
  const ICON = (d) => `<svg class="b-ico" viewBox="0 0 64 64" aria-hidden="true">${d}</svg>`;
  const TAB_EXTRA = [
    { n: "01", big: "Career Planning", small: "Strategic planning of your career: development, and clear short- and long-term goals.",
      icon: ICON('<circle cx="12" cy="50" r="5"/><circle cx="32" cy="30" r="5"/><circle cx="52" cy="12" r="5"/><path d="M16 46l12-12M36 26l12-11" stroke-dasharray="3 5"/>') },
    { n: "02", big: "Club Placement", small: "We find the right opportunities and place you in clubs that fit your profile and ambitions.",
      icon: ICON('<rect x="6" y="12" width="52" height="40" rx="4"/><path d="M32 12v40"/><circle cx="32" cy="32" r="7"/><circle cx="16" cy="24" r="3" class="f"/><circle cx="16" cy="40" r="3" class="f"/><circle cx="46" cy="22" r="3" class="f"/><circle cx="46" cy="42" r="3" class="f"/><circle cx="50" cy="32" r="3" class="f"/>') },
    { n: "03", big: "Contract Negotiation", small: "Contracts, financial terms and professional conditions, negotiated for you by a FIBA-licensed agent.",
      icon: ICON('<path d="M16 6h24l10 10v42H16z"/><path d="M40 6v10h10M23 26h20M23 34h20M23 42h10"/><path d="M36 52l14-14 4 4-14 14h-4z"/>') },
    { n: "04", big: "On & Off the Court", small: "Support beyond the contract: settling in, guidance and managing your career season after season.",
      icon: ICON('<path d="M6 38l52-20-8 30-16-8-8 12v-16z"/><path d="M26 44l32-26"/>') },
  ];
  // What each tile shows per tab (tiles in order: top-left, top-middle, tall right, bottom-left, bottom-middle).
  // p = player, t = text, i = tab icon, l = logo. The two players are never in the same column (one above the other).
  const LAYOUTS = [
    ["p", "t", "p", "i", "l"],
    ["i", "p", "l", "p", "t"],
    ["l", "i", "p", "t", "p"],
    ["p", "p", "t", "l", "i"],
  ];
  // The five tiles are fixed grid cells; what sits on them (players, text card, icon card, logo) are cards that
  // slide from cell to cell when the tab changes, so nothing blinks out and back in.
  const bento = document.querySelector(".bento");
  if (bento) {
  const mkCard = (cls, html) => { const el = document.createElement("div"); el.className = "b-tile b-fly " + cls; el.setAttribute("aria-hidden", "true"); el.innerHTML = html; bento.append(el); return el; };
  const cards = { t: mkCard("b-stat b-text", '<div class="b-in"></div>'), i: mkCard("b-court", '<span class="b-ico-wrap b-in"></span>'), l: mkCard("b-court", '<img src="img/logo.svg" alt="">') };
  TILE_PLAYERS.forEach((p, j) => { cards["p" + j] = mkCard("b-photo b-hs", `<img src="${esc(p.photo)}" alt="${esc(p.name)}" decoding="async">`); });
  const setInner = (k, animate) => {
    const x = TAB_EXTRA[k] || TAB_EXTRA[0];
    const html = { t: `<b>${esc(x.big)}</b><span>${esc(x.small)}</span>`, i: x.icon };
    for (const id of ["t", "i"]) {
      const inn = cards[id].querySelector(".b-in");
      if (!animate) { inn.innerHTML = html[id]; continue; }
      inn.classList.add("fade");
      setTimeout(() => { inn.innerHTML = html[id]; inn.classList.remove("fade"); }, 260);
    }
  };
  let tabNow = -1;
  const place = (k, animate) => {
    const layout = LAYOUTS[k] || LAYOUTS[0], used = new Set();
    let n = 0;
    slots.forEach((slot, s) => {
      const kind = layout[s], id = kind === "p" ? "p" + ((k + n++) % TILE_PLAYERS.length) : kind, el = cards[id];
      const fresh = !el.classList.contains("on");
      if (fresh || !animate) el.style.transition = "none";
      Object.assign(el.style, { left: slot.offsetLeft + "px", top: slot.offsetTop + "px", width: slot.offsetWidth + "px", height: slot.offsetHeight + "px" });
      el.classList.toggle("b-tall", slot.classList.contains("b-tall"));
      if (fresh || !animate) { void el.offsetWidth; el.style.transition = ""; }
      el.classList.add("on"); used.add(id);
    });
    for (const [id, el] of Object.entries(cards)) if (!used.has(id)) el.classList.remove("on");
    if (k !== tabNow) setInner(k, animate && tabNow >= 0);
    tabNow = k;
  };
  const showTiles = (k, animate) => place(k, animate && !matchMedia("(prefers-reduced-motion: reduce)").matches);
  showTiles(0, false);
  new ResizeObserver(() => place(tabNow < 0 ? 0 : tabNow, false)).observe(bento);
  // preload the photos the tabs will show
  TILE_PLAYERS.forEach((p) => { const im = new Image(); im.src = p.photo; });
  // Phones: the four steps are stacked one under the other, with the roster photos in a row underneath.
  if (bento && !document.querySelector(".b-mstrip")) {
    const strip = document.createElement("div");
    strip.className = "b-mstrip";
    strip.setAttribute("aria-hidden", "true");
    strip.innerHTML = TILE_PLAYERS.map((p) => `<span><img src="${esc(p.photo)}" alt="" loading="lazy" decoding="async"></span>`).join("");
    bento.after(strip);
  }
  document.addEventListener("fc-tab", (e) => showTiles(e.detail, true));
  }
  // Quote cards
  const g = $("vGrid");
  if (g && !quoted.length) g.closest("section").hidden = true;
  if (g && quoted.length) g.innerHTML = quoted.map((p) => `<figure class="vcard"><div class="v-img"><img src="${esc(p.photo)}" alt="" loading="lazy" decoding="async"></div><div class="v-body"><span class="v-mark" aria-hidden="true">“</span><blockquote>${esc(p.quote)}</blockquote><figcaption><b>${esc(p.name)}</b><small>${esc(p.meta)}</small></figcaption></div></figure>`).join("");

  // Hero rotator: the player marked "first" always opens, the rest in random order, 7 s each,
  // pauses on hover/focus, pause button, reduced motion = no auto play
  const order = [...list.filter((p) => p.first), ...list.filter((p) => !p.first).sort(() => Math.random() - 0.5)];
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
  const tick = () => { clearTimeout(timer); if (!paused && !hold && order.length > 1) timer = setTimeout(() => { show((cur + 1) % order.length); tick(); }, 5000); };
  if (order.length < 2) $("hqDots").parentElement.hidden = true;
  const card = document.querySelector(".x-card");
  // Swipe left / right on the card to change player (phones).
  let sx = null, sy = 0;
  card.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; hold = true; tick(); }, { passive: true });
  card.addEventListener("touchend", (e) => {
    if (sx == null) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null; hold = false;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3 && order.length > 1) show((cur + (dx < 0 ? 1 : -1) + order.length) % order.length);
    tick();
  }, { passive: true });
  card.addEventListener("mouseenter", () => { hold = true; tick(); });
  card.addEventListener("mouseleave", () => { hold = false; tick(); });
  box.addEventListener("focusin", () => { hold = true; tick(); });
  box.addEventListener("focusout", () => { hold = false; tick(); });
  document.addEventListener("visibilitychange", () => { hold = document.hidden; tick(); });
  show(0); tick();
})();
