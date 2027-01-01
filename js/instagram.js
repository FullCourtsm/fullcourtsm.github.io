// Staff "Instagram" page: both accounts side by side and what the DMs bring to the site.
// Numbers come from ig_daily, written each morning; sign-ups come from access_requests.
import { $, sb, esc, requireRole, signOut, signedUrl, callFn } from "./app.js";

await requireRole("admin");
$("#out").onclick = signOut;

const ACCOUNTS = [
  { handle: "a.moreirarocha", kind: "Personal" },
  { handle: "fullcourtsm", kind: "Agency" },
];
const nf = new Intl.NumberFormat("en-GB");
const short = (n) => n == null ? "—" : n >= 10000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "K" : nf.format(n).replace(/,/g, " ");
const dayLabel = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const ARROW = `<span class="ds-arr" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>`;

const since = new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10);
const [{ data: rows, error }, { data: reqs }] = await Promise.all([
  sb.from("ig_daily").select("*").gte("day", since).order("day"),
  sb.from("access_requests").select("status,accepted_at").eq("kind", "player").eq("source", "instagram"),
]);
if (error) { $("#igBody").innerHTML = `<div class="ds-empty">Couldn't load the numbers.<small>${esc(error.message)}</small></div>`; throw error; }

// Sparkline of daily reach, last 30 days
function spark(hist) {
  const pts = hist.slice(-30).map((r) => r.reach_day ?? 0);
  if (pts.length < 2) return "";
  const max = Math.max(...pts, 1), W = 520, H = 90, step = W / (pts.length - 1);
  const xy = pts.map((v, i) => `${(i * step).toFixed(1)},${(H - 3 - (v / max) * (H - 12)).toFixed(1)}`);
  const lastY = H - 3 - (pts[pts.length - 1] / max) * (H - 12);
  return `<div class="ig-plot"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="ig-sp" aria-hidden="true"><g class="rv"><path d="M0,${H} L${xy.join(" L")} L${W},${H} Z" fill="#0F2E24" fill-opacity=".1"/><polyline points="${xy.join(" ")}" fill="none" stroke="#0F2E24" stroke-width="2" vector-effect="non-scaling-stroke"/></g></svg><span class="dt" style="left:100%;top:${(lastY / H * 100).toFixed(1)}%"></span></div>
    <div class="ig-ax"><span>${dayLabel(hist.slice(-30)[0].day)}</span><span>Reach per day</span><span>Today</span></div>`;
}

// Follower change: Instagram's own count when it gives one, else our daily counts
function change(hist, last) {
  const ago = (n) => [...hist].reverse().find((r) => r.followers != null && (new Date(last.day) - new Date(r.day)) / 864e5 >= n);
  const sign = (n) => `<b>${n >= 0 ? "+" : "−"}${nf.format(Math.abs(n))}</b>`;
  let w = last.followers_gained_7d, m = last.followers_gained_30d;
  if (w == null && ago(7)) w = last.followers - ago(7).followers;
  if (m == null && ago(30)) m = last.followers - ago(30).followers;
  if (w == null) return "Weekly change shows once we have 7 days of counts.";
  return `${sign(w)} this week${m != null ? ` · ${sign(m)} in 30 days` : ""}`;
}

const latest = {};
const cards = await Promise.all(ACCOUNTS.map(async (a) => {
  const hist = (rows || []).filter((r) => r.account === a.handle);
  const last = [...hist].reverse().find((r) => r.followers != null);
  latest[a.handle] = last;
  const photo = await signedUrl(`instagram/${a.handle}.jpg`);
  const head = `<header>${photo ? `<img src="${photo}" alt="" width="56" height="56">` : `<span class="ig-ph" aria-hidden="true"></span>`}<div><small>${a.kind}</small><b>@${a.handle}</b></div><a href="https://instagram.com/${a.handle}" target="_blank" rel="noopener" aria-label="Open @${a.handle} on Instagram">${ARROW}</a></header>`;
  if (!last) return `<article class="ig-c">${head}<div class="ds-empty" style="margin-top:1.2rem">No numbers yet.<small>The first count arrives tomorrow morning.</small></div></article>`;
  return `<article class="ig-c">${head}
    <div class="ig-f">${short(last.followers)}<small>FOLLOWERS</small></div><div class="ig-d">${change(hist, last)}</div>
    <div class="ig-k"><div><div class="l">Reach</div><div class="v">${short(last.reach_30d)}</div><div class="s">${short(last.reach_7d)} this week</div></div><div><div class="l">Views</div><div class="v">${short(last.views_30d)}</div><div class="s">${short(last.views_7d)} this week</div></div><div><div class="l">Posts</div><div class="v">${short(last.posts)}</div><div class="s">in total</div></div></div>
    ${spark(hist)}</article>`;
}));

const sum = (k) => ACCOUNTS.reduce((s, a) => s + (latest[a.handle]?.[k] ?? 0), 0);
const wrote = sum("dm_people_30d"), links = sum("link_sent_total");
const signed = (reqs || []).length, accepted = (reqs || []).filter((r) => r.accepted_at || r.status === "approved").length;
const pct = (a, b) => b ? Math.round((a / b) * 100) + "%" : "—";

const upd = Object.values(latest).filter(Boolean).map((r) => r.updated_at).sort().pop();
const when = (iso) => {
  const d = new Date(iso), today = new Date().toDateString() === d.toDateString();
  return `${today ? "today" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}, ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
};
$("#igSynced").textContent = upd ? `Last synced ${when(upd)}` : "Not synced yet";

// Refresh: the ig-refresh function pulls today's numbers from Instagram, then the page reloads them.
const btn = $("#igRefresh");
btn.onclick = async () => {
  btn.disabled = true; btn.classList.add("busy"); btn.querySelector("span").textContent = "Syncing…";
  try {
    const r = await callFn("ig-refresh", {});
    if (r.failed?.length) sessionStorage.setItem("igNote", "One account could not be read. Try again later.");
    location.reload();
  } catch (e) {
    btn.disabled = false; btn.classList.remove("busy"); btn.querySelector("span").textContent = "Refresh";
    $("#igSynced").textContent = e.message || "Couldn't sync. Try again.";
  }
};
const note = sessionStorage.getItem("igNote");
if (note) { sessionStorage.removeItem("igNote"); $("#igSynced").textContent += ` · ${note}`; }

$("#igBody").innerHTML = `<section class="ds-sec"><div class="ig2">${cards.join("")}</div></section>
  <section class="ds-panel"><span class="ds-kick">From DM to signature</span><h2 class="ds-h2">Instagram <span class="o">to the site.</span></h2>
  <div class="flow">
    <div><div class="v">${wrote}</div><div class="l">Wrote by DM</div><div class="s">last 30 days, both accounts</div></div>
    <div><div class="v">${links}</div><div class="l">Got the link</div><div class="s">you sent it by DM</div></div>
    <div><div class="v">${signed}</div><div class="l">Signed up</div><div class="s">${pct(signed, links)} of the links</div></div>
    <div><div class="v">${accepted}</div><div class="l">Accepted</div><div class="s">${pct(accepted, signed)} of sign-ups</div></div>
  </div></section>`;
document.body.classList.remove("loading");
// Lines draw themselves when they come into view
document.querySelectorAll(".ig-plot").forEach((el) => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return el.classList.add("still", "run");
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); el.classList.add("run"); } }, { threshold: .3 });
  io.observe(el);
});
