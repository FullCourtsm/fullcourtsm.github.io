import { $, callFn, formData, toast, salaryOptions } from "./app.js";
import { progress } from "./motion.js?v=1";
import "./dial.js?v=1";

// A YouTube video link (watch, youtu.be, shorts, live or embed).
const isYouTube = (url) => {
  try {
    const u = new URL(String(url).trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const h = u.hostname.replace(/^www\.|^m\./, "");
    if (h === "youtu.be") return u.pathname.length > 1;
    return h === "youtube.com" && (!!u.searchParams.get("v") || /^\/(shorts|live|embed)\/[\w-]+/.test(u.pathname));
  } catch { return false; }
};

const form = $("#req");
if ($("#salary_band")) { $("#salary_band").innerHTML = salaryOptions("").replace("Not set", "Prefer not to say"); await import("./measure.js"); }
form.elements.links?.addEventListener("input", (e) => e.target.setCustomValidity(""));

// Media day photo: shrink in the browser (long side 1800 px, JPEG) so the upload stays small.
let mediaPhoto = null;
const mp = $("#media_photo");
mp?.addEventListener("change", async () => {
  const f = mp.files?.[0], box = mp.closest(".media-drop");
  mediaPhoto = null;
  if (!f) return;
  try {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    mediaPhoto = c.toDataURL("image/jpeg", 0.88);
    updateProgress();
    box.classList.remove("missing");
    const img = box.querySelector("img"); img.src = mediaPhoto; img.hidden = false;
    box.querySelector("b").textContent = "Photo added · change";
  } catch {
    mp.value = "";
    toast("We couldn't read that photo. Please try a JPG or PNG.", "err");
  }
});
// Progress on the player form: how many of the required parts are filled in.
const fprog = $("#fprog");
const updateProgress = () => {
  if (!fprog) return;
  const el = form.elements, has = (n) => !!(el[n] && String(el[n].value || "").trim());
  const checks = [has("full_name"), has("email") && el.email.checkValidity(), has("date_of_birth"), has("country"),
    !!form.querySelector('input[name="position"]:checked'), !!$('input[name="height_cm"]')?.value, has("club"),
    has("availability"), has("links") && isYouTube(el.links.value), !!mediaPhoto];
  const n = checks.filter(Boolean).length, total = checks.length;
  $("#fprogTxt").textContent = n === total ? "All set, ready to send" : `${n} of ${total} done`;
  const bar = fprog.querySelector(".fprog-bar");
  bar.setAttribute("aria-valuenow", n); bar.querySelector("i").style.transform = `scaleX(${n / total})`;
  fprog.classList.toggle("full", n === total);
};
form.addEventListener("input", updateProgress);
form.addEventListener("change", () => setTimeout(updateProgress, 0));
updateProgress();

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const yt = form.elements.links;
  if (yt && yt.required) yt.setCustomValidity(yt.value.trim() && !isYouTube(yt.value) ? "Please paste a YouTube video link (youtube.com or youtu.be)." : "");
  if (!form.checkValidity()) {
    form.reportValidity();
    return;
  }
  if (mp && !mediaPhoto) {
    toast("Please add a media day photo.", "err");
    mp.closest(".media-drop").classList.add("missing");
    mp.closest(".media-drop").scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  const btn = form.querySelector("button[type=submit]");
  const data = formData(form);
  if (form.elements.whatsapp) data.whatsapp = form.elements.whatsapp.checked;
  if (mediaPhoto) data.media_photo = mediaPhoto;
  try { const src = sessionStorage.getItem("fc-src"); if (src) data.source = src; } catch {}
  if ($("#salary_band") && !$('input[name="height_cm"]').value) { toast("Please add your height.", "err"); return; }
  const pr = progress(btn, "Sending…");
  try {
    const res = await callFn("submit-request", data);
    await pr.done(data.kind === "coach" ? "Request sent" : "Sent");
    form.classList.add("hidden");
    const done = $("#done");
    if (res.duplicate && data.kind === "player") {
      done.querySelector("h2").textContent = res.status === "approved" ? "You're already with us" : "We already have your information";
      done.querySelector("p").textContent = "We'll be in touch with you directly.";
    } else if (res.duplicate) {
      done.querySelector("h2").textContent = res.status === "approved" ? "You're already approved" : "Request already received";
      done.querySelector("p").innerHTML = res.status === "approved"
        ? 'This email already has access. <a href="login.html">Log in</a>, or use "Forgot password" there to get a new link.'
        : "We already have a request with this email and will get back to you soon.";
    }
    done.classList.remove("hidden");
    done.scrollIntoView({ behavior: "smooth", block: "center" });
  } catch (err) {
    toast(err.message, "err");
    pr.fail();
  }
});
