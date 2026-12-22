import { $, $$, sb, esc, toast, busy, requireRole, signOut, cmToFeet, signedUrl, videoHtml, POSITIONS, safeLink, salaryOptions } from "./app.js";
import { setPhone } from "./dial.js?v=1";

const { session } = await requireRole("player");
const uid = session.user.id;
$("#out").onclick = signOut;

const form = $("#profile");
// Players fill in their profile; per-game stats are filled in by Full Court.
const NUMERIC = ["height_cm", "weight_kg", "wingspan_cm"];
const FIELDS = ["full_name", "date_of_birth", "nationality", "second_nationality", "passport_eu", "secondary_position",
  "height_cm", "weight_kg", "wingspan_cm", "current_club", "league", "club_country", "availability", "bio", "career"];
// What counts toward "complete"
const KEY_FIELDS = ["position", "date_of_birth", "nationality", "height_cm", "weight_kg", "current_club", "league", "bio", "photo_path", "_video"];

import { setMeasure } from "./measure.js";

$("#posMain").innerHTML = POSITIONS.map((p) => `<label><input type="radio" name="position" value="${p}"><span>${p}</span></label>`).join("");

let player = null;
let videoCount = 0;

async function load() {
  const { data, error } = await sb.from("players").select("*").eq("id", uid).single();
  if (error) { toast("Could not load your profile.", "err"); return; }
  player = data;
  $("#visNote").innerHTML = data.published
    ? `<span class="pill pill-approved">Visible to coaches</span>`
    : `<span class="pill pill-pending">Under review</span> Complete your profile and save it: Full Court checks it and then makes it visible to coaches.`;
  const { data: contact } = await sb.from("player_contacts").select("phone, whatsapp").eq("player_id", uid).maybeSingle();
  setPhone(form.elements.phone, contact?.phone ?? "");
  form.elements.whatsapp.checked = !!contact?.whatsapp;
  const { data: sal } = await sb.from("player_salary").select("band").eq("player_id", uid).maybeSingle();
  $("#salaryBand").innerHTML = salaryOptions(sal?.band ?? "");
  for (const f of FIELDS) {
    const el = form.elements[f];
    if (!el) continue;
    const v = data[f];
    el.value = v === null || v === undefined ? "" : String(v);
  }
  for (const box of $$(".measure")) setMeasure(box, data[box.dataset.field]);
  if (data.position) form.querySelector(`input[name=position][value="${data.position}"]`).checked = true;
  $("#who").textContent = data.full_name;
  $("#pname").textContent = data.full_name;
  $("#initials").textContent = initials(data.full_name);
  await showPhoto();
  await loadVideos();
}

function initials(n) { return (n || "").split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join(""); }

async function showPhoto() {
  const url = await signedUrl(player.photo_path);
  const el = $("#photo");
  if (url) { el.style.backgroundImage = `url("${url}")`; $("#initials").textContent = ""; }
  updatePct();
}

function updatePct() {
  const vals = { ...player, _video: videoCount > 0 };
  const done = KEY_FIELDS.filter((k) => vals[k] !== null && vals[k] !== undefined && vals[k] !== "" && vals[k] !== false).length;
  const pct = Math.round((done / KEY_FIELDS.length) * 100);
  $("#pct").textContent = `${pct}%`;
  $("#bar").style.width = `${pct}%`;
}

form.addEventListener("input", () => { $("#saved").textContent = "You have unsaved changes."; });

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!form.checkValidity()) { form.reportValidity(); return; }
  const row = {};
  for (const f of FIELDS) {
    const raw = form.elements[f].value.trim();
    if (f === "passport_eu") row[f] = raw === "" ? null : raw === "true";
    else if (NUMERIC.includes(f)) row[f] = raw === "" ? null : Number(raw);
    else row[f] = raw === "" ? null : raw;
  }
  row.position = form.querySelector("input[name=position]:checked")?.value ?? null;
  if (!row.full_name) { toast("Your name can't be empty.", "err"); return; }
  if (row.height_cm != null && (row.height_cm < 140 || row.height_cm > 240)) { toast("Please check your height.", "err"); return; }
  if (row.wingspan_cm != null && (row.wingspan_cm < 140 || row.wingspan_cm > 260)) { toast("Please check your wingspan.", "err"); return; }
  if (row.weight_kg != null && (row.weight_kg < 40 || row.weight_kg > 180)) { toast("Please check your weight.", "err"); return; }
  const btn = form.querySelector("button[type=submit]");
  busy(btn, true);
  const { data, error } = await sb.from("players").update(row).eq("id", uid).select().single();
  const phone = form.elements.phone.value.trim() || null;
  const { error: ce } = error ? { error: null } : await sb.from("player_contacts").upsert({ player_id: uid, phone, whatsapp: !!phone && form.elements.whatsapp.checked }, { onConflict: "player_id" });
  const band = form.elements.salary_band.value;
  const { error: se } = error || ce ? { error: null } : band === ""
    ? await sb.from("player_salary").delete().eq("player_id", uid)
    : await sb.from("player_salary").upsert({ player_id: uid, band: +band, updated_at: new Date().toISOString() }, { onConflict: "player_id" });
  busy(btn, false);
  if (ce || se) { toast((ce || se).message, "err"); return; }
  if (error) { toast(error.message.includes("check") ? "Some values are out of range. Please check the numbers." : error.message, "err"); return; }
  player = data;
  $("#pname").textContent = data.full_name;
  $("#saved").textContent = `Saved at ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.`;
  updatePct();
  toast("Profile saved.");
});

$("#photoFile").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) { toast("Photo must be under 10 MB.", "err"); return; }
  const ext = file.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${uid}/photo-${Date.now()}.${ext}`;
  toast("Uploading photo…");
  const { error } = await sb.storage.from("player-media").upload(path, file, { contentType: file.type });
  if (error) { toast(error.message, "err"); return; }
  const old = player.photo_path;
  const { error: e2 } = await sb.from("players").update({ photo_path: path }).eq("id", uid);
  if (e2) { toast(e2.message, "err"); return; }
  if (old) await sb.storage.from("player-media").remove([old]);
  player.photo_path = path;
  await showPhoto();
  toast("Photo updated.");
});

async function loadVideos() {
  const { data } = await sb.from("player_videos").select("*").eq("player_id", uid).order("created_at", { ascending: false });
  videoCount = data?.length ?? 0;
  updatePct();
  const box = $("#videos");
  if (!videoCount) { box.innerHTML = `<p class="muted">No videos yet.</p>`; return; }
  const srcs = await Promise.all(data.map((v) => (v.kind === "upload" ? signedUrl(v.storage_path) : null)));
  box.innerHTML = data.map((v, i) => `<div class="video">${videoHtml(v, srcs[i])}<div class="cap"><b>${esc(v.title)}</b><button class="btn btn-danger btn-sm" data-del="${v.id}">Remove</button></div></div>`).join("");
  $$("[data-del]", box).forEach((b) => b.addEventListener("click", async () => {
    if (!confirm("Remove this video?")) return;
    const v = data.find((x) => x.id === b.dataset.del);
    const { error } = await sb.from("player_videos").delete().eq("id", v.id);
    if (error) return toast(error.message, "err");
    if (v.storage_path) await sb.storage.from("player-media").remove([v.storage_path]);
    loadVideos();
  }));
}

$("#addLink").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target;
  const url = safeLink(f.url.value.trim());
  if (!url) return toast("Enter a full link starting with https://", "err");
  const { error } = await sb.from("player_videos").insert({ player_id: uid, kind: "link", title: f.title.value.trim(), url });
  if (error) return toast(error.message, "err");
  f.reset();
  toast("Video added.");
  loadVideos();
});

$("#addUpload").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target;
  const file = f.file.files[0];
  if (!file) return;
  if (file.size > 50 * 1024 * 1024) return toast("Files must be 50 MB or less. For longer videos, upload to YouTube and add the link.", "err");
  const btn = f.querySelector("button");
  busy(btn, true, "Uploading…");
  const ext = file.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "") || "mp4";
  const path = `${uid}/video-${Date.now()}.${ext}`;
  const { error } = await sb.storage.from("player-media").upload(path, file, { contentType: file.type });
  if (error) { busy(btn, false); return toast(error.message, "err"); }
  const { error: e2 } = await sb.from("player_videos").insert({ player_id: uid, kind: "upload", title: f.title.value.trim(), storage_path: path });
  busy(btn, false);
  if (e2) { await sb.storage.from("player-media").remove([path]); return toast(e2.message, "err"); }
  f.reset();
  toast("Video uploaded.");
  loadVideos();
});

load();
