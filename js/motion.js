// Small interface animations shared by the request forms, the Coach Portal and the dashboard.
// All of them fall back to no motion when the visitor asks for reduced motion (see style.css).
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const CHECK = '<svg class="mx-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

// ── Button to progress ─────────────────────────────────────────────
// const p = progress(btn, "Sending…"); await work(); await p.done("Request sent"); (or p.fail())
// The bar runs to ~85% while we wait, then finishes quickly and shows a check.
export function progress(btn, label = "Sending…", { eta = 1100 } = {}) {
  const old = btn.innerHTML, w = btn.offsetWidth;
  btn.classList.add("mx-prog");
  btn.style.minWidth = w + "px";
  btn.style.setProperty("--mx-eta", eta + "ms");
  btn.disabled = true;
  btn.setAttribute("aria-busy", "true");
  btn.innerHTML = `<span class="mx-fill"></span><span class="mx-lbl"></span>`;
  const fill = btn.querySelector(".mx-fill"), lbl = btn.querySelector(".mx-lbl");
  lbl.textContent = label;
  requestAnimationFrame(() => requestAnimationFrame(() => fill.classList.add("run")));
  const reset = () => { btn.classList.remove("mx-prog", "mx-done"); btn.style.minWidth = ""; btn.innerHTML = old; btn.disabled = false; btn.removeAttribute("aria-busy"); };
  return {
    async done(text = "Done", hold = 650) {
      fill.classList.add("end");
      await wait(160);
      btn.classList.add("mx-done");
      lbl.innerHTML = CHECK;
      lbl.append(document.createTextNode(text));
      btn.removeAttribute("aria-busy");
      await wait(hold);
    },
    fail: reset,
    reset,
  };
}

// ── Hold to confirm ────────────────────────────────────────────────
// Turns a button into "hold for 1 second". onDone runs once the bar is full.
// Works with mouse, touch and keyboard (hold Space or Enter).
export function hold(btn, onDone, { ms = 1000, doneText = "Done" } = {}) {
  if (btn.dataset.mxHold) return;
  btn.dataset.mxHold = "1";
  btn.classList.add("mx-hold");
  const text = btn.textContent.trim();
  btn.innerHTML = `<span class="mx-fill"></span><span class="mx-lbl"></span>`;
  btn.querySelector(".mx-lbl").textContent = text;
  btn.style.setProperty("--mx-ms", ms + "ms");
  if (!btn.title) btn.title = "Press and hold to confirm";
  let t = null;
  const start = (e) => {
    if (btn.disabled || btn.classList.contains("ok")) return;
    if (e.type === "keydown" && (e.repeat || (e.key !== " " && e.key !== "Enter"))) return;
    if (e.type === "pointerdown" && e.button !== 0) return;
    e.preventDefault();
    btn.classList.add("on");
    t = setTimeout(async () => {
      t = null; btn.classList.remove("on"); btn.classList.add("ok");
      btn.querySelector(".mx-lbl").textContent = doneText;
      try { navigator.vibrate?.(15); } catch { /* not supported */ }
      try { await onDone(); } finally { /* the caller re-renders or resets */ }
    }, ms);
  };
  const stop = () => {
    if (!t) return;
    clearTimeout(t); t = null; btn.classList.remove("on");
    btn.classList.add("mx-nudge"); setTimeout(() => btn.classList.remove("mx-nudge"), 400);
  };
  btn.addEventListener("pointerdown", start);
  btn.addEventListener("keydown", start);
  ["pointerup", "pointerleave", "pointercancel", "blur", "keyup"].forEach((x) => btn.addEventListener(x, stop));
  btn.addEventListener("click", (e) => e.preventDefault());
  btn.addEventListener("contextmenu", (e) => e.preventDefault());
  btn.mxReset = () => { btn.classList.remove("ok", "on"); btn.querySelector(".mx-lbl").textContent = text; };
}

// The "removed" effect for a row once its hold finished.
export async function collapse(el) {
  el.style.maxHeight = el.offsetHeight + "px";
  el.offsetHeight;
  el.classList.add("mx-gone");
  await wait(380);
}

// ── Tap pill glide ─────────────────────────────────────────────────
// A pill slides under whichever button in `group` is selected (aria-selected / aria-pressed),
// so the existing code keeps setting those attributes and the pill follows.
export function glide(group) {
  if (!group || group.querySelector(":scope > .mx-glide")) return;
  group.classList.add("mx-pills");
  const pill = document.createElement("span");
  pill.className = "mx-glide"; pill.setAttribute("aria-hidden", "true");
  group.prepend(pill);
  const sel = () => group.querySelector(':scope > [aria-selected="true"], :scope > [aria-pressed="true"]');
  let first = true;
  const place = () => {
    if (!pill.isConnected) group.prepend(pill); // the buttons were redrawn with innerHTML
    const b = sel();
    if (!b || !b.offsetWidth) { pill.style.opacity = "0"; return; }
    if (first) pill.style.transition = "none";
    pill.style.opacity = "1";
    pill.style.transform = `translate(${b.offsetLeft}px, ${b.offsetTop}px)`;
    pill.style.width = b.offsetWidth + "px";
    pill.style.height = b.offsetHeight + "px";
    if (first) { pill.offsetWidth; pill.style.transition = ""; first = false; }
  };
  new MutationObserver(place).observe(group, { subtree: true, attributes: true, attributeFilter: ["aria-selected", "aria-pressed"], childList: true, characterData: true });
  new ResizeObserver(place).observe(group);
  document.fonts?.ready.then(place);
  place();
  return place;
}

// ── Search expand ──────────────────────────────────────────────────
// Wraps an existing <input> so it shows as a magnifier that opens into the field.
export function searchExpand(input, { label = "Search" } = {}) {
  if (!input || input.closest(".mx-search")) return;
  const box = document.createElement("div");
  box.className = "mx-search";
  input.before(box);
  box.innerHTML = `<button type="button" class="mx-sbtn" aria-label="${label}" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg></button>`;
  box.append(input);
  input.classList.remove("grow");
  const btn = box.querySelector("button");
  const set = (on) => { box.classList.toggle("open", on); btn.setAttribute("aria-expanded", String(on)); input.tabIndex = on ? 0 : -1; };
  const open = () => { set(true); input.focus(); }; // focus right away so phones open the keyboard
  const close = () => { if (!input.value) set(false); };
  set(!!input.value);
  btn.addEventListener("click", () => box.classList.contains("open") ? (input.value ? input.focus() : set(false)) : open());
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { input.value = ""; input.dispatchEvent(new Event("input", { bubbles: true })); set(false); btn.focus(); }
  });
  input.addEventListener("blur", () => setTimeout(() => { if (!box.contains(document.activeElement)) close(); }, 120));
  return box;
}

// ── Skeleton handoff ───────────────────────────────────────────────
// Placeholder cards / rows with the same shape as the real ones; the real ones fade in.
export const skCards = (n = 8, cls = "") => Array.from({ length: n }, () =>
  `<div class="mx-sk mx-skcard ${cls}" aria-hidden="true"><div class="mx-skimg"></div><div class="mx-skcap"><i style="width:72%"></i><i style="width:48%"></i></div></div>`).join("");
export const skRows = (n = 8) => Array.from({ length: n }, () =>
  `<div class="mx-sk mx-skrow" aria-hidden="true"><i class="mx-skav"></i><span><i style="width:38%"></i><i style="width:62%"></i></span></div>`).join("");
// Call after drawing the real content into `el` to fade its children in, one after another.
export function handoff(el, selector = ":scope > *") {
  el.querySelectorAll(selector).forEach((c, i) => { if (i < 24) { c.classList.add("mx-in"); c.style.animationDelay = i * 40 + "ms"; } });
}
