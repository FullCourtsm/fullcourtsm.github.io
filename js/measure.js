import { $$, cmToFeet } from "./app.js";

// ---------- Height / wingspan in cm or ft-in, weight in kg or lbs: the other unit is shown automatically ----------
const UNIT_KEY = "fcUnits";
const units = (() => { try { return JSON.parse(localStorage.getItem(UNIT_KEY)) || {}; } catch { return {}; } })();
units.len ||= "cm"; units.mass ||= "kg";
for (const box of $$(".measure")) {
  const f = box.dataset.field, len = box.dataset.kind === "len";
  box.insertAdjacentHTML("beforeend", `<input type="hidden" name="${f}">
    <div class="unit-row">
      ${len ? `<input class="u-metric" type="number" min="100" max="260" placeholder="cm" aria-label="${f} in cm">
        <span class="u-imp"><input class="u-ft" type="number" min="3" max="8" placeholder="ft" aria-label="feet"><input class="u-in" type="number" min="0" max="11.9" step="0.5" placeholder="in" aria-label="inches"></span>`
      : `<input class="u-metric" type="number" min="35" max="200" step="0.5" placeholder="kg" aria-label="weight in kg"><input class="u-imp" type="number" min="77" max="440" placeholder="lbs" aria-label="weight in lbs">`}
      <select class="u-sel" aria-label="unit">${len ? `<option value="cm">cm</option><option value="ft">ft / in</option>` : `<option value="kg">kg</option><option value="lbs">lbs</option>`}</select>
    </div>`);
}
const KG_LB = 2.20462;
function setMeasure(box, metric) { // metric: cm or kg, or null
  const len = box.dataset.kind === "len", hid = box.querySelector("input[type=hidden]");
  hid.value = metric == null || metric === "" || isNaN(metric) ? "" : String(Math.round(metric * (len ? 1 : 10)) / (len ? 1 : 10));
  const v = hid.value === "" ? null : Number(hid.value);
  const imperial = box.querySelector(".u-sel").value !== (len ? "cm" : "kg");
  if (len) {
    if (!imperial) box.querySelector(".u-metric").value = v ?? "";
    else { const i = v == null ? null : v / 2.54; box.querySelector(".u-ft").value = i == null ? "" : Math.floor(i / 12); box.querySelector(".u-in").value = i == null ? "" : Math.round((i % 12) * 2) / 2; }
    box.querySelector(".conv").textContent = v == null ? "" : imperial ? `= ${Math.round(v)} cm` : `= ${cmToFeet(v)}`;
  } else {
    if (!imperial) box.querySelector(".u-metric").value = v ?? ""; else box.querySelector(".u-imp").value = v == null ? "" : Math.round(v * KG_LB);
    box.querySelector(".conv").textContent = v == null ? "" : imperial ? `= ${v} kg` : `= ${Math.round(v * KG_LB)} lbs`;
  }
}
function showUnits(box) {
  const len = box.dataset.kind === "len", imperial = box.querySelector(".u-sel").value !== (len ? "cm" : "kg");
  box.querySelector(".u-metric").hidden = imperial; box.querySelector(".u-imp").hidden = !imperial;
}
for (const box of $$(".measure")) {
  const len = box.dataset.kind === "len", sel = box.querySelector(".u-sel");
  sel.value = len ? units.len : units.mass;
  showUnits(box);
  sel.addEventListener("change", () => {
    if (len) units.len = sel.value; else units.mass = sel.value;
    localStorage.setItem(UNIT_KEY, JSON.stringify(units));
    for (const b of $$(`.measure[data-kind="${box.dataset.kind}"]`)) { b.querySelector(".u-sel").value = sel.value; showUnits(b); setMeasure(b, b.querySelector("input[type=hidden]").value); }
  });
  box.addEventListener("input", (e) => {
    if (e.target === sel) return;
    if (len) {
      if (sel.value === "cm") setMeasureKeep(box, box.querySelector(".u-metric").value === "" ? null : Number(box.querySelector(".u-metric").value), ".u-metric");
      else { const ft = box.querySelector(".u-ft").value, inch = box.querySelector(".u-in").value; setMeasureKeep(box, ft === "" && inch === "" ? null : (Number(ft || 0) * 12 + Number(inch || 0)) * 2.54, ".u-ft,.u-in"); }
    } else {
      if (sel.value === "kg") setMeasureKeep(box, box.querySelector(".u-metric").value === "" ? null : Number(box.querySelector(".u-metric").value), ".u-metric");
      else setMeasureKeep(box, box.querySelector(".u-imp").value === "" ? null : Number(box.querySelector(".u-imp").value) / KG_LB, ".u-imp");
    }
  });
}
// While typing, only update the hidden value and the conversion, not the boxes being typed in.
function setMeasureKeep(box, metric, typing) {
  const keep = [...box.querySelectorAll(typing)].map((el) => [el, el.value]);
  setMeasure(box, metric);
  keep.forEach(([el, v]) => { el.value = v; });
}
export { setMeasure };
