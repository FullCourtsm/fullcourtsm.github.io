import { bosman } from "./bosman.js?v=202612231110";
import { $, $$, sb, esc, toast, busy, requireRole, signOut, openModal, closeModal, formData, money, fmtDate, callFn, cmToFeet, age, OFFER_STATUSES, openPlayerPdf , lastSeason, salaryOptions, salaryLabel, signedUrl } from "./app.js";
import { placeFields, wirePlaces, placeValues } from "./places.js?v=202612231110";
import { progress, hold, collapse, glide, searchExpand, skCards, skRows, handoff } from "./motion.js?v=1";
import { playerDetailHtml, playerCard, photoUrls, availableLabel, initials } from "./player-view.js?v=202612231239";

await requireRole("admin");
$("#out").onclick = signOut;

const state = { requests: [], offers: [], players: [], coaches: [], txs: [], preqs: [], clubs: [], kcontacts: [], targets: [] };

// ---------- Tabs ----------
const TABS = ["overview", "approvals", "players", "coaches", "clubs", "offers", "billing", "strategy"];
$$(".tabs button").forEach((b) => b.addEventListener("click", () => { location.hash = b.dataset.tab; }));
window.addEventListener("hashchange", () => showTab(location.hash.slice(1)));
// Filters go back to how they started when you leave a tab.
const FILTER_START = new Map();
document.addEventListener("focusin", (e) => { const el = e.target; if (el.matches?.("[data-panel] .toolbar input, [data-panel] .toolbar select") && !FILTER_START.has(el)) FILTER_START.set(el, el.value); });
let curTab = null;
function resetFilters(t) {
  const panel = document.querySelector(`[data-panel="${t}"]`); if (!panel) return;
  panel.querySelectorAll(".toolbar input, .toolbar select").forEach((el) => {
    if (!FILTER_START.has(el) || el.value === FILTER_START.get(el)) return;
    el.value = FILTER_START.get(el); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
  });
}
function showTab(t) {
  if (!TABS.includes(t)) t = "overview";
  const changed = curTab && curTab !== t;
  if (changed) resetFilters(curTab);
  curTab = t;
  // Coming back to a tab starts it from the top, in its first view.
  if (changed) {
    if (t === "approvals" && typeof setAV === "function") setAV("list");
    window.scrollTo({ top: 0 });
    $(".draft-wrap")?.scrollTo?.({ left: 0 });
  }
  $$(".tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === t)));
  setHero(t);
  $$("[data-panel]").forEach((p) => p.classList.toggle("hidden", p.dataset.panel !== t));
}

// Site look: round arrow and square status marks.
const ARROW = `<span class="ds-arr" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>`;
const stCls = (s) => s === "Accepted" ? "st-acc" : s === "Negotiating" ? "st-neg" : s === "Rejected" ? "st-rej" : "st-rec";

// The green band on top: a greeting and the key numbers on Overview, the tab's name elsewhere.
function setHero(t) {
  const ov = t === "overview";
  const h = new Date().getHours();
  const day = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });
  $("#dsHero").classList.toggle("short", !ov);
  $("#dsKick").textContent = ov ? `Staff dashboard · ${day}` : "Staff dashboard";
  $("#dsTitle").innerHTML = ov ? `Good ${h < 12 ? "morning" : h < 19 ? "afternoon" : "evening"},<span class="o">António.</span>` : esc($(`.tabs button[data-tab="${t}"] b`)?.textContent || "");
  $("#ovStats").hidden = !ov;
}

// ---------- Data ----------
let kc;
async function loadAll() {
  const [r, o, p, c, t, pc, pr, ps, cl] = await Promise.all([
    sb.from("access_requests").select("*").order("created_at", { ascending: false }),
    sb.from("offers").select("*").order("created_at", { ascending: false }),
    sb.from("players").select("*").order("full_name"),
    sb.from("coaches").select("*").order("full_name"),
    sb.from("transactions").select("*").order("date", { ascending: false }),
    sb.from("player_contacts").select("*"),
    sb.from("profile_requests").select("*").order("created_at", { ascending: false }),
    sb.from("player_salary").select("*"),
    sb.from("clubs").select("*").order("name"),
    sb.from("club_contacts").select("*").order("sort"),
    sb.from("strategy_targets").select("*").order("priority", { ascending: false }).order("created_at"),
  ]).then((a) => { const st = a.pop(); state.targets = st.data ?? []; if (st.error) toast(st.error.message, "err"); kc = a.pop(); return a; });
  state.preqs = pr.data ?? []; state.clubs = cl.data ?? []; state.kcontacts = kc.data ?? [];
  const contacts = new Map((pc.data ?? []).map((x) => [x.player_id, x]));
  for (const pl of p.data ?? []) Object.assign(pl, { email: contacts.get(pl.id)?.email ?? null, phone: contacts.get(pl.id)?.phone ?? null, whatsapp: !!contacts.get(pl.id)?.whatsapp });
  const sal = new Map((ps.data ?? []).map((x) => [x.player_id, x.band]));
  for (const pl of p.data ?? []) pl.salary_band = sal.get(pl.id) ?? null;
  for (const res of [r, o, p, c, t]) if (res.error) toast(res.error.message, "err");
  state.requests = r.data ?? []; state.offers = o.data ?? []; state.players = p.data ?? [];
  state.coaches = c.data ?? []; state.txs = t.data ?? [];
  renderAll();
  autoFrame();
}
loadRate();
// PDF buttons fill up while the PDF is made, then show a check.
async function pdfWithProgress(btn, id) {
  const pr = progress(btn, "Creating PDF…", { eta: 3500 });
  try { await openPlayerPdf(id); await pr.done("Downloaded", 1200); pr.reset(); }
  catch (err) { pr.fail(); toast(err.message, "err"); }
}
function renderAll() { renderBadge(); renderOverview(); renderRequests(); renderOffers(); renderBilling(); renderPlayers(); renderCoaches(); renderCoachReqs(); renderClubs(); renderBell(); renderBoard(); renderDraft(); }

const playerName = (id) => state.players.find((p) => p.id === id)?.full_name ?? "—";
const offerTitle = (o) => o.player_id ? playerName(o.player_id) : `Open: ${o.position || "player"} wanted`;
const offerMoney = (o) => o.salary == null ? money(null, o.currency) : money(o.salary, o.currency) + (o.salary_max ? ` – ${money(o.salary_max, o.currency)}` : "");
const coachById = (id) => state.coaches.find((c) => c.id === id);
const pillCls = (s) => `pill pill-${String(s).replace(/\s+/g, "-")}`;
const ACTIVE = ["Received", "Under review", "Negotiating"];

// ---------- Animated numbers and charts ----------
const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;
const counted = new Map(), played = new Set(), watching = new Set();
// A number that counts up from 0 the first time it is shown; later renders show the value at once.
const num = (v, k, cur) => `<span data-to="${v}" data-k="${k}"${cur ? ` data-cur="${cur}"` : ""}>${cur ? money(v, cur) : v}</span>`;
function countUp(root) {
  const dur = 900;
  root.querySelectorAll("[data-to]").forEach((el) => {
    const to = Number(el.dataset.to), k = el.dataset.k, cur = el.dataset.cur;
    if (!to || REDUCE) return;
    // A re-render while a number is still counting carries on from where it was.
    let a = counted.get(k);
    if (a && (a.to !== to || performance.now() - a.t0 >= dur)) return;
    if (!a) { a = { t0: performance.now(), to }; counted.set(k, a); }
    const fmt = (n) => (cur ? money(Math.round(n), cur) : String(Math.round(n)));
    const step = (t) => { if (!el.isConnected) return; const f = Math.min(1, (t - a.t0) / dur); el.textContent = f < 1 ? fmt(to * (1 - Math.pow(1 - f, 3))) : (cur ? money(to, cur) : String(to)); if (f < 1) requestAnimationFrame(step); };
    el.textContent = fmt(0); requestAnimationFrame(step);
  });
}
// A chart that draws itself the first time it comes into view.
function reveal(el) {
  if (REDUCE || played.has(el.id)) { el.classList.add("still", "run"); return; }
  if (watching.has(el.id)) return;
  watching.add(el.id);
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); played.add(el.id); el.classList.add("run"); } }, { threshold: .25 });
  io.observe(el);
}
const OFFER_COLORS = { "Received": ["#E8DCC4", "#0F2E24"], "Under review": ["#c9b98f", "#0F2E24"], "Negotiating": ["#2E6B4F"], "Accepted": ["#0F2E24"], "Rejected": ["#b42318"] };

// Players who signed up through the site and are still hidden: they wait for your OK.
const waitingProfiles = () => {
  const signed = new Set(state.requests.filter((r) => r.kind === "player" && r.status === "approved" && !r.accepted_at).map((r) => r.player_id || r.user_id).filter(Boolean));
  return state.players.filter((p) => !p.published && signed.has(p.id));
};
const newCoachReqs = () => state.preqs.filter((r) => r.status === "new");
function renderBadge() {
  const n = state.requests.filter((r) => r.status === "pending").length + waitingProfiles().length;
  $("#badge").textContent = n || "";
  $("#badge").dataset.n = n;
  document.title = `${n ? `(${n}) ` : ""}Dashboard | Full Court Sports Management`;
}

// ---------- Exchange rate (USD → EUR, European Central Bank) ----------
const fx = { usd: Number(localStorage.getItem("fcUsdEur")) || 0.895, date: localStorage.getItem("fcUsdEurDate") || "" };
async function loadRate() {
  try {
    const r = await fetch("https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR");
    const d = await r.json();
    if (d?.rates?.EUR > 0) {
      fx.usd = d.rates.EUR; fx.date = d.date;
      localStorage.setItem("fcUsdEur", String(fx.usd)); localStorage.setItem("fcUsdEurDate", fx.date);
      renderOverview(); renderBilling();
    }
  } catch { /* keep the last known rate */ }
}
const toEUR = (t) => Number(t.amount) * (t.currency === "USD" ? fx.usd : 1);
const rateText = () => `USD amounts converted at 1 USD = ${fx.usd.toLocaleString("en-IE", { maximumFractionDigits: 4 })} €${fx.date ? ` (ECB rate of ${fmtDate(fx.date)})` : ""}.`;

// ---------- Overview ----------
function renderOverview() {
  const pending = state.requests.filter((r) => r.status === "pending");
  const active = state.offers.filter((o) => ACTIVE.includes(o.status));
  const year = new Date().getFullYear();
  const yr = state.txs.filter((t) => t.date.startsWith(String(year)));
  const net = (cur) => yr.filter((t) => t.currency === cur && t.status === "paid").reduce((s, t) => s + (t.type === "income" ? 1 : -1) * Number(t.amount), 0);
  const netAll = yr.filter((t) => t.status === "paid").reduce((s, t) => s + (t.type === "income" ? 1 : -1) * toEUR(t), 0);
  const stat = (label, v, sub, hot) => `<div><span class="ds-sl${hot ? " hot" : ""}">${label}</span><div class="ds-sv">${v}</div><span class="ds-ss">${sub}</span></div>`;
  const waitN = pending.length + waitingProfiles().length;
  $("#ovStats").innerHTML =
    stat("Waiting for you", num(waitN, "ov-wait"), `${pending.filter((r) => r.kind === "player").length} players · ${pending.filter((r) => r.kind === "coach").length} coaches · ${waitingProfiles().length} profiles`, waitN > 0) +
    stat("Open offers", num(active.length, "ov-off"), `${state.offers.filter((o) => o.status === "Accepted").length} accepted in total`) +
    stat("Coach calls", num(newCoachReqs().length, "ov-calls"), `${state.players.length} players · ${state.coaches.length} coaches`, newCoachReqs().length > 0) +
    stat(`Net received ${year}`, num(Math.round(netAll * 100) / 100, "ov-net", "EUR"), `${money(net("EUR"), "EUR")} + ${money(net("USD"), "USD")}, in EUR`);
  countUp($("#ovStats"));
  $("#ovReq").innerHTML = pending.length
    ? pending.slice(0, 5).map((r) => `<a class="ds-row" href="#approvals"><div><b>${esc(r.full_name)}</b><span class="m">${esc([r.kind === "coach" ? "Coach" : r.position, r.club, r.country].filter(Boolean).join(" · "))} · ${fmtDate(r.created_at)}</span></div><span></span><span class="ds-st st-rec">${r.kind}</span>${ARROW}</a>`).join("")
    : `<div class="ds-empty">Nothing waiting.<small>New sign-ups land here first.</small></div>`;
  $("#ovOffers").innerHTML = state.offers.length
    ? state.offers.slice(0, 6).map((o) => `<button type="button" class="ds-row" data-offer="${o.id}"><div><b>${esc(offerTitle(o))}</b><span class="m">${esc(o.club || "")}</span></div><span class="ds-amt">${offerMoney(o)}</span><span class="ds-st ${stCls(o.status)}">${esc(o.status)}</span>${ARROW}</button>`).join("")
    : `<div class="ds-empty">No offers yet.<small>Offers from coaches show here.</small></div>`;
}
$("#ovOffers").addEventListener("click", (e) => { const tr = e.target.closest("[data-offer]"); if (tr) offerModal(state.offers.find((o) => o.id === tr.dataset.offer)); });

// ---------- Approvals ----------
function renderWaiting() {
  const w = [];
  $("#waiting").innerHTML = w.length ? `<h3>Profiles waiting for your OK <span class="badge">${w.length}</span></h3>
    <p class="muted small">These players are in your roster but hidden. Complete their profile, then make them visible: coaches can then see the player and ask for the PDF.</p>
    ${w.map((p) => `<div class="req"><div><b>${esc(p.full_name)}</b><div class="muted small">${esc([p.position, p.nationality, p.current_club, p.height_cm ? p.height_cm + " cm" : ""].filter(Boolean).join(" · ") || "Profile not filled in yet")}</div>
      <div class="muted small">${[p.ppg != null ? p.ppg + " PPG" : "", p.bio ? "profile text" : "", p.photo_path ? "photo" : "no photo"].filter(Boolean).join(" · ")}</div></div>
      <div class="actions"><button class="btn btn-orange btn-sm" data-publish="${p.id}">Make visible to coaches</button>
      <button class="btn btn-ghost btn-sm" data-view="${p.id}">Open profile</button><button class="btn btn-ghost btn-sm" data-pdf="${p.id}">Preview PDF</button></div></div>`).join("")}
    <h3 style="margin-top:2rem">Access requests</h3>` : "";
}
$("#waiting").addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.pdf) { await pdfWithProgress(b, b.dataset.pdf); return; }
  if (b.dataset.view) { location.hash = "players"; openPlayer(b.dataset.view); return; }
  const p = state.players.find((x) => x.id === b.dataset.publish);
  busy(b, true, "…");
  const { error } = await sb.from("players").update({ published: true }).eq("id", p.id);
  if (error) { busy(b, false); return toast(error.message, "err"); }
  toast(`${p.full_name} is now visible to coaches.`); loadAll();
});
// Turns every web address in a request's text into a link that opens in a new tab.
function linkify(t) {
  return String(t).split(/(\s+)/).map((w) => {
    const m = w.match(/^((?:https?:\/\/|www\.)[^\s<>"]+?)([.,;:)]*)$/i);
    if (!m) return esc(w);
    const url = /^www\./i.test(m[1]) ? `https://${m[1]}` : m[1];
    return `<a class="req-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(m[1])}</a>${esc(m[2])}`;
  }).join("");
}
function renderRequests() {
  renderWaiting();
  const st = $("#aStatus").value, k = $("#aKind").value;
  const list = state.requests.filter((r) => (!st || r.status === st) && (!k || r.kind === k) && !(r.kind === "player" && r.status === "pending" && (r.tier || r.on_board)));
  const onBoard = state.requests.filter((r) => r.kind === "player" && r.status === "pending" && (r.tier || r.on_board)).length;
  $("#avNList").textContent = state.requests.filter((r) => r.status === "pending" && !(r.kind === "player" && (r.tier || r.on_board))).length || "";
  const row = (label, v) => (v ? `<dt>${label}</dt><dd>${esc(v)}</dd>` : "");
  $("#requests").innerHTML = list.length ? list.map((r) => `
    <div class="req">
      <div>
        <span class="${pillCls(r.kind)}">${r.kind}</span> <span class="${pillCls(r.status)}">${r.status}</span>
        <h3 style="margin:.6rem 0 0">${esc(r.full_name)}</h3>
        <dl>
          ${row("Email", r.email)}${r.phone ? `<dt>Phone</dt><dd>${phoneHtml(r.phone, r.whatsapp)}</dd>` : ""}
          ${row(r.kind === "player" ? "Nationality" : "Country", r.country)}
          ${row("Club", r.club)}${row("League", r.league)}${row("Position", r.position)}
          ${row("Height", r.height_cm ? `${r.height_cm} cm (${cmToFeet(r.height_cm)})` : "")}${row("Weight", r.weight_kg ? `${r.weight_kg} kg` : "")}
          ${row("Availability", r.availability)}${row("Salary expectation", r.salary_band != null ? salaryLabel(r.salary_band) : "")}
          ${row("Born", r.date_of_birth ? `${fmtDate(r.date_of_birth)} (${age(r.date_of_birth)})` : "")}
          ${row("Role", r.title)}${r.links ? `<dt>Links</dt><dd>${linkify(r.links)}</dd>` : ""}${row("Message", r.message)}
          ${row("Received", fmtDate(r.created_at))}${row("Came from", r.source)}
        </dl>
        ${r.media_photo_path ? `<div class="req-media"><span class="muted small">Media day photo${r.media_processed_at ? " · on the profile" : " · to be prepared"}</span><a target="_blank" rel="noopener" data-media="${esc(r.media_photo_path)}"><img alt="Media day photo of ${esc(r.full_name)}"></a></div>` : ""}
      </div>
      <div class="actions">
        ${r.status === "pending" && r.kind === "player" ? `<div class="tierpick"><span class="muted small">Or rate him now</span><div>${TIERS.map(([t, n, sub]) => `<button type="button" class="tp ${t}" data-tier-for="${r.id}" data-tier="${t}" title="${n} · ${sub}">${t === "reject" ? "Reject" : n.replace("Tier ", "T")}</button>`).join("")}</div></div>` : ""}
        ${r.status === "pending" ? (r.kind === "player" ? `<button class="btn btn-orange btn-sm" data-toboard="${r.id}">Add to board</button>` : `<button class="btn btn-orange btn-sm" data-approve="${r.id}">Approve</button>`) + `<button class="btn btn-danger btn-sm" data-reject="${r.id}">Hold to reject</button>` : ""}
        ${r.status === "approved" && r.kind === "player" && r.player_id ? `<button class="btn btn-ghost btn-sm" data-open="${r.player_id}">Open player</button>` : ""}
        ${r.status === "approved" && r.kind === "coach" ? `<button class="btn btn-ghost btn-sm" data-resend="${r.id}">Resend access email</button>` : ""}
        ${r.status === "rejected" ? `<button class="btn btn-ghost btn-sm" data-approve="${r.id}">Approve anyway</button>` : ""}
      </div>
    </div>`).join("") : `<div class="empty">No requests here.</div>`;
  if (onBoard && st === "pending" && k !== "coach") $("#requests").insertAdjacentHTML("beforeend", `<p class="muted small">${onBoard} rated player${onBoard > 1 ? "s are" : " is"} on the <a href="#" data-goboard>draft board</a>.</p>`);
}
// Media day photos are private: load each with a short-lived signed link.
new MutationObserver(() => $$("#requests [data-media]").forEach(async (a) => {
  if (a.dataset.loaded) return; a.dataset.loaded = 1;
  const url = await signedUrl(a.dataset.media, 3600);
  if (url) { a.href = url; a.querySelector("img").src = url; }
})).observe($("#requests"), { childList: true });
["#aStatus", "#aKind"].forEach((s) => $(s).addEventListener("input", renderRequests));
// "Hold to reject": wired after each render, the click handler below skips these buttons.
new MutationObserver(() => $$("#requests [data-reject]").forEach((b) => hold(b, () => review(b, { id: b.dataset.reject, action: "reject" }), { doneText: "Rejected" })))
  .observe($("#requests"), { childList: true });
$("#requests").addEventListener("click", async (e) => {
  if (e.target.closest("[data-goboard]")) { e.preventDefault(); return setAV("board"); }
  const tb = e.target.closest("[data-toboard]");
  if (tb) {
    const r = state.requests.find((x) => x.id === tb.dataset.toboard); if (!r) return;
    const card = tb.closest(".req"); busy(tb, true, "…");
    const res = await sb.from("access_requests").update({ on_board: true }).eq("id", r.id);
    if (res.error) { busy(tb, false); return toast(res.error.message, "err"); }
    r.on_board = true;
    if (card) await collapse(card);
    renderRequests(); renderDraft();
    toast(`${r.full_name} is on the draft board, under Needs a tier.`);
    return;
  }
  const tp = e.target.closest("[data-tier-for]");
  if (tp) {
    const r = state.requests.find((x) => x.id === tp.dataset.tierFor); if (!r) return;
    const card = tp.closest(".req"); busy(tp, true, "…");
    const res = await sb.from("access_requests").update({ tier: tp.dataset.tier }).eq("id", r.id);
    if (res.error) { busy(tp, false); return toast(res.error.message, "err"); }
    r.tier = tp.dataset.tier;
    if (card) await collapse(card);
    renderRequests(); renderDraft();
    toast(`${r.full_name} is on the draft board.`);
    return;
  }
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.open) { location.hash = "players"; openPlayer(b.dataset.open); return; }
  if (b.dataset.reject) return; // hold to reject (see above)
  const id = b.dataset.approve || b.dataset.resend;
  if (!id) return;
  await review(b, b.dataset.approve ? { id, action: "approve" } : { id, action: "approve", resend: true });
});
async function review(b, body) {
  const r = state.requests.find((x) => x.id === body.id);
  const rejecting = body.action === "reject";
  if (!rejecting) busy(b, true, "…");
  try {
    const res = await callFn("review-request", body);
    if (res.status === "approved" && res.playerId) {
      toast(`${r.full_name} added to your roster (hidden from coaches until you show them).`);
    } else if (res.status === "approved") {
      if (res.emailed === false) {
        openModal(`<h2>Approved, but the email failed</h2><p class="muted">Send this link to ${esc(r.full_name)} yourself (it works once):</p><input readonly value="${esc(res.link)}" onclick="this.select()">`);
      } else toast(`${r.full_name} approved. Access email sent.`);
    } else toast(`${r.full_name} rejected.`);
    if (rejecting) await collapse(b.closest(".req") || b);
    await loadAll();
  } catch (err) { toast(err.message, "err"); if (rejecting) b.mxReset?.(); else busy(b, false); }
}

// ---------- Offers ----------
function renderOffers() {
  const q = $("#oq").value.trim().toLowerCase(), cur = $("#ocur").value;
  const list = state.offers.filter((o) => (!cur || o.currency === cur) &&
    (!q || [offerTitle(o), o.position, o.club, o.league, o.country, coachById(o.coach_id)?.full_name].some((v) => (v || "").toLowerCase().includes(q))));
  const byS = OFFER_STATUSES.map((s) => ({ s, v: list.filter((o) => o.status === s).length })).filter((x) => x.v);
  $("#oChart").hidden = !byS.length;
  $("#oChartN").textContent = `${list.length} offer${list.length === 1 ? "" : "s"}`;
  $("#oPipe").innerHTML = byS.map((x, i) => { const [c, t] = OFFER_COLORS[x.s]; return `<div style="--v:${x.v};--c:${c};${t ? `--t:${t};` : ""}transition-delay:${i * 90}ms" title="${x.s}: ${x.v}">${x.v}</div>`; }).join("");
  $("#oPipeLab").innerHTML = byS.map((x) => `<span style="--v:${x.v}">${x.s}</span>`).join("");
  $("#oPipeLeg").innerHTML = byS.map((x) => `<span><i style="background:${OFFER_COLORS[x.s][0]}"></i>${x.s} ${x.v}</span>`).join("");
  if (byS.length) reveal($("#oChart"));
  $("#pipeline").innerHTML = OFFER_STATUSES.map((s) => {
    const items = list.filter((o) => o.status === s);
    return `<div class="lane"><h3>${s} <span class="badge" style="background:var(--black);color:var(--chalk)">${items.length}</span></h3>
      ${items.map((o) => `<div class="offer-card" data-offer="${o.id}">
        <b>${esc(offerTitle(o))}</b>${o.player_id && o.position ? ` <span class="muted small">${esc(o.position)}</span>` : ""}
        <span class="muted">${o.club_pending ? `<span class="club-later">Club to fill in</span>` : esc(o.club)}${o.country ? ` · ${esc(o.country)}` : ""}</span>
        <div class="amt">${offerMoney(o)}${o.salary != null ? `<span class="muted small" style="font-family:var(--body)"> /${esc(o.salary_period || "month")}</span>` : ""}</div>
        <div class="muted small">${esc(coachById(o.coach_id)?.full_name ?? "Added by staff")} · ${fmtDate(o.created_at)}</div>
      </div>`).join("") || `<p class="muted small">—</p>`}
    </div>`;
  }).join("");
}
["#oq", "#ocur"].forEach((s) => $(s).addEventListener("input", renderOffers));
$("#pipeline").addEventListener("click", (e) => { const c = e.target.closest("[data-offer]"); if (c) offerModal(state.offers.find((o) => o.id === c.dataset.offer)); });
$("#addOffer").onclick = () => offerModal(null);

function offerModal(o) {
  const isNew = !o;
  o = o || { status: "Received", currency: "EUR", salary_period: "month" };
  const coach = coachById(o.coach_id);
  const m = openModal(`
    <span class="eyebrow">${isNew ? "New offer" : "Offer"}</span>
    <h2>${isNew ? "Add an offer" : esc(offerTitle(o))}</h2>
    ${!isNew ? `<p class="muted small">From ${coach ? `${esc(coach.full_name)} (${esc(coach.title || "Coach")}, ${esc(coach.club || "")}) · ${esc(coach.email || "")}` : "staff entry"} · ${fmtDate(o.created_at)}</p>` : ""}
    ${o.message ? `<div class="notice" style="white-space:pre-line">${esc(o.message)}</div>` : ""}
    <form id="of" class="grid">
      <div class="span-2"><label>Status</label><div class="pos-picker">${OFFER_STATUSES.map((s) => `<label><input type="radio" name="status" value="${s}" ${o.status === s ? "checked" : ""}><span style="font-family:var(--body);font-weight:600;font-size:.85rem">${s}</span></label>`).join("")}</div></div>
      <div><label>Player <span class="opt">(empty = open position)</span></label><select name="player_id"><option value="">No player yet</option>${state.players.map((p) => `<option value="${p.id}" ${o.player_id === p.id ? "selected" : ""}>${esc(p.full_name)}</option>`).join("")}</select></div>
      <div><label>Position wanted</label><select name="position"><option value="">—</option>${["PG", "SG", "SF", "PF", "C"].map((x) => `<option ${o.position === x ? "selected" : ""}>${x}</option>`).join("")}</select></div>
${placeFields(o, { later: true })}
      <div><label>Start date</label><input name="start_date" type="date" value="${esc(o.start_date || "")}"></div>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:.6rem">
        <div><label>Salary (net)</label><input name="salary" type="number" min="0" value="${o.salary ?? ""}"></div>
        <div><label>Up to <span class="opt">(range)</span></label><input name="salary_max" type="number" min="0" value="${o.salary_max ?? ""}"></div>
      </div>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:.6rem">
        <div><label>Currency</label><select name="currency">${["EUR", "USD"].map((c) => `<option ${o.currency === c ? "selected" : ""}>${c}</option>`).join("")}</select></div>
        <div><label>Per</label><select name="salary_period">${["month", "season"].map((c) => `<option value="${c}" ${o.salary_period === c ? "selected" : ""}>${c[0].toUpperCase() + c.slice(1)}</option>`).join("")}</select></div>
      </div>
      <div><label>Contract length</label><input name="duration" value="${esc(o.duration || "")}"></div>
      <div><label>Other benefits</label><input name="benefits" placeholder="Car, flights, insurance, bonuses…" value="${esc(o.benefits || "")}"></div>
      <div class="span-2"><label>Private notes <span class="opt">(only you see these)</span></label><textarea name="admin_notes">${esc(o.admin_notes || "")}</textarea></div>
      <div class="span-2 form-actions" style="justify-content:space-between">
        <button class="btn btn-orange" type="submit">${isNew ? "Add offer" : "Save changes"}</button>
        ${isNew ? "" : `<button class="btn btn-danger btn-sm" type="button" id="delOffer">Hold to delete offer</button>`}
      </div>
    </form>`);
  wirePlaces($("#of", m), state.clubs);
  $("#of", m).addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = formData(e.target);
    const row = {
      status: d.status || "Received", ...placeValues(e.target), club_id: null,
      start_date: d.start_date || null, salary: d.salary === "" ? null : Number(d.salary), currency: d.currency,
      salary_period: d.salary_period, duration: d.duration || null, benefits: d.benefits || null, admin_notes: d.admin_notes || null,
      player_id: d.player_id || null, position: d.position || null, salary_max: d.salary_max === "" ? null : Number(d.salary_max),
    };
    const btn = e.target.querySelector("button[type=submit]");
    busy(btn, true);
    const res = isNew ? await sb.from("offers").insert(row) : await sb.from("offers").update(row).eq("id", o.id);
    if (res.error) { busy(btn, false); return toast(res.error.message, "err"); }
    closeModal(); toast(row.status === "Accepted" && o.status !== "Accepted" ? "Offer accepted. Player, Billing and the site are updated." : "Offer saved."); loadAll();
  });
  const delOfferB = $("#delOffer", m);
  if (delOfferB) hold(delOfferB, async () => {
    const { error } = await sb.from("offers").delete().eq("id", o.id);
    if (error) { delOfferB.mxReset(); return toast(error.message, "err"); }
    closeModal(); toast("Offer deleted."); loadAll();
  });
}

// ---------- Billing ----------
function fillYears() {
  const years = new Set([new Date().getFullYear(), ...state.txs.map((t) => Number(t.date.slice(0, 4)))]);
  const sel = $("#byear"), cur = sel.value;
  sel.innerHTML = `<option value="">All years</option>` + [...years].sort((a, b) => b - a).map((y) => `<option>${y}</option>`).join("");
  sel.value = sel.dataset.ready ? cur : String(new Date().getFullYear());
  sel.dataset.ready = "1";
}
function billingList() {
  const y = $("#byear").value, c = $("#bcur").value, ty = $("#btype").value, q = $("#bq").value.trim().toLowerCase();
  return state.txs.filter((t) => (!y || t.date.startsWith(y)) && (c === "ALL" || t.currency === c) && (!ty || t.type === ty) &&
    (!q || [t.description, t.counterparty, t.category, playerName(t.player_id)].some((v) => (v || "").toLowerCase().includes(q))));
}
function renderBilling() {
  fillYears();
  let c = $("#bcur").value;
  const y = $("#byear").value;
  const all = c === "ALL";
  const base = state.txs.filter((t) => (!y || t.date.startsWith(y)) && (all || t.currency === c));
  const sum = (f) => base.filter(f).reduce((s, t) => s + (all ? toEUR(t) : Number(t.amount)), 0);
  if (all) c = "EUR";
  $("#bRate").textContent = all && base.some((t) => t.currency === "USD") ? rateText() : "";
  const inc = sum((t) => t.type === "income" && t.status === "paid");
  const exp = sum((t) => t.type === "expense" && t.status === "paid");
  const recv = sum((t) => t.type === "income" && t.status === "pending");
  const pay = sum((t) => t.type === "expense" && t.status === "pending");
  $("#bStats").innerHTML = `
    <div class="stat"><div class="k">Income received</div><div class="v pos">${num(r2(inc), "b-inc", c)}</div><div class="s">${y || "all years"}</div></div>
    <div class="stat"><div class="k">Expenses paid</div><div class="v neg">${num(r2(exp), "b-exp", c)}</div><div class="s">${y || "all years"}</div></div>
    <div class="stat accent"><div class="k">Net</div><div class="v ${inc - exp >= 0 ? "pos" : "neg"}">${num(r2(inc - exp), "b-net", c)}</div><div class="s">income − expenses</div></div>
    <div class="stat"><div class="k">Pending</div><div class="v" style="font-size:1.2rem">+${num(r2(recv), "b-recv", c)}<br>−${num(r2(pay), "b-pay", c)}</div><div class="s">to receive / to pay</div></div>`;
  countUp($("#bStats"));
  renderBillingChart(base, all);
  const list = billingList();
  $("#txs").innerHTML = list.length ? list.map((t) => `<tr class="clickable" data-tx="${t.id}">
    <td>${fmtDate(t.date)}</td>
    <td><span class="${pillCls(t.type)}">${t.type}</span></td>
    <td><b>${esc(t.description)}</b>${t.category ? `<div class="muted small">${esc(t.category)}</div>` : ""}</td>
    <td>${esc(t.counterparty || "—")}</td>
    <td>${t.player_id ? esc(playerName(t.player_id)) : "—"}</td>
    <td><span class="pill ${t.status === "paid" ? "pill-paid" : "pill-pending"}">${t.status}</span>${t.status === "pending" && t.due_date ? `<div class="muted small">due ${fmtDate(t.due_date)}</div>` : ""}</td>
    <td class="num">${t.needs_amount ? `<span class="club-later">Amount to fill in</span>` : `${t.type === "expense" ? "−" : ""}${money(t.amount, t.currency)}`}</td>
  </tr>`).join("") : `<tr><td colspan="7" class="empty">No entries for these filters.</td></tr>`;
}
const r2 = (n) => Math.round(n * 100) / 100;
function renderBillingChart(base, all) {
  const val = (t) => (all ? toEUR(t) : Number(t.amount)) || 0;
  const months = [...new Set(base.map((t) => t.date.slice(0, 7)))].sort().slice(-12);
  $("#bChart").hidden = !months.length;
  if (!months.length) return;
  const cur = all ? "EUR" : $("#bcur").value;
  const years = new Set(months.map((m) => m.slice(0, 4)));
  const rows = months.map((m) => {
    const ts = base.filter((t) => t.date.startsWith(m));
    const s = (f) => ts.filter(f).reduce((a, t) => a + val(t), 0);
    const d = new Date(m + "-01T12:00:00");
    return { m, lab: d.toLocaleString("en-GB", { month: "short" }) + (years.size > 1 ? " " + m.slice(2, 4) : ""),
      paid: s((t) => t.type === "income" && t.status === "paid"), due: s((t) => t.type === "income" && t.status !== "paid"), exp: s((t) => t.type === "expense") };
  });
  const max = Math.max(1, ...rows.map((x) => x.paid + x.due), ...rows.map((x) => x.exp));
  const H = 240 - 56 - 22;
  $("#bBars").style.setProperty("--n", rows.length);
  $("#bBars").innerHTML = rows.map((x, i) => {
    const hp = (x.paid / max) * H, hd = (x.due / max) * H, he = x.exp ? Math.max(3, Math.min(32, (x.exp / max) * H)) : 0, d = `transition-delay:${i * 70}ms`;
    const tip = [`Received ${money(r2(x.paid), cur)}`, x.due ? `to receive ${money(r2(x.due), cur)}` : "", x.exp ? `expenses ${money(r2(x.exp), cur)}` : ""].filter(Boolean).join(" · ");
    return `<div class="bar" title="${x.lab}: ${tip}"><div class="col">
        ${x.paid + x.due ? `<span class="amt" style="bottom:${hp + hd + 6}px">${money(Math.round(x.paid + x.due), cur)}</span>` : ""}
        ${x.due ? `<div class="seg due" style="height:${hd}px;${d}"></div>` : ""}
        ${x.paid ? `<div class="seg paid" style="height:${hp}px;${d}"></div>` : ""}
      </div><div class="expwrap">${he ? `<div class="exp" style="height:${he}px;transition-delay:${400 + i * 70}ms"></div>` : ""}</div>
      <div class="lab">${x.lab}</div></div>`;
  }).join("");
  reveal($("#bChart"));
}
["#byear", "#bcur", "#btype", "#bq"].forEach((s) => $(s).addEventListener("input", renderBilling));
$("#txs").addEventListener("click", (e) => { const r = e.target.closest("[data-tx]"); if (r) txModal(state.txs.find((t) => t.id === r.dataset.tx)); });
$("#addTx").onclick = () => txModal(null);

const CATEGORIES = ["Agency fee", "Player services", "Club payment", "Travel", "Marketing", "Software", "Legal & admin", "Other"];
function txModal(t) {
  const isNew = !t;
  t = t || { type: "income", currency: $("#bcur").value === "USD" ? "USD" : "EUR", status: "paid", date: new Date().toISOString().slice(0, 10) };
  const m = openModal(`
    <span class="eyebrow">Billing</span><h2>${isNew ? "New entry" : "Edit entry"}</h2>
    <form id="tx" class="grid">
      <div><label>Type</label><select name="type">${["income", "expense"].map((x) => `<option value="${x}" ${t.type === x ? "selected" : ""}>${x === "income" ? "Income" : "Expense"}</option>`).join("")}</select></div>
      <div><label>Date</label><input name="date" type="date" required value="${esc(t.date)}"></div>
      <div class="span-2"><label>Description</label><input name="description" required value="${esc(t.description || "")}"></div>
      <div><label>Amount</label><input name="amount" type="number" min="0" step="0.01" required value="${t.needs_amount ? "" : t.amount ?? ""}"></div>
      <div><label>Currency</label><select name="currency">${["EUR", "USD"].map((c) => `<option ${t.currency === c ? "selected" : ""}>${c}</option>`).join("")}</select></div>
      <div><label>Category</label><select name="category"><option value="">—</option>${CATEGORIES.map((c) => `<option ${t.category === c ? "selected" : ""}>${c}</option>`).join("")}</select></div>
      <div><label>Client / supplier</label><input name="counterparty" value="${esc(t.counterparty || "")}"></div>
      <div><label>Player <span class="opt">(optional)</span></label><select name="player_id"><option value="">—</option>${state.players.map((p) => `<option value="${p.id}" ${t.player_id === p.id ? "selected" : ""}>${esc(p.full_name)}</option>`).join("")}</select></div>
      <div><label>Status</label><select name="status">${["paid", "pending"].map((x) => `<option value="${x}" ${t.status === x ? "selected" : ""}>${x === "paid" ? "Paid / received" : "Pending"}</option>`).join("")}</select></div>
      <div><label>Due date <span class="opt">(if pending)</span></label><input name="due_date" type="date" value="${esc(t.due_date || "")}"></div>
      <div class="span-2"><label>Notes <span class="opt">(private)</span></label><textarea name="notes" rows="2">${esc(t.notes || "")}</textarea></div>
      <div class="span-2 form-actions" style="justify-content:space-between">
        <button class="btn btn-orange" type="submit">Save</button>
        ${isNew ? "" : `<button class="btn btn-danger btn-sm" type="button" id="delTx">Hold to delete</button>`}
      </div>
    </form>`);
  $("#tx", m).addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = formData(e.target);
    const row = { type: d.type, date: d.date, description: d.description, amount: Number(d.amount), currency: d.currency,
      category: d.category || null, counterparty: d.counterparty || null, player_id: d.player_id || null, status: d.status, due_date: d.due_date || null, notes: d.notes || null };
    const res = isNew ? await sb.from("transactions").insert(row) : await sb.from("transactions").update(row).eq("id", t.id);
    if (res.error) return toast(res.error.message, "err");
    closeModal(); toast("Saved."); loadAll();
  });
  const delTxB = $("#delTx", m);
  if (delTxB) hold(delTxB, async () => {
    const { error } = await sb.from("transactions").delete().eq("id", t.id);
    if (error) { delTxB.mxReset(); return toast(error.message, "err"); }
    closeModal(); toast("Deleted."); loadAll();
  });
}
$("#csv").onclick = () => {
  const rows = [["Date", "Type", "Description", "Category", "Client/supplier", "Player", "Status", "Due date", "Currency", "Amount"]]
    .concat(billingList().map((t) => [t.date, t.type, t.description, t.category, t.counterparty, t.player_id ? playerName(t.player_id) : "", t.status, t.due_date, t.currency, t.amount]));
  const csv = rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" }));
  a.download = `full-court-billing-${$("#bcur").value}-${$("#byear").value || "all"}.csv`;
  a.click();
};

// ---------- Players ----------
let photos = {}, photosAt = 0;
const PER_PAGE = 15;
let ppage = 1;
let pview = localStorage.getItem("fc-pview") === "list" ? "list" : "cards";
async function loadPhotos() {
  photosAt = Date.now();
  photos = await photoUrls(state.players);
  renderPlayers();
}
const isPT = (c) => /^(portugal|pt)$/i.test(String(c || "").trim());
const bosTag = (p) => { const b = bosman(p); return b ? `<span class="bos bos-${b === "Non-Bosman" ? "n" : b.toLowerCase()}">${b === "Non-Bosman" ? "Non-Bosman" : "Bosman " + b}</span>` : ""; };
function renderPlayers() {
  // Signed photo links last 1 hour: fetch them once, then refresh before they expire.
  if (state.players.length && Date.now() - photosAt > 50 * 60 * 1000) loadPhotos();
  const q = $("#pq").value.trim().toLowerCase(), pos = $("#ppos").value, av = $("#pav").value, vis = $("#pvis").value, bos = $("#pbos").value, sig = $("#psig").value;
  let list = state.players.filter((p) => (!q || [p.full_name, p.current_club, p.nationality, p.league, p.email].some((v) => (v || "").toLowerCase().includes(q)))
    && (!pos || p.position === pos) && (!av || p.availability === av) && (!vis || String(+p.published) === vis) && (!bos || bosman(p) === bos) && (!sig || String(+!!(p.current_club || "").trim()) === sig));
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  ppage = Math.min(Math.max(1, ppage), pages);
  const from = (ppage - 1) * PER_PAGE, all = list;
  list = list.slice(from, from + PER_PAGE);
  $("#pcount").textContent = all.length ? `${from + 1}–${from + list.length} of ${all.length} players` + (all.length < state.players.length ? ` (${state.players.length} in total)` : "") : `0 of ${state.players.length} players`;
  $("#ppager").hidden = pages < 2;
  $("#ppager").innerHTML = pages < 2 ? "" : `<button type="button" class="btn btn-ghost btn-sm" data-page="${ppage - 1}" ${ppage === 1 ? "disabled" : ""}>← Previous</button>
    <span class="pg-num">Page ${ppage} of ${pages}</span>
    <button type="button" class="btn btn-ghost btn-sm" data-page="${ppage + 1}" ${ppage === pages ? "disabled" : ""}>Next →</button>`;
  const asList = pview === "list";
  $("#plist").className = asList ? "player-list" : "player-grid";
  if (asList) {
    $("#plist").innerHTML = list.length ? `<div class="table-wrap"><table class="ptable">
      <thead><tr><th></th><th>Player</th><th>Pos</th><th>Nationality</th><th>Passport</th><th class="num">Age</th><th>Height</th><th>Club · League</th><th>Availability</th><th class="num">Offers</th><th>Coaches</th></tr></thead>
      <tbody>${list.map((p) => {
        const n = state.offers.filter((o) => o.player_id === p.id).length, ph = photos[p.photo_path];
        return `<tr class="prow${p.published ? "" : " is-hidden"}" data-id="${esc(p.id)}" tabindex="0">
          <td><span class="pthumb"${ph ? ` style="background-image:url('${esc(ph)}')"` : ""}>${ph ? "" : esc(initials(p.full_name))}</span></td>
          <td><b>${esc(p.full_name)}</b></td><td>${esc(p.position || "")}</td><td>${esc([p.nationality, p.second_nationality].filter(Boolean).join(" / "))}</td><td>${bosTag(p)}</td>
          <td class="num">${p.date_of_birth ? esc(age(p.date_of_birth)) : ""}</td>
          <td>${p.height_cm ? `${esc(cmToFeet(p.height_cm))} (${esc(p.height_cm)} cm)` : ""}</td>
          <td>${esc([p.current_club, p.league].filter(Boolean).join(" · "))}</td>
          <td>${p.available_from ? esc(availableLabel(p.available_from)) : esc(p.availability || "")}</td>
          <td class="num">${n || ""}</td>
          <td>${p.published ? "Visible" : '<span class="pill pill-rejected">Hidden</span>'}</td></tr>`;
      }).join("")}</tbody></table></div>` : `<p class="empty">No players match these filters.</p>`;
    return;
  }
  $("#plist").innerHTML = list.length ? list.map((p) => {
    const n = state.offers.filter((o) => o.player_id === p.id).length;
    const flags = `<span class="flags">${bosman(p) === "A" ? `<span class="pill pill-approved">Bosman A</span>` : ""}${isPT(p.club_country) && p.fpb_status ? `<span class="pill pill-approved">FPB</span>` : ""}${p.published ? "" : `<span class="pill pill-rejected">Hidden</span>`}${n ? `<span class="pill pill-approved">${n} offer${n > 1 ? "s" : ""}</span>` : ""}</span>`;
    return playerCard(p, photos[p.photo_path])
      .replace('<button class="pcard"', `<button class="pcard${p.published ? "" : " is-hidden"}"`)
      .replace(/(<div class="ph"[^>]*>)/, `$1${flags}`);
  }).join("") : `<p class="empty">No players match these filters.</p>`;
}
["#pq", "#ppos", "#pav", "#pvis", "#pbos", "#psig"].forEach((s) => $(s).addEventListener("input", () => { ppage = 1; renderPlayers(); }));
$("#ppager").addEventListener("click", (e) => {
  const b = e.target.closest("[data-page]");
  if (!b || b.disabled) return;
  ppage = +b.dataset.page; renderPlayers();
  $("#pcount").scrollIntoView({ behavior: "smooth", block: "start" });
});
const syncView = () => $$(".vbtn").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === pview)));
syncView();
$$(".vbtn").forEach((b) => b.addEventListener("click", () => { pview = b.dataset.view; localStorage.setItem("fc-pview", pview); syncView(); renderPlayers(); }));
$("#plist").addEventListener("click", (e) => {
  const r = e.target.closest(".pcard, .prow");
  if (r) openPlayer(r.dataset.id);
});
$("#plist").addEventListener("keydown", (e) => {
  const r = e.target.closest(".prow");
  if (r && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openPlayer(r.dataset.id); }
});
async function openPlayer(id) {
  const p = state.players.find((x) => x.id === id);
  if (!p) return;
  const m = openModal(`<p class="muted">Loading…</p>`, { wide: true });
  const offers = state.offers.filter((o) => o.player_id === p.id);
  m.innerHTML = `<button class="modal-x" aria-label="Close">×</button>${await playerDetailHtml(p, { showContact: true })}
    <h3 style="margin-top:2rem">Offers (${offers.length})</h3>
    ${offers.length ? `<div class="table-wrap"><table><tbody>${offers.map((o) => `<tr><td>${esc(o.club)}</td><td class="num">${money(o.salary, o.currency)}</td><td><span class="${pillCls(o.status)}">${esc(o.status)}</span></td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">No offers yet.</p>`}
    <div class="form-actions" style="border-top:1px solid var(--line);padding-top:1.2rem;margin-top:2rem">
      <button class="btn btn-orange btn-sm" id="editP">Edit player</button>
      <button class="btn btn-sm" id="vis">${p.published ? "Hide from coaches" : "Show to coaches"}</button>
      <button class="btn btn-ghost btn-sm" id="pdfP">PDF profile</button>
    </div>`;
  $("#pdfP", m).onclick = (e) => pdfWithProgress(e.currentTarget, p.id);
  $("#editP", m).onclick = () => playerModal(p);
  $("#vis", m).onclick = async () => {
    const { error } = await sb.from("players").update({ published: !p.published }).eq("id", p.id);
    if (error) return toast(error.message, "err");
    closeModal(); toast(p.published ? "Hidden from coaches." : "Visible to coaches."); loadAll();
  };
}

$("#addPlayer").onclick = () => playerModal(null);

// Every player photo is framed automatically (same head line and face size for all),
// in the background, whenever the dashboard is open. The original is kept in storage.
let framingNow = false;
const FRAME_SKIP = "fc-frame-skip";
async function autoFrame() {
  if (framingNow) return;
  const skip = JSON.parse(localStorage.getItem(FRAME_SKIP) || "{}");
  const todo = state.players.filter((p) => p.photo_path && !/\/framed-\d+\.jpg$/.test(p.photo_path) && skip[p.id] !== p.photo_path);
  if (!todo.length) return;
  framingNow = true;
  let done = 0;
  try {
    const { framePhoto } = await import("./photo-align.js");
    for (const p of todo) {
      try {
        const dl = await sb.storage.from("player-media").download(p.photo_path);
        if (dl.error) throw dl.error;
        const r = await framePhoto(dl.data);
        if (!r.face) throw new Error("no face found");
        const path = `${p.id}/framed-${Date.now()}.jpg`;
        const up = await sb.storage.from("player-media").upload(path, r.blob, { contentType: "image/jpeg" });
        if (up.error) throw up.error;
        const u = await sb.from("players").update({ photo_path: path }).eq("id", p.id);
        if (u.error) throw u.error;
        p.photo_path = path; done++;
      } catch (e) { console.warn("photo not framed:", p.full_name, e); skip[p.id] = p.photo_path; }
    }
  } catch (e) { console.warn("photo framing unavailable", e); }
  localStorage.setItem(FRAME_SKIP, JSON.stringify(skip));
  framingNow = false;
  if (done) { photosAt = 0; loadAll(); }
}
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function playerModal(p, opts = {}) {
  const isNew = !p?.id;
  p = p || { published: true };
  const v = (k) => esc(p[k] ?? "");
  const inp = (k, label, type = "text", extra = "") => `<div><label>${label}</label><input name="${k}" type="${type}" value="${v(k)}" ${extra}></div>`;
  const opt = (list, cur, blank = "—") => `<option value="">${blank}</option>` + list.map((x) => { const [val, lab] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(val)}" ${String(cur ?? "") === String(val) ? "selected" : ""}>${esc(lab)}</option>`; }).join("");
  const [afY, afM] = (p.available_from || "").split("-");
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 6 }, (_, i) => String(thisYear + i));
  const m = openModal(`
    <span class="eyebrow">Players</span><h2>${isNew ? "New player" : "Edit " + esc(p.full_name)}</h2>
    <form id="pf" class="grid">
      <div class="span-2"><label>Full name</label><input name="full_name" required value="${v("full_name")}"></div>
      <div class="span-2" style="background:var(--sand);padding:.9rem 1rem;border-radius:8px">
        <label>Available from <span class="opt">(shown as a diagonal ribbon on the player's card)</span></label>
        <div style="display:flex;gap:.6rem">
          <select name="af_month" style="flex:1">${opt(MONTH_NAMES.map((n, i) => [String(i + 1).padStart(2, "0"), n]), afM, "Any month (year only)")}</select>
          <select name="af_year" style="flex:1">${opt([["now", "Now"], ...(afY && afY !== "now" && !years.includes(afY) ? [afY, ...years] : years)], afY, "No ribbon")}</select>
        </div>
      </div>
      <div><label>Position</label><select name="position">${opt(["PG", "SG", "SF", "PF", "C"], p.position)}</select></div>
      <div><label>Second position</label><select name="secondary_position">${opt(["PG", "SG", "SF", "PF", "C"], p.secondary_position)}</select></div>
      ${inp("height_cm", "Height (cm)", "number", 'min="140" max="240"')}${inp("weight_kg", "Weight (kg)", "number", 'min="40" max="180"')}
      ${inp("date_of_birth", "Date of birth", "date")}
      <div><label>Gender</label><select name="gender">${opt([["M", "Men"], ["F", "Women"]], p.gender)}</select></div>
      ${inp("nationality", "Nationality")}${inp("second_nationality", "Second nationality")}
      <div><label>EU passport</label><select name="passport_eu">${opt([["true", "Yes"], ["false", "No"]], p.passport_eu)}</select></div>
      <div data-fpb ${isPT(p.club_country) ? "" : "hidden"}><label>FPB status <span class="opt">(Portugal)</span></label><select name="fpb_status">${opt([["true", "Yes"], ["false", "No"]], p.fpb_status)}</select></div>
      <div><label>Availability</label><select name="availability">${opt(["Available now", "Available next season", "Under contract", "Open to offers"], p.availability)}</select></div>
      ${inp("current_club", "Current club")}${inp("league", "League")}${inp("club_country", "Club country")}${inp("contract_end", "Contract ends", "date")}
      <div class="span-2"><label>Salary expectation <span class="opt">(net per month · coaches never see it, they can only filter by budget)</span></label><select name="salary_band">${salaryOptions(p.salary_band ?? "")}</select></div>
      <div class="span-2" style="background:var(--sand);padding:.9rem 1rem;border-radius:8px">
        <label>These stats are from</label>
        <div style="display:flex;gap:1.4rem;flex-wrap:wrap;margin-top:.3rem">
          <label class="check"><input type="radio" name="stats_kind" value="last" ${p.stats_kind === "last" ? "checked" : ""}> Last season</label>
          <label class="check"><input type="radio" name="stats_kind" value="mid" ${p.stats_kind === "mid" ? "checked" : ""}> Mid-season (this season so far)</label>
        </div>
      </div>
      <div class="span-2"><label>Stats link <span class="opt">(FPB, Eurobasket or league page · coaches see it)</span></label><input name="stats_url" type="url" placeholder="https://…" value="${v("stats_url")}"></div>
      ${inp("stats_season", `Competition / season (e.g. "Proliga ${lastSeason()}")`)}${inp("games", "Games", "number", 'min="0"')}
      ${inp("ppg", "PPG", "number", 'step="0.1" min="0"')}${inp("rpg", "RPG", "number", 'step="0.1" min="0"')}${inp("apg", "APG", "number", 'step="0.1" min="0"')}${inp("mpg", "MPG", "number", 'step="0.1" min="0"')}
      <div class="span-2"><label>Profile</label><textarea name="bio" rows="3">${v("bio")}</textarea></div>
      <div class="span-2"><label>Past teams <span class="opt">(one per line: season · club · league, e.g. "2024-25 · Olivais FC · Proliga")</span></label><textarea name="past_teams" rows="4">${v("past_teams")}</textarea></div>
      <div class="span-2"><label>Career / highlights</label><textarea name="career" rows="3">${v("career")}</textarea></div>
      <div class="span-2 vslots">
        <div class="vs-group"><div class="vs-head"><b>Highlights</b><span class="opt">YouTube, Vimeo or Hudl links</span></div><div class="vs-list" data-cat="highlights"></div>
          <button class="btn btn-ghost btn-sm" type="button" data-add="highlights">+ Add highlights</button></div>
        <div class="vs-group"><div class="vs-head"><b>Full games</b><span class="opt">Whole games, for coaches who want to see more</span></div><div class="vs-list" data-cat="full_game"></div>
          <button class="btn btn-ghost btn-sm" type="button" data-add="full_game">+ Add full game</button></div>
        <div class="vs-group"><div class="vs-head"><b>Practice / Training highlights</b><span class="opt">Optional · only shown when the player has some, never in the PDF</span></div><div class="vs-list" data-cat="practice"></div>
          <button class="btn btn-ghost btn-sm" type="button" data-add="practice">+ Add practice video</button></div>
      </div>
      <div class="span-2"><label>Photo <span class="opt">(${p.photo_path ? "replace the current one" : "optional"})</span></label><input name="photo" type="file" accept="image/*">
        <div id="photoPrev" class="photo-prev" hidden><img alt=""><div><b>Framed automatically</b><span class="muted small">White background, head and face lined up with every other player.</span></div></div></div>
      <div class="span-2 form-actions" style="justify-content:space-between">
        <button class="btn btn-orange" type="submit">Save</button>
        ${isNew ? "" : `<button class="btn btn-danger btn-sm" type="button" id="delP">Hold to delete player</button>`}
      </div>
    </form>`, { wide: true });
  // Video slots: highlights and full games, each with its own "+ Add" button.
  const VLABEL = { highlights: "Highlights", full_game: "Full game", practice: "Practice" };
  let vOrig = [];
  const vRow = (cat, v = {}) => {
    const row = document.createElement("div");
    row.className = "vs-row"; if (v.id) row.dataset.id = v.id;
    row.innerHTML = v.kind === "upload"
      ? `<input class="vs-t" value="${esc(v.title || "")}" aria-label="Title"><span class="vs-file">Uploaded video file</span><button class="vs-x" type="button" aria-label="Remove">×</button>`
      : `<input class="vs-t" value="${esc(v.title || "")}" placeholder="${VLABEL[cat]} title (optional)" aria-label="Title"><input class="vs-u" type="url" value="${esc(v.url || "")}" placeholder="https://www.youtube.com/watch?v=…" aria-label="Link"><button class="vs-x" type="button" aria-label="Remove">×</button>`;
    row.querySelector(".vs-x").onclick = () => { const list = row.parentElement; row.remove(); if (!list.children.length) list.appendChild(vRow(list.dataset.cat)); };
    return row;
  };
  const vList = (cat) => m.querySelector(`.vs-list[data-cat="${cat}"]`);
  m.querySelectorAll("[data-add]").forEach((b) => b.onclick = () => { const r = vRow(b.dataset.add); vList(b.dataset.add).appendChild(r); r.querySelector(".vs-u, .vs-t").focus(); });
  const fillSlots = () => ["highlights", "full_game", "practice"].forEach((cat) => {
    const list = vList(cat); list.innerHTML = "";
    vOrig.filter((v) => (v.category || "highlights") === cat).forEach((v) => list.appendChild(vRow(cat, v)));
    if (!list.children.length) list.appendChild(vRow(cat));
  });
  fillSlots();
  if (!isNew) sb.from("player_videos").select("*").eq("player_id", p.id).order("sort").order("created_at").then(({ data }) => { vOrig = data || []; fillSlots(); });
  const saveVideos = async (pid) => {
    const keep = new Set(), ops = [];
    for (const cat of ["highlights", "full_game", "practice"]) {
      const rows = [...vList(cat).querySelectorAll(".vs-row")];
      let n = 0;
      for (const r of rows) {
        const t = r.querySelector(".vs-t").value.trim(), uEl = r.querySelector(".vs-u"), u = uEl ? uEl.value.trim() : null;
        const old = r.dataset.id && vOrig.find((v) => v.id === r.dataset.id);
        if (uEl && !u) continue; // empty slot
        n += 1;
        const title = (t || (n > 1 ? `${VLABEL[cat]} ${n}` : VLABEL[cat])).slice(0, 120);
        if (old) {
          keep.add(old.id);
          const ch = { title, sort: n, category: cat, ...(uEl ? { url: u } : {}) };
          if (old.title !== ch.title || old.sort !== n || old.category !== cat || (uEl && old.url !== u)) ops.push(sb.from("player_videos").update(ch).eq("id", old.id));
        } else ops.push(sb.from("player_videos").insert({ player_id: pid, kind: "link", category: cat, title, url: u, sort: n }));
      }
    }
    const gone = vOrig.filter((v) => !keep.has(v.id)).map((v) => v.id);
    if (gone.length) ops.push(sb.from("player_videos").delete().in("id", gone));
    const res = await Promise.all(ops);
    return res.find((x) => x.error)?.error || null;
  };
  m.querySelector("[name=club_country]")?.addEventListener("input", (e) => { const r = m.querySelector("[data-fpb]"); if (r) r.hidden = !isPT(e.target.value); });
  const badLink = () => [...m.querySelectorAll(".vs-u")].find((i) => { const v = i.value.trim(); if (!v) return false; try { const u = new URL(v); return !/^https?:$/.test(u.protocol); } catch { return true; } });

  // Photos are framed automatically (same head line and face size for every player).
  let framed = null, framing = null;
  $("#pf", m).photo.addEventListener("change", (e) => {
    const file = e.target.files[0], box = $("#photoPrev", m);
    framed = null; box.hidden = true;
    if (!file) return;
    box.hidden = false; box.classList.add("busy"); box.querySelector("b").textContent = "Framing the photo…";
    framing = import("./photo-align.js").then((mod) => mod.framePhoto(file)).then((r) => {
      framed = r;
      box.querySelector("img").src = r.url;
      box.querySelector("b").textContent = r.face ? "Framed automatically" : "No face found: check the photo";
    }).catch((err) => {
      console.error(err); box.querySelector("b").textContent = "Could not frame this photo: it will be saved as it is";
    }).finally(() => box.classList.remove("busy"));
  });
  $("#pf", m).addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, d = formData(f);
    const num = (k) => (d[k] === "" || d[k] == null ? null : Number(d[k]));
    const txt = (k) => (d[k] || "").trim() || null;
    if (d.af_month && !d.af_year) return toast("Pick a year for the availability date.", "err");
    const bad = badLink(); if (bad) { bad.focus(); return toast("One of the video links isn't a valid web address.", "err"); }
    const row = {
      full_name: d.full_name.trim(), position: txt("position"), secondary_position: txt("secondary_position"),
      height_cm: num("height_cm"), weight_kg: num("weight_kg"), date_of_birth: txt("date_of_birth"), gender: txt("gender"),
      nationality: txt("nationality"), second_nationality: txt("second_nationality"), passport_eu: d.passport_eu === "" ? null : d.passport_eu === "true",
      availability: txt("availability"), available_from: d.af_year ? (d.af_month && d.af_year !== "now" ? `${d.af_year}-${d.af_month}` : d.af_year) : null,
      current_club: txt("current_club"), league: txt("league"), club_country: txt("club_country"), contract_end: txt("contract_end"),
      stats_season: txt("stats_season"), stats_kind: d.stats_kind || null, games: num("games"), ppg: num("ppg"), rpg: num("rpg"), apg: num("apg"), mpg: num("mpg"),
      bio: txt("bio"), career: txt("career"), past_teams: txt("past_teams"),
      fpb_status: isPT(d.club_country) && d.fpb_status !== "" && d.fpb_status != null ? d.fpb_status === "true" : null,
      stats_url: txt("stats_url"),
    };
    if (row.stats_url && !/^https:\/\/\S+\.\S+/i.test(row.stats_url)) { f.querySelector("[name=stats_url]").focus(); return toast("The stats link must start with https://", "err"); }
    const btn = f.querySelector("button[type=submit]"); busy(btn, true);
    const res = isNew ? await sb.from("players").insert({ ...row, published: !opts.hidden }).select().single() : await sb.from("players").update(row).eq("id", p.id).select().single();
    if (res.error) { busy(btn, false); return toast(res.error.message.includes("check") ? "Some values are out of range. Please check the numbers." : res.error.message, "err"); }
    const sb_ = d.salary_band === "" || d.salary_band == null
      ? await sb.from("player_salary").delete().eq("player_id", res.data.id)
      : await sb.from("player_salary").upsert({ player_id: res.data.id, band: +d.salary_band, updated_at: new Date().toISOString() }, { onConflict: "player_id" });
    if (sb_.error) { busy(btn, false); return toast("Saved, but the salary expectation failed: " + sb_.error.message, "err"); }
    const ve = await saveVideos(res.data.id);
    if (ve) { busy(btn, false); return toast("Saved, but the videos failed: " + ve.message, "err"); }
    const file = f.photo.files[0];
    if (file) {
      if (framing) await framing;
      const stamp = Date.now(), ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      // Keep the original too, then show the framed version.
      await sb.storage.from("player-media").upload(`${res.data.id}/original-${stamp}.${ext}`, file, { contentType: file.type });
      const path = framed ? `${res.data.id}/framed-${stamp}.jpg` : `${res.data.id}/photo-${stamp}.${ext}`;
      const up = await sb.storage.from("player-media").upload(path, framed ? framed.blob : file, { contentType: framed ? "image/jpeg" : file.type });
      if (up.error) { busy(btn, false); return toast("Saved, but the photo upload failed: " + up.error.message, "err"); }
      await sb.from("players").update({ photo_path: path }).eq("id", res.data.id);
      photosAt = 0;
    }
    if (opts.onSaved) await opts.onSaved(res.data);
    busy(btn, false); closeModal(); toast(opts.savedMsg || "Player saved."); loadAll();
  });
  const delPB = $("#delP", m);
  if (delPB) hold(delPB, async () => {
    const { error } = await sb.from("players").delete().eq("id", p.id);
    if (error) { delPB.mxReset(); return toast(error.message.includes("foreign key") ? "This player has offers or billing entries linked, so they can't be deleted. Hide them instead." : error.message, "err"); }
    closeModal(); toast("Player deleted."); loadAll();
  });
}

// ---------- Coaches ----------
// Phone with a WhatsApp chat link when the person ticked WhatsApp.
const waHref = (p) => { const d = String(p || "").replace(/[^\d+]/g, "").replace(/^00/, "+").replace(/^\+/, ""); return d.length >= 8 ? `https://wa.me/${d}` : ""; };
const phoneHtml = (p, wa) => !p ? "—" : `<a href="tel:${esc(p)}">${esc(p)}</a>${wa && waHref(p) ? ` <a class="wa-link" href="${waHref(p)}" target="_blank" rel="noopener" title="Open WhatsApp chat">WhatsApp</a>` : ""}`;
function renderCoaches() {
  const q = $("#cq").value.trim().toLowerCase();
  const list = state.coaches.filter((c) => !q || [c.full_name, c.club, c.country, c.title, c.email].some((v) => (v || "").toLowerCase().includes(q)));
  $("#clist").innerHTML = list.length ? list.map((c) => `<tr class="clickable" data-coach="${c.id}">
    <td><b>${esc(c.full_name)}</b></td><td>${esc(c.title || "—")}</td><td>${esc(c.club || "—")}</td><td>${esc(c.country || "—")}</td>
    <td>${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : "—"}</td><td>${phoneHtml(c.phone, c.whatsapp)}</td>
    <td class="num">${state.offers.filter((o) => o.coach_id === c.id).length}</td></tr>`).join("")
    : `<tr><td colspan="7" class="empty">${state.coaches.length ? "No coaches match." : "No coaches yet. Approve coach requests or add one."}</td></tr>`;
}
$("#cq").addEventListener("input", renderCoaches);
$("#addCoach").onclick = () => coachModal(null);
$("#clist").addEventListener("click", (e) => {
  if (e.target.closest("a")) return;
  const r = e.target.closest("[data-coach]");
  if (r) coachModal(state.coaches.find((c) => c.id === r.dataset.coach));
});
function coachModal(c) {
  const isNew = !c;
  c = c || {};
  const f = (name, label, type = "text") => `<div><label>${label}</label><input name="${name}" type="${type}" value="${esc(c[name] || "")}"></div>`;
  const m = openModal(`
    <span class="eyebrow">Coaches</span><h2>${isNew ? "New coach" : "Edit coach"}</h2>
    <form id="coachF" class="grid">
      <div class="span-2"><label>Full name</label><input name="full_name" required value="${esc(c.full_name || "")}"></div>
      ${f("title", "Role (e.g. Head Coach)")}${f("club", "Club")}${f("country", "Country")}${f("email", "Email", "email")}${f("phone", "Phone / WhatsApp")}
      ${isNew ? `<p class="span-2 muted small">Adding a coach here only adds them to your list. To give them a login, they request access on the site and you approve it.</p>` : ""}
      <div class="span-2 form-actions" style="justify-content:space-between">
        <button class="btn btn-orange" type="submit">Save</button>
        ${isNew ? "" : `<button class="btn btn-danger btn-sm" type="button" id="delCoach">Hold to delete coach</button>`}
      </div>
    </form>`);
  $("#coachF", m).addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = formData(e.target);
    const row = { full_name: d.full_name.trim(), title: d.title || null, club: d.club || null, country: d.country || null, email: d.email || null, phone: d.phone || null };
    const res = isNew ? await sb.from("coaches").insert(row) : await sb.from("coaches").update(row).eq("id", c.id);
    if (res.error) return toast(res.error.message, "err");
    closeModal(); toast("Coach saved."); loadAll();
  });
  const delCoachB = $("#delCoach", m);
  if (delCoachB) hold(delCoachB, async () => {
    const { error } = await sb.from("coaches").delete().eq("id", c.id);
    if (error) { delCoachB.mxReset(); return toast(error.message.includes("foreign key") ? "This coach has offers linked to them, so they can't be deleted." : error.message, "err"); }
    closeModal(); toast("Coach deleted."); loadAll();
  });
}

// ---------- Coach requests ("Send me the info & call me") ----------
const PREQ = { new: "To call", contacted: "Called", closed: "Closed" };
function renderCoachReqs() {
  const st = $("#crStatus").value;
  const list = state.preqs.filter((r) => !st || r.status === st);
  $("#crCount").textContent = newCoachReqs().length ? `${newCoachReqs().length} to call` : "";
  $("#creqs").innerHTML = list.length ? list.map((r) => {
    const c = coachById(r.coach_id) || {}, late = r.status === "new" && r.call_by && r.call_by < new Date().toISOString().slice(0, 10);
    return `<tr>
      <td><b>${esc(c.full_name || "—")}</b><div class="muted small">${esc([c.title, c.club, c.country].filter(Boolean).join(" · "))}</div></td>
      <td><b>${esc(playerName(r.player_id))}</b></td>
      <td>${phoneHtml(r.phone, r.whatsapp)}<div class="muted small">${esc(r.call_time || "")}</div></td>
      <td${late ? ' style="color:var(--bad);font-weight:600"' : ""}>${r.call_by ? fmtDate(r.call_by) : "—"}${late ? " · late" : ""}<div class="muted small">asked ${fmtDate(r.created_at)}</div></td>
      <td class="small">${r.emailed_at ? `PDF sent ${fmtDate(r.emailed_at)}` : `<span style="color:var(--bad)">PDF not sent</span>`}</td>
      <td><select data-preq="${r.id}">${Object.entries(PREQ).map(([k, l]) => `<option value="${k}" ${r.status === k ? "selected" : ""}>${l}</option>`).join("")}</select></td>
      <td><button class="btn btn-ghost btn-sm" data-resend="${r.id}">Resend PDF</button></td></tr>`;
  }).join("") : `<tr><td colspan="7" class="empty">${state.preqs.length ? "Nothing here." : "No coach requests yet. They appear when a coach asks for player profiles."}</td></tr>`;
}
$("#crStatus").addEventListener("input", renderCoachReqs);
$("#creqs").addEventListener("change", async (e) => {
  const s = e.target.closest("[data-preq]"); if (!s) return;
  const { error } = await sb.from("profile_requests").update({ status: s.value, status_at: new Date().toISOString() }).eq("id", s.dataset.preq);
  if (error) return toast(error.message, "err");
  toast("Updated."); loadAll();
});
$("#creqs").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-resend]"); if (!b) return;
  busy(b, true, "…");
  try { const r = await callFn("send-profiles", { kind: "resend", requestId: b.dataset.resend }); toast(`PDF sent to ${r.to}.`); loadAll(); }
  catch (err) { toast(err.message, "err"); busy(b, false); }
});

// ---------- Live updates: new requests and offers show up without reloading ----------
sb.channel("dash").on("postgres_changes", { event: "*", schema: "public", table: "access_requests" }, loadAll)
  .on("postgres_changes", { event: "*", schema: "public", table: "offers" }, loadAll)
  .on("postgres_changes", { event: "*", schema: "public", table: "profile_requests" }, loadAll).subscribe();

showTab(location.hash.slice(1));
glide($(".tabs"));
glide($(".viewseg"));
searchExpand($("#pq"), { label: "Search players" });
$("#plist").className = pview === "list" ? "player-list" : "player-grid";
$("#plist").innerHTML = pview === "list" ? skRows(8) : skCards(10);
$("#requests").innerHTML = skRows(4);
loadAll().then(() => {
  handoff($("#plist"), pview === "list" ? "tbody > tr" : ":scope > *");
  handoff($("#requests"), ":scope > *");
});



// ---------- Bell: offers whose club is still to be filled in ----------
function renderBell() {
  const list = state.offers.filter((o) => o.club_pending);
  const fees = state.txs.filter((t) => t.needs_amount);
  const all = list.length + fees.length;
  const n = $("#bellN"), b = $("#bell");
  n.hidden = !all; n.textContent = all;
  b.classList.toggle("has", !!all);
  b.setAttribute("aria-label", all ? `${all} thing${all > 1 ? "s" : ""} to fill in` : "Nothing to fill in");
  $("#bellPop").innerHTML = (fees.length ? `<p class="bell-h">Commission to fill in</p>` + fees.map((t) => `<button type="button" class="bell-i" data-tx="${t.id}"><b>${esc(t.player_id ? playerName(t.player_id) : t.description)}</b><span>${esc(t.counterparty || "Club to fill in")} · accepted offer</span></button>`).join("") : "") + (fees.length && !list.length ? "" : `<p class="bell-h">Club to fill in</p>` + (list.length
    ? list.map((o) => `<button type="button" class="bell-i" data-offer="${o.id}"><b>${esc(offerTitle(o))}</b><span>${esc([o.position, o.league, o.country].filter(Boolean).join(" · ") || "Offer")} · ${fmtDate(o.created_at)}</span></button>`).join("")
    : `<p class="bell-e">Nothing to fill in.</p>`));
}
$("#bell").addEventListener("click", (e) => { e.stopPropagation(); const p = $("#bellPop"); p.hidden = !p.hidden; $("#bell").setAttribute("aria-expanded", String(!p.hidden)); });
$("#bellPop").addEventListener("click", (e) => { const x = e.target.closest("[data-tx]"); if (x) { $("#bellPop").hidden = true; txModal(state.txs.find((t) => t.id === x.dataset.tx)); return; } });
$("#bellPop").addEventListener("click", (e) => { const i = e.target.closest("[data-offer]"); if (!i) return; $("#bellPop").hidden = true; offerModal(state.offers.find((o) => o.id === i.dataset.offer)); });
document.addEventListener("click", (e) => { if (!e.target.closest(".bellw")) { $("#bellPop").hidden = true; $("#bell").setAttribute("aria-expanded", "false"); } });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") $("#bellPop").hidden = true; });

// ---------- Clubs ----------
const logoUrl = (p) => !p ? "" : /^img\//.test(p) ? p : sb.storage.from("club-logos").getPublicUrl(p).data.publicUrl;
const clubInitials = (n) => String(n || "").split(/\s+/).filter((w) => /^[A-Za-zÀ-ÿ]/.test(w)).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const contactsOf = (id) => state.kcontacts.filter((k) => k.club_id === id);
function renderClubs() {
  const cs = [...new Set(state.clubs.map((c) => c.country).filter(Boolean))].sort();
  const sel = $("#kc"), was = sel.value;
  sel.innerHTML = `<option value="">All countries</option>` + cs.map((c) => `<option ${c === was ? "selected" : ""}>${esc(c)}</option>`).join("");
  const q = $("#kq").value.trim().toLowerCase(), co = sel.value, g = $("#kg").value;
  const list = state.clubs.filter((c) => (!co || c.country === co) && (!g || c.gender === g) &&
    (!q || [c.name, c.city, c.league, c.country, ...contactsOf(c.id).map((k) => k.name)].some((v) => (v || "").toLowerCase().includes(q))));
  $("#kcount").textContent = `${list.length} of ${state.clubs.length} clubs`;
  $("#klist").innerHTML = list.length ? list.map((c) => {
    const k = contactsOf(c.id), head = k.find((x) => /head|principal/i.test(x.role || "")) || k[0];
    return `<button type="button" class="kcard" data-club="${c.id}">
      <span class="klogo">${c.logo_path ? `<img src="${esc(logoUrl(c.logo_path))}" alt="" loading="lazy">` : `<i>${esc(clubInitials(c.name))}</i>`}</span>
      <span class="kbody"><b>${esc(c.name)}</b><span class="muted small">${esc([c.league, c.city || c.country].filter(Boolean).join(" · "))}${c.gender === "Women" ? " · Women" : ""}</span>
      <span class="small kstaff">${head ? `${esc(head.name)}${head.role ? ` <span class="muted">· ${esc(head.role)}</span>` : ""}` : `<span class="muted">No staff yet</span>`}${k.length > 1 ? ` <span class="muted">+${k.length - 1}</span>` : ""}</span></span>
    </button>`;
  }).join("") : `<p class="empty">${state.clubs.length ? "No clubs match." : "No clubs yet."}</p>`;
}
["#kq", "#kc", "#kg"].forEach((s) => $(s).addEventListener("input", renderClubs));
$("#addClub").onclick = () => clubModal(null);
$("#klist").addEventListener("click", (e) => { const c = e.target.closest("[data-club]"); if (c) clubModal(state.clubs.find((x) => x.id === c.dataset.club)); });
function clubModal(c) {
  const isNew = !c;
  c = c || {};
  const ks = isNew ? [] : contactsOf(c.id);
  const f = (name, label, type = "text", extra = "") => `<div><label>${label}</label><input name="${name}" type="${type}" ${extra} value="${esc(c[name] || "")}"></div>`;
  const krow = (k = {}) => `<div class="krow" data-id="${esc(k.id || "")}">
      <input name="k_role" placeholder="Role (Head coach…)" value="${esc(k.role || "")}"><input name="k_name" placeholder="Name" value="${esc(k.name || "")}">
      <input name="k_phone" placeholder="Phone" value="${esc(k.phone || "")}"><input name="k_email" type="email" placeholder="Email" value="${esc(k.email || "")}">
      <button type="button" class="krm" aria-label="Remove this person">×</button></div>`;
  const offers = isNew ? [] : state.offers.filter((o) => o.club_id === c.id);
  const m = openModal(`
    <span class="eyebrow">Clubs</span>
    <div class="khead"><label class="klogo klogo-lg" title="Change the logo">${c.logo_path ? `<img src="${esc(logoUrl(c.logo_path))}" alt="">` : `<i>${esc(clubInitials(c.name) || "+")}</i>`}<input type="file" accept="image/*" id="klogoF" hidden></label>
      <div><h2>${isNew ? "New club" : esc(c.name)}</h2><p class="muted small">Click the logo to add or change it.</p></div></div>
    <form id="clubF" class="grid">
      <div class="span-2"><label>Club name</label><input name="name" required value="${esc(c.name || "")}"></div>
      ${f("country", "Country", "text", 'list="kcList" autocomplete="off"')}${f("league", "League")}
      ${f("city", "City")}
      <div><label>Team</label><select name="gender"><option value="">—</option>${["Men", "Women"].map((x) => `<option ${c.gender === x ? "selected" : ""}>${x}</option>`).join("")}</select></div>
      ${f("website", "Website", "url")}
      <div class="span-2"><label>Notes</label><textarea name="notes">${esc(c.notes || "")}</textarea></div>
      <div class="span-2"><label>Coaches &amp; staff</label><div id="krows">${ks.map(krow).join("")}</div>
        <button type="button" class="btn btn-ghost btn-sm" id="kadd">+ Add person</button></div>
      ${offers.length ? `<div class="span-2"><label>Offers from this club</label><div class="muted small">${offers.map((o) => `${esc(offerTitle(o))} · ${esc(o.status)}`).join("<br>")}</div></div>` : ""}
      <div class="span-2 form-actions"><button class="btn btn-orange" type="submit">${isNew ? "Add club" : "Save changes"}</button></div>
    </form>
    <datalist id="kcList">${[...new Set(state.clubs.map((x) => x.country).filter(Boolean))].map((x) => `<option value="${esc(x)}">`).join("")}</datalist>`);
  let file = null;
  $("#klogoF", m).addEventListener("change", (e) => {
    file = e.target.files[0]; if (!file) return;
    const box = e.target.closest(".klogo"); box.querySelector("img, i")?.remove();
    const im = document.createElement("img"); im.src = URL.createObjectURL(file); im.alt = ""; box.prepend(im);
  });
  $("#kadd", m).onclick = () => { $("#krows", m).insertAdjacentHTML("beforeend", krow()); $("#krows", m).lastElementChild.querySelector('[name="k_role"]').focus(); };
  $("#krows", m).addEventListener("click", (e) => { const r = e.target.closest(".krm"); if (r) r.closest(".krow").remove(); });
  $("#clubF", m).addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = formData(e.target), btn = e.target.querySelector("button[type=submit]");
    busy(btn, true);
    try {
      const row = { name: d.name.trim(), country: d.country.trim() || null, league: d.league.trim() || null, city: d.city.trim() || null,
        gender: d.gender || null, website: d.website.trim() || null, notes: d.notes.trim() || null, updated_at: new Date().toISOString() };
      const res = isNew ? await sb.from("clubs").insert(row).select().single() : await sb.from("clubs").update(row).eq("id", c.id).select().single();
      if (res.error) throw res.error;
      const id = res.data.id;
      if (file) {
        const path = `${id}/${Date.now()}.${(file.name.split(".").pop() || "png").toLowerCase()}`;
        const up = await sb.storage.from("club-logos").upload(path, file, { upsert: true, contentType: file.type });
        if (up.error) throw up.error;
        const r2 = await sb.from("clubs").update({ logo_path: path }).eq("id", id); if (r2.error) throw r2.error;
      }
      const rows = $$(".krow", m).map((r, i) => ({ id: r.dataset.id || undefined, club_id: id, sort: i,
        role: r.querySelector('[name="k_role"]').value.trim() || null, name: r.querySelector('[name="k_name"]').value.trim(),
        phone: r.querySelector('[name="k_phone"]').value.trim() || null, email: r.querySelector('[name="k_email"]').value.trim() || null })).filter((r) => r.name);
      const keep = new Set(rows.map((r) => r.id).filter(Boolean)), gone = ks.filter((k) => !keep.has(k.id)).map((k) => k.id);
      if (gone.length) { const r3 = await sb.from("club_contacts").delete().in("id", gone); if (r3.error) throw r3.error; }
      for (const r of rows) { const { id: rid, ...v } = r; const r4 = rid ? await sb.from("club_contacts").update(v).eq("id", rid) : await sb.from("club_contacts").insert(v); if (r4.error) throw r4.error; }
      closeModal(); toast(isNew ? "Club added." : "Club saved."); loadAll();
    } catch (err) { busy(btn, false); toast(err.message, "err"); }
  });
}


// ---------- Strategy (wish board) ----------
const STAGES = { wishlist: "Wishlist", contacted: "Contacted", talking: "Talking", won: "Won", parked: "Parked" };
const MARKETS = ["Portugal", "Ireland", "Germany", "Ukraine", "USA"];
const prio = (n) => `<span class="prio" role="img" aria-label="Priority ${n} of 3">${[1, 2, 3].map((i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</span>`;
const TILT = [-1.6, 1.2, -0.6, 1.8, -1.1, 0.7];
function renderBoard() {
  const sel = $("#smk"), was = sel.value;
  const mk = [...new Set([...MARKETS, ...state.targets.map((t) => t.market).filter(Boolean)])];
  sel.innerHTML = `<option value="">All markets</option>` + mk.map((m) => `<option ${m === was ? "selected" : ""}>${esc(m)}</option>`).join("");
  const list = state.targets.filter((t) => !sel.value || t.market === sel.value);
  const pin = (t, i) => `<button type="button" class="pin ${t.kind} ${t.stage}" data-target="${t.id}" style="transform:rotate(${TILT[i % 6]}deg)">
      <span class="pin-top"><span class="muted small">${esc(t.market || "")}</span>${prio(t.priority)}</span>
      <b>${esc(t.name)}</b>${t.detail ? `<span class="muted small">${esc(t.detail)}</span>` : ""}
      ${t.note ? `<span class="pin-note">${esc(t.note)}</span>` : ""}
      <span class="stamp ${t.stage}">${STAGES[t.stage]}</span></button>`;
  const col = (kind, title) => {
    const l = list.filter((t) => t.kind === kind);
    return `<div><h4>${title} <small>${l.length} pinned</small></h4><div class="notes">${l.map(pin).join("")}
      <button type="button" class="pin pin-add" data-add="${kind}">+ Pin a ${kind}</button></div></div>`;
  };
  $("#board").innerHTML = col("player", "Players I want") + col("club", "Clubs to approach") +
    `<div class="legend"><span><i class="lg-player"></i>Player</span><span><i class="lg-club"></i>Club</span><span>Red squares: priority</span></div>`;
}
$("#smk").addEventListener("input", renderBoard);
$("#addTarget").onclick = () => targetModal(null, "player");
$("#board").addEventListener("click", (e) => {
  const a = e.target.closest("[data-add]"); if (a) return targetModal(null, a.dataset.add);
  const p = e.target.closest("[data-target]"); if (p) targetModal(state.targets.find((t) => t.id === p.dataset.target));
});
function targetModal(t, kind) {
  const isNew = !t; t = t || { kind, stage: "wishlist", priority: 2 };
  const m = openModal(`
    <span class="eyebrow">Strategy</span><h2>${isNew ? "Pin a target" : esc(t.name)}</h2>
    <form id="tgF" class="grid">
      <div><label>Type</label><select name="kind">${["player", "club"].map((k) => `<option value="${k}" ${t.kind === k ? "selected" : ""}>${k === "player" ? "Player" : "Club"}</option>`).join("")}</select></div>
      <div><label>Market</label><input name="market" list="tgMk" autocomplete="off" value="${esc(t.market || "")}"></div>
      <div class="span-2"><label>Name</label><input name="name" required list="tgClubs" autocomplete="off" value="${esc(t.name || "")}"></div>
      <div class="span-2"><label>Details</label><input name="detail" placeholder="Position, height, league, Instagram…" value="${esc(t.detail || "")}"></div>
      <div><label>Stage</label><select name="stage">${Object.entries(STAGES).map(([k, v]) => `<option value="${k}" ${t.stage === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>
      <div><label>Priority</label><select name="priority">${[[3, "High"], [2, "Medium"], [1, "Low"]].map(([k, v]) => `<option value="${k}" ${+t.priority === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>
      <div class="span-2"><label>Note</label><textarea name="note" placeholder="Why this target, what is next">${esc(t.note || "")}</textarea></div>
      ${!isNew && t.kind === "player" ? `<div class="span-2 tg-sign"><div><b>Signed with us?</b><span class="muted small">Create his player profile. He leaves the board and goes to Players, hidden from coaches until you make him visible.</span></div><button class="btn btn-orange btn-sm" type="button" id="tgSign">Sign up this player</button></div>` : ""}
      <div class="span-2 form-actions">${isNew ? "" : `<button class="btn btn-ghost" type="button" id="tgDel">Remove from board</button>`}<button class="btn btn-orange" type="submit">${isNew ? "Pin it" : "Save changes"}</button></div>
    </form>
    <datalist id="tgMk">${MARKETS.map((x) => `<option value="${x}">`).join("")}</datalist>
    <datalist id="tgClubs">${state.clubs.map((c) => `<option value="${esc(c.name)}">`).join("")}</datalist>`);
  const name = $('[name="name"]', m), kindSel = $('[name="kind"]', m);
  const syncList = () => name.setAttribute("list", kindSel.value === "club" ? "tgClubs" : "");
  kindSel.addEventListener("change", syncList); syncList();
  name.addEventListener("change", () => {
    if (kindSel.value !== "club") return;
    const c = state.clubs.find((x) => x.name === name.value); if (!c) return;
    const f = (n, v) => { const el = $(`[name="${n}"]`, m); if (!el.value && v) el.value = v; };
    f("market", c.country); f("detail", [c.league, c.city].filter(Boolean).join(" · "));
  });
  $("#tgSign", m)?.addEventListener("click", () => {
    playerModal({ full_name: t.name }, {
      hidden: true, savedMsg: `${t.name} is now in Players.`,
      onSaved: async () => { const r = await sb.from("strategy_targets").delete().eq("id", t.id); if (r.error) toast("Player saved, but the card stayed on the board: " + r.error.message, "err"); },
    });
  });
  $("#tgDel", m)?.addEventListener("click", async (e) => {
    if (!confirm(`Remove ${t.name} from the board?`)) return;
    busy(e.target, true);
    const r = await sb.from("strategy_targets").delete().eq("id", t.id);
    if (r.error) { busy(e.target, false); return toast(r.error.message, "err"); }
    closeModal(); toast("Removed from the board."); loadAll();
  });
  $("#tgF", m).addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = formData(e.target), btn = e.target.querySelector("button[type=submit]");
    busy(btn, true);
    const club = d.kind === "club" ? state.clubs.find((c) => c.name === d.name.trim()) : null;
    const row = { kind: d.kind, name: d.name.trim(), market: d.market.trim() || null, detail: d.detail.trim() || null, stage: d.stage,
      priority: +d.priority, note: d.note.trim() || null, club_id: club?.id ?? null, updated_at: new Date().toISOString() };
    const r = isNew ? await sb.from("strategy_targets").insert(row) : await sb.from("strategy_targets").update(row).eq("id", t.id);
    if (r.error) { busy(btn, false); return toast(r.error.message, "err"); }
    closeModal(); toast(isNew ? "Pinned to the board." : "Saved."); loadAll();
  });
}


// ---------- Approvals: draft board ----------
const TIERS = [["t1", "Tier 1", "High level"], ["t2", "Tier 2", "Solid pro"], ["t3", "Tier 3", "Rotation"], ["t4", "Tier 4", "Project"], ["reject", "Reject", "Not for us"]];
const DPOS = ["PG", "SG", "SF", "PF", "C"];
const NOCLUB = /^(n\/?a|none|free( agent)?|unsigned|no (team|club)|-|\.)$/i;
const draftLinks = (r) => String(r.links || "").split(/\s+/).filter((u) => /^https:\/\//.test(u));
const draftExp = (r) => [r.club, r.league].map((x) => String(x || "").replace(/^n\/a\s*-\s*/i, "").trim()).filter((x) => x && !NOCLUB.test(x)).join(" · ");
const draftPool = () => {
  const out = state.requests.filter((r) => r.kind === "player" && r.status === "pending");
  for (const p of waitingProfiles()) {
    const r = state.requests.find((x) => x.kind === "player" && x.status === "approved" && (x.player_id || x.user_id) === p.id);
    if (!r) continue;
    r._p = p;
    Object.assign(r, { full_name: p.full_name, position: p.position, club: p.current_club, league: p.league, date_of_birth: p.date_of_birth || r.date_of_birth, height_cm: p.height_cm || r.height_cm, media_photo_path: p.photo_path || r.media_photo_path });
    out.push(r);
  }
  return out;
};
function renderDraft() {
  const pool = draftPool();
  const strip = (r) => {
    const link = draftLinks(r)[0], exp = draftExp(r);
    return `<div class="dstrip" role="button" tabindex="0" draggable="true" data-dreq="${r.id}" aria-label="${esc(r.full_name)}, open">
      <span class="dph">${r.media_photo_path ? `<img alt="" data-dphoto="${esc(r.media_photo_path)}" draggable="false">` : `<i>${esc(initials(r.full_name))}</i>`}</span><span class="dtx">
      <span class="dl1"><b>${esc(r.full_name)}</b>${link ? `<a href="${esc(link)}" target="_blank" rel="noopener" draggable="false" aria-label="Open link for ${esc(r.full_name)}">↗</a>` : ""}</span>
      <span class="dl2">${esc([r.position, r.date_of_birth ? age(r.date_of_birth) + " y" : "", r.height_cm ? r.height_cm + " cm" : ""].filter(Boolean).join(" · "))}</span>
      ${exp ? `<span class="dl3">${esc(exp)}</span>` : ""}</span></div>`;
  };
  const cell = (t, pos) => {
    const l = pool.filter((r) => r.tier).filter((r) => (r.tier || "") === t && (r.position || "") === pos);
    return `<div class="dcell" data-tier="${t}" data-pos="${pos}">${l.map(strip).join("")}</div>`;
  };
  const rated = pool.filter((r) => r.tier), toRate = pool.filter((r) => !r.tier && (r._p || r.on_board));
  $("#avNBoard").textContent = (rated.length + toRate.length) || "";
  $("#dtray").hidden = !toRate.length;
  $("#dtray").innerHTML = `<div class="dtray-h"><b>Needs a tier</b><span class="muted small">${toRate.length} to rate. Drag each one onto the board, or click it.</span></div>
    <div class="dtray-list dcell" data-tier="" data-pos="">${toRate.map(strip).join("")}</div>`;
  const noPos = rated.filter((r) => !r.position);
  $("#draft").innerHTML = `<div class="dhead dcorner">Tier</div>${DPOS.map((p) => `<div class="dhead">${p}</div>`).join("")}` +
    TIERS.map(([t, name, sub]) => `<div class="dtier ${t}"><b>${name}</b><span>${sub}</span></div>${DPOS.map((p) => cell(t, p)).join("")}`).join("") +
    (!rated.length && !toRate.length ? `<div class="dnopos"><span class="muted small">Nobody on the board yet. Rate a player in Requests to send him here.</span></div>` : "") +
    (noPos.length ? `<div class="dnopos"><span class="muted small">No position yet:</span> ${noPos.map(strip).join("")}</div>` : "");
}
let dragId = null;
$("#draftArea").addEventListener("dragstart", (e) => { const s = e.target.closest("[data-dreq]"); if (!s) return; dragId = s.dataset.dreq; e.dataTransfer.effectAllowed = "move"; s.classList.add("dragging"); });
$("#draftArea").addEventListener("dragend", (e) => { e.target.closest?.("[data-dreq]")?.classList.remove("dragging"); $$("#draftArea .dcell.over").forEach((c) => c.classList.remove("over")); });
$("#draftArea").addEventListener("dragover", (e) => { const c = e.target.closest(".dcell"); if (!c || !dragId) return; e.preventDefault(); $$("#draftArea .dcell.over").forEach((x) => x !== c && x.classList.remove("over")); c.classList.add("over"); });
$("#draftArea").addEventListener("drop", async (e) => {
  const c = e.target.closest(".dcell"); if (!c || !dragId) return; e.preventDefault();
  const id = dragId; dragId = null; c.classList.remove("over");
  const cur = state.requests.find((x) => x.id === id);
  await setDraft(id, { tier: c.dataset.tier || null, position: c.dataset.pos || cur?.position || null });
});
const DPHOTO = new Map();
function loadDraftPhotos() {
  $$("[data-dphoto]").forEach(async (img) => {
    const k = img.dataset.dphoto; if (img.getAttribute("src")) return;
    if (!DPHOTO.has(k)) DPHOTO.set(k, signedUrl(k, 3600));
    const u = await DPHOTO.get(k); if (u) img.src = u;
  });
}
["#draft", "#dtray"].forEach((q) => new MutationObserver(loadDraftPhotos).observe($(q), { childList: true }));
$("#draftArea").addEventListener("click", (e) => { if (e.target.closest("a")) return; const s = e.target.closest("[data-dreq]"); if (s) draftModal(state.requests.find((r) => r.id === s.dataset.dreq)); });
$("#draftArea").addEventListener("keydown", (e) => { if (e.key !== "Enter" && e.key !== " ") return; const s = e.target.closest("[data-dreq]"); if (!s || e.target.closest("a")) return; e.preventDefault(); draftModal(state.requests.find((r) => r.id === s.dataset.dreq)); });
async function setDraft(id, v) {
  const r = state.requests.find((x) => x.id === id); if (!r) return;
  const old = { tier: r.tier, position: r.position }; Object.assign(r, v); renderDraft();
  const res = await sb.from("access_requests").update(v).eq("id", id);
  let err = res.error;
  if (!err && r._p && "position" in v && v.position !== r._p.position) {
    const pr = await sb.from("players").update({ position: v.position }).eq("id", r._p.id);
    if (pr.error) err = pr.error; else r._p.position = v.position;
  }
  if (err) { Object.assign(r, old); renderDraft(); toast(err.message, "err"); }
}
function draftModal(r) {
  if (!r) return;
  const links = draftLinks(r), exp = draftExp(r);
  const m = openModal(`
    <span class="eyebrow">Draft board</span><h2>${esc(r.full_name)}</h2>
    <p class="muted small">${esc([r.position, r.date_of_birth ? `${age(r.date_of_birth)} years` : "", r.height_cm ? `${r.height_cm} cm (${cmToFeet(r.height_cm)})` : "", r.weight_kg ? `${r.weight_kg} kg` : "", r.country].filter(Boolean).join(" · "))}</p>
    ${exp ? `<p class="small"><b>Experience:</b> ${esc(exp)}</p>` : ""}
    ${r.availability || r.salary_band != null ? `<p class="small muted">${esc([r.availability, r.salary_band != null ? "Expects " + salaryLabel(r.salary_band) : ""].filter(Boolean).join(" · "))}</p>` : ""}
    ${r.message ? `<p class="small">${esc(r.message)}</p>` : ""}
    ${links.length ? `<div class="dlinks">${links.map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(/eurobasket/.test(u) ? "Eurobasket" : /youtu/.test(u) ? "Video" : new URL(u).hostname)}</a>`).join("")}</div>` : ""}
    <form id="drF" class="grid">
      <div><label>Tier</label><select name="tier">${TIERS.map(([t, n, s]) => `<option value="${t}" ${(r.tier || "") === t ? "selected" : ""}>${n}${t ? " · " + s : ""}</option>`).join("")}</select></div>
      <div><label>Position</label><select name="position"><option value="">—</option>${DPOS.map((p) => `<option ${r.position === p ? "selected" : ""}>${p}</option>`).join("")}</select></div>
      <div class="span-2"><label>Scouting note</label><textarea name="scout_note" rows="3" placeholder="Only you see this">${esc(r.scout_note || "")}</textarea></div>
      <div class="span-2 form-actions"><button class="btn btn-ghost" type="submit">Save</button><button class="btn btn-orange" type="button" id="drAdd">Accept player</button></div>
      <p class="span-2 muted small">Accept adds him to Players and shows him to coaches in the Coach view.</p>
    </form>`);
  $("#drF", m).addEventListener("submit", async (e) => {
    e.preventDefault(); const d = formData(e.target), btn = e.target.querySelector("button[type=submit]"); busy(btn, true);
    const v = { tier: d.tier || null, position: d.position || null, scout_note: d.scout_note.trim() || null };
    const res = await sb.from("access_requests").update(v).eq("id", r.id);
    if (res.error) { busy(btn, false); return toast(res.error.message, "err"); }
    if (r._p && v.position !== r._p.position) {
      const pr = await sb.from("players").update({ position: v.position }).eq("id", r._p.id);
      if (pr.error) { busy(btn, false); return toast(pr.error.message, "err"); }
      r._p.position = v.position;
    }
    Object.assign(r, v); closeModal(); renderDraft(); toast("Saved.");
  });
  $("#drAdd", m).onclick = async (e) => {
    const b = e.target; busy(b, true, "…");
    try {
      const res = r._p ? { playerId: r._p.id } : await callFn("review-request", { id: r.id, action: "approve" });
      const a = await sb.from("access_requests").update({ accepted_at: new Date().toISOString() }).eq("id", r.id); if (a.error) throw a.error;
      closeModal(); toast(`${r.full_name} accepted: he is in Players, hidden. Show him to coaches once his profile is complete.`); loadAll();
    } catch (err) { busy(b, false); toast(err.message, "err"); }
  };
}


// Approvals: Requests | Draft board switch (tap the pill or swipe).
function setAV(v) {
  $$(".av-switch [data-av]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.av === v)));
  $(".av-switch").dataset.on = v;
  $$("[data-avview]").forEach((x) => { const on = x.dataset.avview === v; x.hidden = !on; if (on) { x.classList.remove("av-in-l", "av-in-r"); void x.offsetWidth; x.classList.add(v === "board" ? "av-in-r" : "av-in-l"); } });
}
$$(".av-switch [data-av]").forEach((b) => b.addEventListener("click", () => setAV(b.dataset.av)));
let avX = null, avY = null;
$("#avTrack").addEventListener("touchstart", (e) => { if (e.target.closest(".draft-wrap, .dstrip, input, select, textarea")) { avX = null; return; } avX = e.touches[0].clientX; avY = e.touches[0].clientY; }, { passive: true });
$("#avTrack").addEventListener("touchend", (e) => {
  if (avX == null) return; const dx = e.changedTouches[0].clientX - avX, dy = e.changedTouches[0].clientY - avY; avX = null;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) setAV(dx < 0 ? "board" : "list");
}, { passive: true });
