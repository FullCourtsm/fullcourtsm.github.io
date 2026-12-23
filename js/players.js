// Coach Portal: filters, "I'm interested", shortlist, "Send me the info & call me" (PDFs by email), my requests, offers.
import { placeFields, wirePlaces, placeValues } from "./places.js?v=202612231110";
import { $, sb, esc, toast, busy, requireRole, signOut, openModal, closeModal, formData, money, fmtDate, age, callFn, embedUrl, signedUrl, statsLabel, withChosenStats } from "./app.js";
import { photoUrls, availableLabel } from "./player-view.js?v=202612231110";
import { flag } from "./flags.js";
import { progress, glide, searchExpand, skCards, handoff } from "./motion.js?v=1";
import { enhancePhone, phoneValue } from "./dial.js?v=1";

// ?view = "Coach view": the admin sees the portal exactly as a coach does, read-only (nothing is saved or sent).
const PREVIEW = new URLSearchParams(location.search).has("view");
const { session } = await requireRole(PREVIEW ? "admin" : "coach");
$("#out").onclick = signOut;
if (PREVIEW) {
  document.title = "Coach view | Full Court Sports Management";
  const bar = document.createElement("div"); bar.className = "preview-bar";
  bar.innerHTML = `<b>Coach view</b> · You see the portal as a coach sees it. Read-only: the shortlist works on this page only, nothing is saved or emailed. <a href="dashboard.html">Back to dashboard</a>`;
  document.body.prepend(bar);
  $("#out").hidden = true;
}
const uid = session.user.id;

const L = { PG: "Point Guard", SG: "Shooting Guard", SF: "Small Forward", PF: "Power Forward", C: "Center" };
const ORD = ["PG", "SG", "SF", "PF", "C"];
const FDEF = { q: "", pos: "ALL", minH: 0, minP: 0, nat: "ALL", eu: "ALL", av: "ALL", bud: 0 };
// Budget filter: the server returns which players fit; the expected salary itself is never sent to coaches.
const budgetCache = new Map();
async function budgetIds(max) {
  if (!budgetCache.has(max)) { const { data, error } = await sb.rpc("coach_budget_player_ids", { max_eur: max }); if (error) throw error; budgetCache.set(max, new Set(data || [])); }
  return budgetCache.get(max);
}
const S = { players: [], videos: [], photos: {}, short: [], reqs: [], offers: [], coach: null, open: null, F: { ...FDEF } };
const num = (v) => (v === "" || v == null || isNaN(+v)) ? null : +v;
const f1 = (v) => num(v) == null ? "—" : (+v).toFixed(1);
const feet = (cm) => { const n = num(cm); if (!n) return ""; const i = Math.round(n / 2.54); return `${Math.floor(i / 12)}’${i % 12}”`; };
// Past teams: one per line, "season · club · league" (club and league also accepted alone); shown as "Club (League)" with the season
const pastTeams = (p) => {
  const rows = String(p.past_teams || "").split(/\n+/).map((l) => l.split(/\s*[·|]\s*/).map((x) => x.trim()).filter(Boolean)).filter((r) => r.length);
  if (!rows.length) return "";
  const li = rows.map((r) => { const [a, b, c] = /\d{4}/.test(r[0]) && r.length > 1 ? r : [null, ...r];
    return `<li><span class="pt-club"><b>${esc(b || "")}</b>${c ? ` (${esc(c)})` : ""}</span>${a ? `<span class="pt-yr">${esc(a)}</span>` : ""}</li>`; }).join("");
  return `<section class="box"><h2>Past teams</h2><ul class="pt">${li}</ul></section>`;
};
const hgt = (cm) => num(cm) ? `${cm} cm · ${feet(cm)}` : "";
const ini = (n) => String(n || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase();
const fd = (d) => d ? new Date(String(d).slice(0, 10) + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
const avOf = (p) => (availableLabel(p.available_from) || "").replace(/^Available /, "");
const avKey = (p) => p.available_from || "";
function ptoast(m) { const t = document.createElement("div"); t.className = "pt"; t.setAttribute("role", "status"); t.textContent = m; $("#ptoast").replaceChildren(t); setTimeout(() => t.remove(), 2400); }

// ---------- requests ----------
const STE = { new: ["Requested", "#f8ecd2", "#8a5a12"], mail: ["Profiles emailed", "#f3e6c8", "#6b4a10"], contacted: ["We called you", "#dcf1e6", "#17663f"], closed: ["Closed", "#eceae5", "#5d5a52"] };
const stOf = (r) => r.status === "closed" ? "closed" : r.status === "contacted" ? "contacted" : r.emailed_at ? "mail" : "new";
const stPill = (r) => { const [t, b, c] = STE[stOf(r)]; return `<span class="st" style="background:${b};color:${c}">${t}</span>`; };
const stLine = (r) => { const k = stOf(r); return k === "closed" ? "Closed " + fd(r.status_at) : k === "contacted" ? "Called " + fd(r.status_at) : (k === "mail" ? "Emailed " + fd(r.emailed_at) : "Requested " + fd(r.created_at)) + (r.call_by ? " · call by " + fd(r.call_by) : ""); };
// Latest request per player; a closed one lets the coach ask again.
const lastReqs = () => { const m = new Map(); [...S.reqs].sort((a, b) => a.created_at.localeCompare(b.created_at)).forEach((r) => m.set(r.player_id, r)); return [...m.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)); };
const reqOf = (id) => lastReqs().find((r) => r.player_id === id);
const asked = (id) => { const r = reqOf(id); return !!r && r.status !== "closed"; };
const inShort = (id) => S.short.includes(id);

const pic = (p) => { const u = S.photos[p.photo_path]; return u ? `<img src="${esc(u)}" alt="" loading="lazy">` : esc(ini(p.full_name)); };
const pool = () => S.players;

function filters() {
  const F = S.F;
  const nats = [...new Set(pool().map((p) => p.nationality).filter(Boolean))].sort();
  const avs = [...new Set(pool().map(avKey).filter(Boolean))].sort((a, b) => (a === "now" ? -1 : b === "now" ? 1 : a < b ? -1 : 1));
  const G = [
    ["minH", "Minimum height", [[0, "Any"], [185, "185 cm · 6’1” +"], [190, "190 cm · 6’3” +"], [195, "195 cm · 6’5” +"], [200, "200 cm · 6’7” +"], [205, "205 cm · 6’9” +"], [210, "210 cm · 6’11” +"]]],
    ["minP", "Points per game", [[0, "Any"], [10, "10+"], [15, "15+"], [18, "18+"], [20, "20+"]]],
    ["nat", "Nationality", [["ALL", "Any"], ...nats.map((n) => [n, n])]],
    ["eu", "Passport", [["ALL", "Any"], ["EU", "EU passport"], ["NON", "Non-EU"]]],
    ["av", "Available from", [["ALL", "Any"], ...avs.map((v) => [v, availableLabel(v).replace(/^Available /, "")])]],
    ["bud", "Salary budget (net/month)", [[0, "Any"], [250, "Up to 250 €"], [500, "Up to 500 €"], ...[1000, 1500, 2000, 2500, 3000, 3500, 4000].map((v) => [v, `Up to ${v.toLocaleString("en-GB")} €`])]],
  ];
  $("#posp").innerHTML = [["ALL", "All"], ...ORD.map((p) => [p, p])].map(([v, t]) => `<button type="button" data-pos="${v}" aria-pressed="${F.pos === v}" title="${v === "ALL" ? "All positions" : L[v]}">${t}</button>`).join("");
  if ($("#cq").value !== F.q) $("#cq").value = F.q;
  $("#filters").innerHTML = G.map(([k, l, o]) => `<label class="fsel${String(F[k]) !== String(o[0][0]) ? " on" : ""}"><span class="lbl">${l}</span><select data-k="${k}" aria-label="${l}">${o.map(([v, t]) => `<option value="${esc(v)}"${String(F[k]) === String(v) ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`).join("");
}

function list() {
  const F = S.F;
  const q = F.q.trim().toLowerCase();
  const s = pool().filter((p) => (!q || [p.full_name, p.current_club, p.league, p.nationality, p.club_country].join(" ").toLowerCase().includes(q)) && (F.pos === "ALL" || p.position === F.pos || p.secondary_position === F.pos) &&
      (num(p.height_cm) || 0) >= F.minH && (num(p.ppg) || 0) >= F.minP &&
      (F.nat === "ALL" || p.nationality === F.nat) &&
      (F.eu === "ALL" || (F.eu === "EU") === (p.passport_eu === true)) &&
      (F.av === "ALL" || avKey(p) === F.av) &&
      (!F.bud || S.budget?.has(p.id)))
    .sort((a, b) => (a.full_name || "").localeCompare(b.full_name || "", "en", { sensitivity: "base" }));
  $("#cnt").textContent = s.length; $("#cntt").textContent = "of " + pool().length + " players match";
  $("#grid").innerHTML = s.length ? s.map((p) => `<div class="card"><button class="copen" type="button" data-open="${esc(p.id)}" aria-label="Open ${esc(p.full_name)}"><div class="img">${pic(p)}${p.position ? `<span class="pos">${esc(p.position)}</span>` : ""}</div><div class="cap">${avOf(p) ? `<span class="av">Available ${esc(avOf(p))}</span>` : p.passport_eu ? '<span class="av eu">EU passport</span>' : ""}<div class="nm">${esc(p.full_name)}</div><div class="sb">${flag(p.nationality)}${esc([p.nationality, num(p.height_cm) ? `${feet(p.height_cm)} (${Math.round(num(p.height_cm))} cm)` : ""].filter(Boolean).join(" · ") || "—")}</div></div></button>${asked(p.id) ? '<div class="pick done">Requested</div>' : `<button class="pick${inShort(p.id) ? " on" : ""}" type="button" data-short="${esc(p.id)}" aria-pressed="${inShort(p.id)}">${inShort(p.id) ? "✓ Interested" : "I’m interested"}</button>`}</div>`).join("")
    : '<div class="empty" style="grid-column:1/-1">No players match all filters yet. Try lowering the height, points or budget.</div>';
  const sl = S.short.map((id) => S.players.find((y) => y.id === id)).filter(Boolean);
  $("#sc").textContent = sl.length; $("#scb").textContent = sl.length; $("#getPdf").disabled = !sl.length;
  $("#short").innerHTML = sl.length ? sl.map((p) => `<div class="sl"><button class="rq" style="border:0;padding:0" type="button" data-open="${esc(p.id)}"><span><b>${esc(p.full_name)}</b><br><small>${esc([L[p.position] || "", num(p.height_cm) ? feet(p.height_cm) : ""].filter(Boolean).join(" · "))}</small></span></button><button class="x" type="button" data-short="${esc(p.id)}" aria-label="Remove ${esc(p.full_name)}">✕</button></div>`).join("")
    : '<p class="hint">Open a player and tap “I’m interested” to add them here.</p>';
  const r = lastReqs(); $("#rc").textContent = r.length;
  $("#reqs").innerHTML = r.length ? r.map((x) => { const p = S.players.find((y) => y.id === x.player_id) || { full_name: "Player" }; return `<button class="rq" type="button" data-open="${esc(x.player_id)}"><span><b>${esc(p.full_name)}</b><br><small>${esc([L[p.position] || "", stLine(x)].filter(Boolean).join(" · "))}</small></span>${stPill(x)}</button>`; }).join("")
    : '<p class="hint">Nothing requested yet. Add players to your shortlist and tap “Send me the info &amp; call me”.</p>';
  if ($("#oc")) $("#oc").textContent = S.offers.length;
  if ($("#offers")) $("#offers").innerHTML = S.offers.length ? S.offers.map((o) => `<div class="rq" style="cursor:default"><span><b>${esc(o.players?.full_name ?? "Player")}</b><br><small>${esc([o.club, o.salary != null ? money(o.salary, o.currency) + "/" + (o.salary_period || "month") : "", fmtDate(o.created_at)].filter(Boolean).join(" · "))}</small></span><span class="pill pill-${esc(o.status.replace(" ", "-"))}">${esc(o.status)}</span></div>`).join("")
    : '<p class="hint">No offers yet. Open a player and tap “Make an offer”.</p>';
}

async function page() {
  const p = S.players.find((x) => x.id === S.open);
  if (!p) { S.open = null; return show(); }
  const a = age(p.date_of_birth), t = (l, v, h) => `<div class="tile${h ? " hot" : ""}"><span class="l">${l}</span><span class="v">${v}</span></div>`;
  const row = (k, v) => v != null && v !== "" && v !== "—" ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : "";
  const vids = S.videos.filter((v) => v.player_id === p.id);
  const ups = await Promise.all(vids.map((v) => v.kind === "upload" ? signedUrl(v.storage_path) : null));
  const r = reqOf(p.id);
  $("#page").innerHTML = `<div class="pp">
   <button class="btn btn-light back" type="button" data-back>← Back to players</button>
   <div class="hero2"><div class="photo">${pic(p)}</div>
    <div class="head"><div class="kick">Full Court <i>·</i> Player profile</div><h1>${esc(p.full_name)}</h1>
     <div class="m">${flag(p.nationality)}${esc([L[p.position] || p.position, p.secondary_position ? "also " + p.secondary_position : "", p.nationality, a ? a + " yrs" : ""].filter(Boolean).join(" · "))}</div>
     <div class="badges">${p.position ? `<span class="bdg b">${esc(p.position)}</span>` : ""}${avOf(p) ? `<span class="bdg b">Available ${esc(avOf(p))}</span>` : ""}${p.passport_eu ? '<span class="bdg">EU passport</span>' : ""}${p.availability ? `<span class="bdg">${esc(p.availability)}</span>` : ""}${p.league ? `<span class="bdg">${esc(p.league)}</span>` : ""}</div>
     ${asked(p.id) ? `<div class="done2">${esc(STE[stOf(r)][0])}<small style="font-weight:500">${esc(stLine(r))}</small></div>`
      : inShort(p.id) ? `<div style="display:grid;gap:8px"><div class="done2">✓ On your shortlist</div><button class="cta" type="button" data-goshort>Go to my shortlist (${S.short.length}) →</button><button class="cta2" type="button" data-short="${esc(p.id)}">Remove from shortlist</button></div>`
      : `<button class="cta" type="button" data-short="${esc(p.id)}">I’m interested</button>`}
     <button class="cta2" type="button" data-offer="${esc(p.id)}">Make an offer</button></div></div>
   <div class="tiles">${t("PPG", f1(p.ppg), 1)}${t("RPG", f1(p.rpg))}${t("APG", f1(p.apg))}${t("MPG", f1(p.mpg))}${t("Games", num(p.games) ?? "—")}${t("FG %", num(p.fg_pct) != null ? p.fg_pct + "%" : "—")}${t("3PT %", num(p.three_pct) != null ? p.three_pct + "%" : "—")}</div>
   ${statsLabel(p) || /^https:\/\//i.test(p.stats_url || "") ? `<p class="hint" style="margin-top:-10px">${esc(statsLabel(p))}${/^https:\/\//i.test(p.stats_url || "") ? `${statsLabel(p) ? " · " : ""}<a href="${esc(p.stats_url)}" target="_blank" rel="noopener">Full stats &rarr;</a>` : ""}</p>` : ""}
   ${p.bio ? `<section class="box"><h2>About</h2><p style="margin:0;white-space:pre-line">${esc(p.bio)}</p></section>` : ""}
   <div class="cols">
    <section class="box"><h2>Measurements</h2><dl class="dl">${row("Height", hgt(p.height_cm))}${row("Wingspan", hgt(p.wingspan_cm))}${row("Weight", num(p.weight_kg) ? p.weight_kg + " kg" : "")}${row("Age", a)}</dl></section>
    <section class="box"><h2>Basketball</h2><dl class="dl">${row("Current team", p.current_club ? p.current_club + (p.league ? ` (${p.league})` : "") : "")}${row("Country", p.club_country)}${row("Second position", p.secondary_position ? L[p.secondary_position] || p.secondary_position : "")}</dl></section>
    <section class="box"><h2>Status</h2><dl class="dl">${row("Passport", p.passport_eu ? "EU passport" : p.passport_eu === false ? "Non-EU" : "")}${/^(portugal|pt)$/i.test(String(p.club_country || "").trim()) ? row("FPB status", p.fpb_status == null ? "" : p.fpb_status ? "Yes" : "No") : ""}${row("Nationality", [p.nationality, p.second_nationality].filter(Boolean).join(" / "))}${row("Availability", p.availability)}${row("Available from", avOf(p))}${row("Contract until", p.contract_end ? fmtDate(p.contract_end) : "")}</dl></section>
   </div>
   ${pastTeams(p)}
   ${p.career ? `<section class="box"><h2>Career</h2><p style="margin:0;white-space:pre-line">${esc(p.career)}</p></section>` : ""}
   ${["highlights", "full_game", "practice"].map((cat) => {
      const list = vids.map((v, i) => [v, i]).filter(([v]) => (v.category || "highlights") === cat);
      if (!list.length && cat !== "highlights") return "";
      const lab = { highlights: "Highlights", full_game: "Full game", practice: "Practice" }[cat];
      return `<section class="box"><h2>${{ highlights: "Highlights", full_game: "Full games", practice: "Practice / Training" }[cat]}</h2>
    ${list.length ? `<div style="display:grid;gap:8px">${list.map(([v, i], k) => v.kind === "upload" ? (ups[i] ? `<video controls preload="metadata" src="${esc(ups[i])}"></video>` : "")
      : `<a class="vid" href="${esc(v.url)}" target="_blank" rel="noopener"><span>▶ ${esc(v.title || (list.length > 1 ? lab + " " + (k + 1) : lab))}</span><span>${esc(embedUrl(v.url) ? (v.url.includes("vimeo") ? "Vimeo" : "YouTube") : (() => { try { return new URL(v.url).hostname.replace(/^www\./, ""); } catch { return "Link"; } })())} ↗</span></a>`).join("")}</div>`
      : '<div class="vid off">Highlights · available on request</div>'}</section>`;
    }).join("")}
   <p class="hint">Player contacts are shared by Full Court after your request.</p></div>`;
}

function show() { $("#list").hidden = !!S.open; $("#page").hidden = !S.open; if (S.open) page(); else { filters(); list(); } window.scrollTo({ top: 0 }); }

async function toggleShort(id) {
  if (asked(id)) return;
  const on = inShort(id);
  const { error } = PREVIEW ? {} : on ? await sb.from("coach_shortlist").delete().eq("coach_id", uid).eq("player_id", id)
    : await sb.from("coach_shortlist").insert({ coach_id: uid, player_id: id });
  if (error) return ptoast("Could not save. Try again.");
  S.short = on ? S.short.filter((x) => x !== id) : S.short.concat([id]);
  const y = scrollY; if (S.open) await page(); else list(); scrollTo({ top: y });
  const f = document.querySelector(`[data-short="${CSS.escape(id)}"]`); if (f) f.focus({ preventScroll: true });
  ptoast(on ? "Removed from your shortlist" : "Added to your shortlist");
}

function confirmBox() {
  if (PREVIEW) return ptoast("Coach view is read-only: coaches get the PDFs by email here.");
  const sl = S.short.map((id) => S.players.find((y) => y.id === id)).filter(Boolean); if (!sl.length) return;
  const tel = String(S.coach?.phone || "").trim(), email = session.user.email || "";
  const s = document.createElement("div"); s.className = "scrim";
  s.innerHTML = `<form class="sheet" role="dialog" aria-label="Send me the info and call me">
   <div class="kick">Full Court <i>·</i> Your shortlist</div><h2>Send me the info &amp; call me</h2>
   <div>${sl.map((p) => `<div class="sl"><span><b>${esc(p.full_name)}</b><br><small>${esc([L[p.position] || "", p.nationality, num(p.ppg) != null ? f1(p.ppg) + " PPG" : ""].filter(Boolean).join(" · "))}</small></span></div>`).join("")}</div>
   ${tel ? `<div id="known" style="display:grid;gap:4px;font-size:15px">${email ? `<div>We'll email the profiles to <b>${esc(email)}</b></div>` : ""}<div>and call you on <b>${esc(tel)}</b> within 1–2 business days.</div>
     <button type="button" class="linkbtn" id="chg">Use another number or add a time to call</button></div>` : ""}
   <div id="more" style="display:grid;gap:12px" ${tel ? "hidden" : ""}>
     <div><label for="ph">Best phone number to reach you</label><div class="tel-wa"><input id="ph" type="tel" ${tel ? "" : "required"} placeholder="+351 900 000 000" value="${esc(tel)}"><label class="wa" title="This number has WhatsApp"><input type="checkbox" id="wa" ${S.coach?.whatsapp ? "checked" : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2A9.7 9.7 0 0 0 3.7 17l-1.4 4.8 4.9-1.3A9.7 9.7 0 1 0 12 2.2Zm0 17.7a8 8 0 0 1-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 19.9Zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8.9c-.1.2-.3.2-.5.1a6.5 6.5 0 0 1-3.2-2.8c-.2-.4.2-.4.7-1.2.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .1-1.2c0-.1-.2-.2-.4-.3Z"/></svg><span>WhatsApp</span><svg class="wa-ok" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg></label></div></div>
     <label>Best time to call (optional)<input id="tm" type="text" placeholder="e.g. weekdays after 3 pm"></label>
     ${tel ? "" : `<p class="hint">We email you one PDF profile per player${email ? " at " + esc(email) : ""}. Full Court calls you within 1–2 business days.</p>`}</div>
   <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end"><button class="btn btn-light" type="button" data-close>Cancel</button><button class="get" type="submit">Send me the info &amp; call me (${sl.length})</button></div></form>`;
  document.body.append(s);
  s.addEventListener("click", (e) => { if (e.target === s || e.target.closest("[data-close]")) s.remove(); });
  enhancePhone(s.querySelector("#ph"));
  const chg = s.querySelector("#chg");
  if (chg) chg.onclick = () => { s.querySelector("#known").hidden = true; s.querySelector("#more").hidden = false; s.querySelector("#ph").required = true; s.querySelector("#ph").focus(); };
  s.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const ph = phoneValue(s.querySelector("#ph")), tm = s.querySelector("#tm").value.trim(); if (!ph) return;
    const btn = s.querySelector("button[type=submit]");
    const pr = progress(btn, "Emailing your player profiles…", { eta: Math.min(8000, 2500 + 900 * sl.length) });
    let r;
    try { r = await callFn("send-profiles", { ids: sl.map((p) => p.id), phone: ph, time: tm, whatsapp: !!s.querySelector("#wa")?.checked }); }
    catch (err) { pr.fail(); btn.textContent = "Try again"; ptoast(err.message || "Could not send. Try again."); return; }
    await pr.done("Sent");
    s.remove(); await refresh(true).catch(() => {});
    const by = new Date(r.call_by + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short" });
    sentBox(r.emailed ? `Check your inbox: we emailed ${sl.length === 1 ? "the player profile" : sl.length + " player profiles"} to ${r.to}.` : "Thank you. Our team will email you the player profiles shortly.", `Full Court will call you by ${by}.`);
  };
}
function sentBox(a, b) {
  const s = document.createElement("div"); s.className = "scrim";
  s.innerHTML = `<div class="sheet" role="dialog" aria-label="Request sent"><div class="kick">Full Court Sports Management</div><h2>Request sent</h2><p style="margin:0">${esc(a)}</p><p style="margin:0" class="hint">${esc(b)}</p><div style="display:flex;justify-content:flex-end"><button class="get" type="button" data-close>OK</button></div></div>`;
  document.body.append(s); s.addEventListener("click", (e) => { if (e.target === s || e.target.closest("[data-close]")) s.remove(); });
}

function offerForm(p) {
  if (PREVIEW) return ptoast("Coach view is read-only: coaches send offers from here.");
  const me = S.coach;
  const m = openModal(`
    <span class="eyebrow">New offer</span>
    <h2>${esc(p.full_name)}</h2>
    <form id="offer" class="grid">
${placeFields({ club: me?.club || "", country: me?.country || "" })}
      <div><label>Start date</label><input name="start_date" type="date"></div>
      <div><label>Salary (net)</label><input name="salary" type="number" min="0" step="1"></div>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:.6rem">
        <div><label>Currency</label><select name="currency"><option>EUR</option><option>USD</option></select></div>
        <div><label>Per</label><select name="salary_period"><option value="month">Month</option><option value="season">Season</option></select></div>
      </div>
      <div class="span-2"><label>Contract length</label><input name="duration" placeholder="e.g. 1 season, 1+1"></div>
      <div class="span-2"><label>Other benefits <span class="opt">(optional)</span></label><input name="benefits" placeholder="Car, flights, insurance, bonuses…"></div>
      <div class="span-2"><label>Message <span class="opt">(optional)</span></label><textarea name="message" placeholder="Role in the team, minutes, why this player…"></textarea></div>
      <div class="span-2 form-actions" style="margin-top:.2rem"><button class="btn btn-orange" type="submit">Send offer</button><button class="btn btn-ghost" type="button" id="cancel">Cancel</button></div>
    </form>`);
  $("#cancel", m).onclick = closeModal;
  const setClubs = wirePlaces($("#offer", m), []);
  sb.rpc("club_names").then(({ data }) => setClubs(data ?? []));
  $("#offer", m).addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = formData(e.target);
    const row = { player_id: p.id, coach_id: uid, ...placeValues(e.target),
      start_date: d.start_date || null, salary: d.salary === "" ? null : Number(d.salary), currency: d.currency, salary_period: d.salary_period,
      duration: d.duration || null, benefits: d.benefits || null, message: d.message || null };
    const btn = e.target.querySelector("button[type=submit]");
    busy(btn, true, "Sending…");
    const { error } = await sb.from("offers").insert(row);
    if (error) { busy(btn, false); return toast(error.message, "err"); }
    closeModal(); toast("Offer sent. You can follow it in “My offers”.");
    await refresh(true).catch(() => {});
  });
}

document.addEventListener("change", async (e) => {
  const c = e.target.closest("select[data-k]"); if (!c) return;
  const k = c.dataset.k; S.F[k] = typeof S.F[k] === "number" ? +c.value : c.value;
  if (k === "bud" && S.F.bud) { try { S.budget = await budgetIds(S.F.bud); } catch { S.F.bud = 0; toast("Could not apply the budget filter. Try again.", "error"); } }
  filters(); list();
});
document.addEventListener("click", (e) => {
  const o = e.target.closest("[data-open]"); if (o) { S.open = o.dataset.open; slOpen(false); show(); return; }
  if (e.target.closest("[data-back]")) { S.open = null; show(); return; }
  if (e.target.closest("[data-goshort]")) { S.open = null; show(); slOpen(true); const b = $("#slbox"); b.classList.add("flash"); setTimeout(() => b.classList.remove("flash"), 1600); return; }
  const of = e.target.closest("[data-offer]"); if (of) { offerForm(S.players.find((p) => p.id === of.dataset.offer)); return; }
  const sh = e.target.closest("[data-short]"); if (sh) { toggleShort(sh.dataset.short); return; }
});
$("#getPdf").onclick = () => { slOpen(false); confirmBox(); };
function slOpen(on) { const b = $("#slbox"), t = $("#slbtn"); b.hidden = !on; t.setAttribute("aria-expanded", on ? "true" : "false"); if (on) b.focus({ preventScroll: true }); }
$("#slbtn").onclick = () => slOpen($("#slbox").hidden);
document.addEventListener("click", (e) => { const b = $("#slbox"); if (!b.hidden && !e.target.closest(".slw")) slOpen(false); }, true);
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#slbox").hidden) { slOpen(false); $("#slbtn").focus(); } });
$("#reset").onclick = () => { S.F = { ...FDEF }; $("#cq").value = ""; $("#cq").dispatchEvent(new Event("blur")); filters(); list(); };
$("#posp").addEventListener("click", (e) => {
  const b = e.target.closest("[data-pos]"); if (!b) return;
  S.F.pos = b.dataset.pos;
  document.querySelectorAll("#posp [data-pos]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  list();
});
$("#cq").addEventListener("input", () => { S.F.q = $("#cq").value; list(); });
glide($("#posp"));
searchExpand($("#cq"), { label: "Search players" });

let photosAt = 0;
async function refresh(quiet) {
  const [pl, vi, shl, rq, of, me] = await Promise.all([
    sb.from("players").select("*").eq("published", true),
    sb.from("player_videos").select("*").order("sort").order("created_at"),
    sb.from("coach_shortlist").select("player_id").eq("coach_id", uid),
    sb.from("profile_requests").select("*").eq("coach_id", uid),
    PREVIEW ? { data: [] } : sb.from("offers").select("*, players(full_name, position)").order("created_at", { ascending: false }),
    sb.from("coaches").select("*").eq("id", uid).maybeSingle()]);
  if (pl.error) throw pl.error;
  S.players = (pl.data || []).map(withChosenStats); S.videos = vi.data || []; S.reqs = rq.data || []; S.offers = of.data || []; S.coach = me.data;
  if (PREVIEW) { shl.data = S.short.map((player_id) => ({ player_id })); rq.data = []; }
  S.short = (shl.data || []).map((r) => r.player_id).filter((id) => S.players.some((p) => p.id === id));
  if (Date.now() - photosAt > 50 * 60 * 1000) { S.photos = await photoUrls(S.players); photosAt = Date.now(); }
  $("#who").textContent = PREVIEW ? "Coach view (read-only)" : S.coach ? `${S.coach.full_name}${S.coach.club ? ` · ${S.coach.club}` : ""}` : "";
  if (document.querySelector(".scrim")) return;
  if (quiet) { const y = window.scrollY; if (S.open) await page(); else list(); window.scrollTo({ top: y }); } else show();
}

$("#grid").innerHTML = skCards(8, "dark");
try { await refresh(); handoff($("#grid"), ":scope > .card"); } catch { $("#grid").innerHTML = '<div class="empty" style="grid-column:1/-1">Could not load the players. Reload the page.</div>'; }
setInterval(() => { if (document.visibilityState === "visible" && !document.querySelector(".modal-bg, .scrim")) refresh(true).catch(() => {}); }, 60000);
