import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm";
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
export const POSITIONS = ["PG", "SG", "SF", "PF", "C"];
export const POSITION_NAMES = { PG: "Point Guard", SG: "Shooting Guard", SF: "Small Forward", PF: "Power Forward", C: "Center" };
export const OFFER_STATUSES = ["Received", "Under review", "Negotiating", "Accepted", "Rejected"];

export const $ = (s, root = document) => root.querySelector(s);
export const $$ = (s, root = document) => [...root.querySelectorAll(s)];

export function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function toast(msg, kind = "ok") {
  let box = $("#toasts");
  if (!box) { box = document.createElement("div"); box.id = "toasts"; document.body.append(box); }
  const t = document.createElement("div");
  t.className = `toast toast-${kind}`;
  t.textContent = msg;
  box.append(t);
  setTimeout(() => t.remove(), 4500);
}

// Asks the send-profiles function for a player's PDF and opens it in a new tab.
export async function openPlayerPdf(playerId, coachId) {
  const w = window.open("", "_blank");
  const { data: { session } } = await sb.auth.getSession();
  const res = await fetch(`${SUPABASE_URL}/functions/v1/send-profiles`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY, ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}) },
    body: JSON.stringify({ kind: "preview", playerId, coachId }),
  });
  if (!res.ok) { w?.close(); let e = {}; try { e = await res.json(); } catch { /* */ } throw new Error(e.error || "Could not create the PDF."); }
  const blob = await res.blob(), url = URL.createObjectURL(blob);
  // Save it as "FullCourtSM-<player name>.pdf" (the name the server gives it), and show it.
  const name = (/filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") || "") || [])[1] || "FullCourtSM-Player.pdf";
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  if (w) w.location.href = url;
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function callFn(name, body) {
  const { data: { session } } = await sb.auth.getSession();
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_KEY,
      ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  let data = {};
  try { data = await res.json(); } catch { /* empty */ }
  if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}

export async function currentRole() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return { session: null, role: null };
  const { data } = await sb.from("profiles").select("role,full_name").eq("id", session.user.id).maybeSingle();
  return { session, role: data?.role ?? null, name: data?.full_name ?? "" };
}

export const HOME_FOR = { admin: "dashboard.html", player: "my-profile.html", coach: "players.html" };

// Use at the top of a private page: sends people who should not be there to the login.
export async function requireRole(role) {
  const info = await currentRole();
  if (!info.session) { location.replace(`login.html?next=${encodeURIComponent(location.pathname.split("/").pop())}`); throw new Error("redirect"); }
  if (info.role !== role) { location.replace(HOME_FOR[info.role] || "index.html"); throw new Error("redirect"); }
  document.body.classList.remove("loading");
  return info;
}

export async function signOut() {
  await sb.auth.signOut();
  location.href = "index.html";
}

export function formData(form) {
  const o = {};
  for (const [k, v] of new FormData(form).entries()) o[k] = typeof v === "string" ? v.trim() : v;
  return o;
}

export function cmToFeet(cm) {
  if (!cm) return "";
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)}'${inches % 12}"`;
}

export function age(dob) {
  if (!dob) return "";
  const d = new Date(dob), n = new Date();
  let a = n.getFullYear() - d.getFullYear();
  if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) a--;
  return a;
}

export function money(amount, currency) {
  if (amount == null || amount === "") return "—";
  return new Intl.NumberFormat("en-IE", { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(amount);
}

export function fmtDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

// True for a YouTube video link (watch, youtu.be, shorts, live or embed).
export function isYouTube(url) {
  try {
    const u = new URL(String(url).trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const h = u.hostname.replace(/^www\.|^m\./, "");
    if (h === "youtu.be") return u.pathname.length > 1;
    if (h !== "youtube.com") return false;
    return !!u.searchParams.get("v") || /^\/(shorts|live|embed)\/[\w-]+/.test(u.pathname);
  } catch { return false; }
}

// Turns a highlight link into an embeddable player when the site allows it.
export function embedUrl(url) {
  try {
    const u = new URL(url);
    const h = u.hostname.replace(/^www\.|^m\./, "");
    if (h === "youtube.com") {
      if (/^\/(shorts|live|embed)\//.test(u.pathname)) return `https://www.youtube.com/embed/${u.pathname.split("/")[2]}`;
      const v = u.searchParams.get("v");
      if (v) return `https://www.youtube.com/embed/${v}`;
    }
    if (h === "youtu.be") return `https://www.youtube.com/embed/${u.pathname.slice(1)}`;
    if (h === "vimeo.com" && /^\/\d+/.test(u.pathname)) return `https://player.vimeo.com/video/${u.pathname.split("/")[1]}`;
  } catch { /* not a URL */ }
  return null;
}

export async function signedUrl(path, seconds = 3600) {
  if (!path) return null;
  const { data } = await sb.storage.from("player-media").createSignedUrl(path, seconds);
  return data?.signedUrl ?? null;
}

export function videoHtml(v, src) {
  if (v.kind === "upload") {
    return src ? `<video controls preload="metadata" src="${esc(src)}"></video>` : `<div class="video-missing">Video unavailable</div>`;
  }
  const e = embedUrl(v.url);
  if (e) return `<iframe src="${esc(e)}" title="${esc(v.title)}" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>`;
  return `<a class="video-link" href="${esc(v.url)}" target="_blank" rel="noopener">▶ Watch on ${esc(safeHost(v.url))}</a>`;
}

function safeHost(url) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return "external site"; }
}

export function safeLink(url) {
  try { const u = new URL(url); return ["http:", "https:"].includes(u.protocol) ? u.href : null; } catch { return null; }
}

export function openModal(html, { wide = false } = {}) {
  closeModal();
  const m = document.createElement("div");
  m.className = "modal-back";
  m.innerHTML = `<div class="modal ${wide ? "modal-wide" : ""}" role="dialog" aria-modal="true"><button class="modal-x" aria-label="Close">×</button>${html}</div>`;
  // Only a click that starts and ends on the dark backdrop closes it (dragging out of a field does not),
  // and anything typed in the window is never thrown away without asking.
  let downOnBack = false;
  m.addEventListener("mousedown", (e) => { downOnBack = e.target === m; });
  m.addEventListener("click", (e) => {
    if (e.target.classList.contains("modal-x") || (e.target === m && downOnBack)) askClose();
    downOnBack = false;
  });
  m.addEventListener("input", () => { m.dataset.dirty = "1"; });
  m.addEventListener("change", () => { m.dataset.dirty = "1"; });
  document.addEventListener("keydown", escClose);
  document.body.append(m);
  document.body.style.overflow = "hidden";
  return m.querySelector(".modal");
}
function askClose() {
  const m = $(".modal-back");
  if (m?.dataset.dirty && !confirm("Close without saving? Your changes will be lost.")) return;
  closeModal();
}
function escClose(e) {
  // Esc inside an open picker or field only leaves that field.
  if (e.key !== "Escape" || e.defaultPrevented) return;
  if (e.target.matches?.("select, input[type=date], input[type=month]")) return;
  askClose();
}
export function closeModal() {
  $(".modal-back")?.remove();
  document.body.style.overflow = "";
  document.removeEventListener("keydown", escClose);
}

export function busy(btn, on, label) {
  if (on) { btn.dataset.label = btn.textContent; btn.textContent = label || "Saving…"; btn.disabled = true; }
  else { btn.textContent = btn.dataset.label || btn.textContent; btn.disabled = false; }
}

// Stats are either "last season" or "mid-season" (chosen by the agency in Edit player).
export function lastSeason(d = new Date()) {
  const y = d.getFullYear() - (d.getMonth() >= 6 ? 1 : 2);
  return `${y}/${String((y + 1) % 100).padStart(2, "0")}`;
}
export const STATS_KINDS = { last: "Last season", mid: "Mid-season" };
export function statsLabel(p) {
  return [STATS_KINDS[p.stats_kind], p.stats_season].filter(Boolean).join(" · ");
}
// Coaches and PDFs only see stats when the agency marked them as last season or mid-season.
export function withChosenStats(p) {
  if (p.stats_kind) return p;
  const q = { ...p, stats_season: null };
  for (const k of ["games", "mpg", "ppg", "rpg", "apg", "spg", "bpg", "fg_pct", "three_pct", "ft_pct"]) q[k] = null;
  return q;
}

// Salary expectation, net per month in EUR (stored in player_salary, never shown to coaches).
export const SALARY_BANDS = ["0–250 €", "250–500 €", "500–1,000 €", "1,000–1,500 €", "1,500–2,000 €", "2,000–2,500 €", "2,500–3,000 €", "3,000–3,500 €", "3,500–4,000 €", "4,000 €+"];
export const salaryLabel = (b) => (b == null || SALARY_BANDS[b] == null ? "" : SALARY_BANDS[b] + " / month (net)");
export const salaryOptions = (sel) => `<option value="">Not set</option>` + SALARY_BANDS.map((t, i) => `<option value="${i}"${String(sel) === String(i) ? " selected" : ""}>${t}</option>`).join("");
