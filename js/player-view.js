// Player card + full profile view, shared by the coach area and the dashboard.
import { esc, cmToFeet, age, signedUrl, videoHtml, sb, POSITION_NAMES, statsLabel, withChosenStats, salaryLabel } from "./app.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// "2027" -> "Available 2027"; "2027-06" -> "Available Jun 2027"
export function availableLabel(v) {
  if (!v) return "";
  if (v === "now") return "Available now";
  const [y, m] = v.split("-");
  return m ? `Available ${MONTHS[Number(m) - 1]} ${y}` : `Available ${y}`;
}

export function initials(n) {
  return (n || "").split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join("");
}

export async function photoUrls(players) {
  const out = {};
  const paths = players.filter((p) => p.photo_path).map((p) => p.photo_path);
  if (!paths.length) return out;
  const { data } = await sb.storage.from("player-media").createSignedUrls(paths, 3600);
  for (const d of data ?? []) if (d.signedUrl) out[d.path] = d.signedUrl;
  return out;
}

export function playerCard(p, photo) {
  const bg = photo ? `style="background-image:url('${esc(photo)}')"` : "";
  return `<button class="pcard" data-id="${p.id}">
    <div class="ph" ${bg}>${photo ? "" : `<span class="initials">${esc(initials(p.full_name))}</span>`}${p.position ? `<span class="pos-tag">${esc(p.position)}</span>` : ""}</div>
    <div class="body">
      ${p.available_from ? `<span class="av-pill">${esc(availableLabel(p.available_from))}</span>` : ""}
      <h3>${esc(p.full_name)}</h3>
      <div class="meta">${[p.nationality, p.date_of_birth ? `${age(p.date_of_birth)} y/o` : "", p.height_cm ? `${p.height_cm} cm (${cmToFeet(p.height_cm)})` : ""].filter(Boolean).map(esc).join(" · ")}</div>
      <div class="meta">${esc([p.current_club, p.league].filter(Boolean).join(" · ")) || "&nbsp;"}</div>
      ${p.ppg != null || p.rpg != null || p.apg != null ? `<div class="line"><span><b>${p.ppg ?? "–"}</b> PPG</span><span><b>${p.rpg ?? "–"}</b> RPG</span><span><b>${p.apg ?? "–"}</b> APG</span></div>` : ""}
    </div>
  </button>`;
}

const fact = (k, v) => (v || v === 0 ? `<div><span>${esc(k)}</span>${esc(v)}</div>` : "");

export async function playerDetailHtml(p, { showContact = false } = {}) {
  const unmarked = showContact && !p.stats_kind && p.ppg != null;
  if (!showContact) p = withChosenStats(p);
  const [photo, vres] = await Promise.all([
    signedUrl(p.photo_path),
    sb.from("player_videos").select("*").eq("player_id", p.id).order("sort").order("created_at"),
  ]);
  const vids = vres?.data ?? [];
  const srcs = await Promise.all(vids.map((v) => (v.kind === "upload" ? signedUrl(v.storage_path) : null)));
  const stat = (k, v, suf = "") => (v != null ? `<div><b>${esc(v)}${suf}</b><span>${k}</span></div>` : "");
  const statsLine = [stat("GP", p.games), stat("MPG", p.mpg), stat("PPG", p.ppg), stat("RPG", p.rpg), stat("APG", p.apg), stat("SPG", p.spg), stat("BPG", p.bpg), stat("FG", p.fg_pct, "%"), stat("3P", p.three_pct, "%"), stat("FT", p.ft_pct, "%")].join("");
  return `
  <div class="pd-head">
    <div class="pd-photo" ${photo ? `style="background-image:url('${esc(photo)}')"` : ""}>${photo ? "" : `<span class="initials">${esc(initials(p.full_name))}</span>`}</div>
    <div>
      ${p.position ? `<span class="pos-tag">${esc(p.position)}</span> <span class="muted small">${esc(POSITION_NAMES[p.position])}${p.secondary_position ? ` / ${esc(p.secondary_position)}` : ""}</span>` : ""}
      <h2 style="margin:.5rem 0 .2rem">${esc(p.full_name)}</h2>
      <div class="muted">${esc([p.current_club, p.league, p.club_country].filter(Boolean).join(" · "))}</div>
      <div class="facts">
        ${fact("Age", p.date_of_birth ? `${age(p.date_of_birth)} (${p.date_of_birth.slice(0, 4)})` : "")}
        ${fact("Height", p.height_cm ? `${p.height_cm} cm · ${cmToFeet(p.height_cm)}` : "")}
        ${fact("Weight", p.weight_kg ? `${p.weight_kg} kg` : "")}
        ${fact("Wingspan", p.wingspan_cm ? `${p.wingspan_cm} cm` : "")}
        ${fact("Nationality", [p.nationality, p.second_nationality].filter(Boolean).join(" / "))}
        ${fact("EU passport", p.passport_eu == null ? "" : p.passport_eu ? "Yes" : "No")}
        ${/^(portugal|pt)$/i.test(String(p.club_country || "").trim()) ? fact("FPB status", p.fpb_status == null ? "" : p.fpb_status ? "Yes" : "No") : ""}
        ${fact("Availability", [p.availability, availableLabel(p.available_from)].filter(Boolean).join(" · "))}
        ${showContact ? fact("Email", p.email) + fact("Phone", p.phone ? p.phone + (p.whatsapp ? " · WhatsApp" : "") : "") + fact("Salary expectation", salaryLabel(p.salary_band)) : ""}
      </div>
    </div>
  </div>
  ${statsLine ? `<h3>Stats ${statsLabel(p) ? `<span class="muted small">${esc(statsLabel(p))}</span>` : ""}</h3><div class="statline">${statsLine}</div>${/^https:\/\//i.test(p.stats_url || "") ? `<p><a href="${esc(p.stats_url)}" target="_blank" rel="noopener">Full stats &rarr;</a></p>` : ""}${unmarked ? `<p class="hint">Not shown to coaches or in the PDF: choose Last season or Mid-season in Edit player.</p>` : ""}` : ""}
  ${p.bio ? `<h3>Profile</h3><p style="white-space:pre-line">${esc(p.bio)}</p>` : ""}
  ${p.career ? `<h3>Career</h3><p style="white-space:pre-line">${esc(p.career)}</p>` : ""}
  ${["highlights", "full_game", "practice"].map((cat) => {
    const list = vids.map((v, i) => [v, i]).filter(([v]) => (v.category || "highlights") === cat);
    if (!list.length && cat !== "highlights") return "";
    return `<h3>${{ highlights: "Highlights", full_game: "Full games", practice: "Practice / Training" }[cat]}</h3>
  ${list.length ? `<div class="videos">${list.map(([v, i]) => `<div class="video">${videoHtml(v, srcs[i])}<div class="cap"><b>${esc(v.title)}</b></div></div>`).join("")}</div>` : `<p class="muted">No videos yet.</p>`}`;
  }).join("")}`;
}
