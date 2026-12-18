// Homepage "Latest signings" strip: every player with a club this season (from the database), moving left, pauses on hover.
// Only photos António approved are used; everyone else shows initials.
import { flag } from "./flags.js";
const API = "https://ryunpcdbcnylsmjtytib.supabase.co/rest/v1/rpc/public_signings";
const KEY = "sb_publishable_HUwuQ-vKXCbMrtaWo9pooQ_GSH86L9u";
const PHOTOS = {
  "Tyson Oghene": "img/hero/tyson-oghene.webp?v=2", "Javion May": "img/hero/javion-may.webp?v=2",
  "Brandon Adelman": "img/signings/brandon-adelman.webp?v=1", "Jalen Jordan": "img/hero/jalen-jordan.webp?v=3",
  "Agostinho Alberto": "img/hero/agostinho-alberto.webp?v=2", "Xavier Griffith": "img/tiles/xavier-griffith.webp?v=4",
  "Ernesto Fortes": "img/tiles/ernesto-fortes.webp?v=4", "Elves Mavunda": "img/tiles/elves-mavunda.webp?v=2",
  "Afonso Guedes": "img/signings/afonso-guedes.webp?v=1",
  "Afonso Ruas": "img/signings/afonso-ruas.webp?v=1",
  "Amiraldo Guilherme": "img/signings/amiraldo-guilherme.webp?v=1",
  "Andrii Butko": "img/signings/andrii-butko.webp?v=1",
  "Cam Clardy": "img/signings/cam-clardy.webp?v=1",
  "Cameron Walker": "img/signings/cameron-walker.webp?v=1",
  "Claudino Capangala": "img/signings/claudino-capangala.webp?v=1",
  "Cooper Witt": "img/signings/cooper-witt.webp?v=1",
  "Giorgi Gogua": "img/signings/giorgi-gogua.webp?v=1",
  "Gustavo Rodrigues": "img/signings/gustavo-rodrigues.webp?v=1",
  "Henry Bloomfield": "img/signings/henry-bloomfield.webp?v=1",
  "Iaia Camará": "img/signings/iaia-camara.webp?v=2",
  "Jared Franklin": "img/signings/jared-franklin.webp?v=1",
  "Myles Thompson": "img/signings/myles-thompson.webp?v=1",
  "Paul Johnson": "img/signings/paul-johnson.webp?v=1",
  "Pedro Silva": "img/signings/pedro-silva.webp?v=1",
  "Quinton Hamilton": "img/signings/quinton-hamilton.webp?v=1",
  "Rafael Oliveira": "img/signings/rafael-oliveira.webp?v=1",
  "Rodrigo Almeida": "img/signings/rodrigo-almeida.webp?v=1",
  "Rodrigo Jorge": "img/signings/rodrigo-jorge.webp?v=1",
  "Rubinho Mendes": "img/signings/rubinho-mendes.webp?v=1",
  "Tiago Pereira": "img/signings/tiago-pereira.webp?v=1",
  "Vasco d'Oliveira": "img/signings/vasco-d-oliveira.webp?v=1",
  "Wagner Oliveira": "img/signings/wagner-oliveira.webp?v=1",
  "Zekiah Owens": "img/signings/zekiah-owens.webp?v=1",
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
  // players not to show in this strip
  const HIDE = new Set(["Carlos Sanda"]);
  if (Array.isArray(list)) list = list.filter((p) => !HIDE.has(p.full_name));
  if (!Array.isArray(list) || !list.length) return;
  // players with a photo first, the rest at the end
  const out = [...list.filter((p) => PHOTOS[p.full_name]), ...list.filter((p) => !PHOTOS[p.full_name])];
  const card = (p) => `<div class="sg-k"><div class="sg-ph">${PHOTOS[p.full_name] ? `<img src="${PHOTOS[p.full_name]}" alt="" loading="lazy" decoding="async">` : `<span class="sg-ini" aria-hidden="true">${esc(ini(p.full_name))}</span>`}</div>
    <div class="sg-tx"><span class="sg-st">SIGNED</span><span class="sg-n">${flag(p.nationality)}${esc(p.full_name)}${p.position ? " · " + esc(p.position) : ""}</span><span class="sg-cl">${esc(p.current_club)}</span><small>${flag(p.club_country)}${esc([p.league, p.club_country].filter(Boolean).join(" · "))}</small></div></div>`;
  const html = out.map(card).join("");
  row.innerHTML = html + `<div class="sg-dup" aria-hidden="true">${html}</div>`;
  row.style.setProperty("--sg-dur", Math.round(out.length * 4.5) + "s");
  box.querySelector(".sg-count").textContent = `${list.length} players`;
  box.hidden = false;
})();
