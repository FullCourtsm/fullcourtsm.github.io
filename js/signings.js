// Homepage "Latest signings" strip: every player with a club this season (from the database), moving left, pauses on hover.
// Only photos António approved are used; everyone else shows initials.
import { flag } from "./flags.js";
const API = "https://ryunpcdbcnylsmjtytib.supabase.co/rest/v1/rpc/public_signings";
const KEY = "sb_publishable_HUwuQ-vKXCbMrtaWo9pooQ_GSH86L9u";
const PHOTOS = {
  "Tyson Oghene": "img/hero/tyson-oghene.webp?v=2", "Javion May": "img/hero/javion-may.webp?v=2",
  "Brandon Adelman": "img/hero/brandon-alderman.webp?v=2", "Jalen Jordan": "img/hero/jalen-jordan.webp?v=3",
  "Agostinho Alberto": "img/hero/agostinho-alberto.webp?v=2", "Xavier Griffith": "img/tiles/xavier-griffith.webp?v=4",
  "Ernesto Fortes": "img/tiles/ernesto-fortes.webp?v=4", "Elves Mavunda": "img/tiles/elves-mavunda.webp?v=1",
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ini = (n) => String(n).split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
(async () => {
  const box = document.getElementById("signings"), row = document.getElementById("sgRow");
  if (!box || !row) return;
  let list = [];
  try {
    const r = await fetch(API, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: "{}" });
    if (r.ok) list = await r.json();
  } catch (_) { /* leave hidden */ }
  if (!Array.isArray(list) || !list.length) return;
  // spread the players with photos evenly through the strip
  const withP = list.filter((p) => PHOTOS[p.full_name]), without = list.filter((p) => !PHOTOS[p.full_name]);
  const step = Math.max(1, Math.round(list.length / Math.max(withP.length, 1)));
  const out = [];
  without.forEach((p, i) => { if (i % step === 0 && withP.length) out.push(withP.shift()); out.push(p); });
  out.push(...withP);
  const card = (p) => `<div class="sg-k"><div class="sg-ph">${PHOTOS[p.full_name] ? `<img src="${PHOTOS[p.full_name]}" alt="" loading="lazy" decoding="async">` : `<span class="sg-ini" aria-hidden="true">${esc(ini(p.full_name))}</span>`}</div>
    <div class="sg-tx"><span class="sg-st">SIGNED</span><span class="sg-n">${flag(p.nationality)}${esc(p.full_name)}${p.position ? " · " + esc(p.position) : ""}</span><span class="sg-cl">${esc(p.current_club)}</span><small>${flag(p.club_country)}${esc([p.league, p.club_country].filter(Boolean).join(" · "))}</small></div></div>`;
  const html = out.map(card).join("");
  row.innerHTML = html + `<div class="sg-dup" aria-hidden="true">${html}</div>`;
  row.style.setProperty("--sg-dur", Math.round(out.length * 4.5) + "s");
  box.querySelector(".sg-count").textContent = `${list.length} players`;
  box.hidden = false;
})();
