// Staff "Agent room": the 10 scheduled agents sit around the table; pick a chair to see that
// agent's latest report on the wall screen. Reports come from agent_reports (one row per agent).
import { $, sb, esc, requireRole, signOut } from "./app.js";

await requireRole("admin");
$("#out").onclick = signOut;

const A = [
  [1,'Morning','Weekdays 8:13','Manhã da agência'],
  [2,'Offers','Mon 10:37','Ofertas em risco'],
  [3,'Scout','Wed 10:17','Scout'],
  [4,'Promises','Weekdays 18:23','Promessas'],
  [5,'Content','On request','Content Studio'],
  [6,'Checker','Fri 11:43','Revisor'],
  [7,'Contracts','On request','Leitor de contratos'],
  [8,'Data','Mon 11:47','Analista de dados'],
  [9,'Finance','Mon 9:29','Finanças'],
  [10,'Placement','Thu 10:11','Colocação'],
];
const P = [[2.8,86,44],[4.3,61.8,40],[17.4,53.3,32],[25.8,50.2,27],[32,48.2,24],
           [97.2,85,44],[94.2,58.4,40],[84.1,52.5,32],[76.1,49.8,27],[70.6,49.1,24]];
const order = [4,3,2,1,0,9,8,7,6,5];   // agent 01 sits at the back left, 05 at the front left

const R = {};
let cur = 0;
const SC = $("#scene");
order.forEach((pi, i) => {
  const [x, y, s] = P[pi], [n, name] = A[i], b = document.createElement("button");
  b.type = "button"; b.className = "seat"; b.dataset.n = n;
  b.style.left = x + "%"; b.style.top = y + "%"; b.style.setProperty("--s", s + "px");
  b.setAttribute("aria-label", "Agent " + n + ", " + name);
  b.innerHTML = String(n).padStart(2, "0") + '<i hidden></i><span class="tag">' + name + "</span>";
  b.onclick = () => speak(i);
  SC.appendChild(b);
});
const when = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }); };
function speak(i) {
  cur = i;
  const [n, name, next, pt] = A[i], r = R[n];
  document.querySelectorAll(".seat").forEach((b) => b.classList.toggle("on", b.dataset.n == n));
  const items = Array.isArray(r?.items) ? r.items.slice(0, 4) : [];
  const body = items.length
    ? "<ol>" + items.map((x, k) => `<li style="animation-delay:${k * 110}ms"><b>${esc(x.title)}</b><span>${esc(x.text)}${x.source ? " <em>· " + esc(x.source) + "</em>" : ""}</span></li>`).join("") + "</ol>"
    : `<p class="empty">${r ? "Nothing new this time." : "No report yet. It speaks after its next run."}</p><ol></ol>`;
  const html = `<div class="hd"><b>${String(n).padStart(2, "0")}</b><div><h2>${name}</h2><div class="meta">${pt}${r?.at ? " · " + esc(when(r.at)) : ""}</div></div></div>${body}<div class="ft"><span>Next: ${next}</span></div>`;
  $("#tv").innerHTML = html; $("#mrep").innerHTML = html;
}
async function load() {
  const { data, error } = await sb.from("agent_reports").select("agent,items,news,at");
  if (error) return;
  for (const k in R) delete R[k];
  (data || []).forEach((r) => { R[r.agent] = r; });
  document.querySelectorAll(".seat").forEach((b) => { b.querySelector("i").hidden = !R[b.dataset.n]?.news; });
  speak(cur);
}
speak(0);
await load();
document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
