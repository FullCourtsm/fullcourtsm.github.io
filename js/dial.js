// Phone fields with a country calling code picker (flag + code, searchable).
// Markup: <div class="tel-wa"><input type="tel" name="phone" ...> ...</div>
// The visible input keeps the national number; a hidden input with the original name holds "+351 912 345 678".
const C = `pt Portugal 351|ie Ireland 353|de Germany 49|ua Ukraine 380|us United States 1|es Spain 34|fr France 33|gb United Kingdom 44|it Italy 39|
af Afghanistan 93|al Albania 355|dz Algeria 213|ad Andorra 376|ao Angola 244|ag Antigua and Barbuda 1|ar Argentina 54|am Armenia 374|au Australia 61|at Austria 43|az Azerbaijan 994|
bs Bahamas 1|bh Bahrain 973|bd Bangladesh 880|bb Barbados 1|by Belarus 375|be Belgium 32|bz Belize 501|bj Benin 229|bt Bhutan 975|bo Bolivia 591|ba Bosnia and Herzegovina 387|bw Botswana 267|br Brazil 55|bn Brunei 673|bg Bulgaria 359|bf Burkina Faso 226|bi Burundi 257|
kh Cambodia 855|cm Cameroon 237|ca Canada 1|cv Cape Verde 238|cf Central African Republic 236|td Chad 235|cl Chile 56|cn China 86|co Colombia 57|km Comoros 269|cg Congo 242|cd Congo (DR) 243|cr Costa Rica 506|ci Côte d'Ivoire 225|hr Croatia 385|cu Cuba 53|cy Cyprus 357|cz Czechia 420|
dk Denmark 45|dj Djibouti 253|dm Dominica 1|do Dominican Republic 1|ec Ecuador 593|eg Egypt 20|sv El Salvador 503|gq Equatorial Guinea 240|er Eritrea 291|ee Estonia 372|sz Eswatini 268|et Ethiopia 251|
fj Fiji 679|fi Finland 358|ga Gabon 241|gm Gambia 220|ge Georgia 995|gh Ghana 233|gr Greece 30|gd Grenada 1|gt Guatemala 502|gn Guinea 224|gw Guinea-Bissau 245|gy Guyana 592|
ht Haiti 509|hn Honduras 504|hk Hong Kong 852|hu Hungary 36|is Iceland 354|in India 91|id Indonesia 62|ir Iran 98|iq Iraq 964|il Israel 972|jm Jamaica 1|jp Japan 81|jo Jordan 962|
kz Kazakhstan 7|ke Kenya 254|xk Kosovo 383|kw Kuwait 965|kg Kyrgyzstan 996|la Laos 856|lv Latvia 371|lb Lebanon 961|ls Lesotho 266|lr Liberia 231|ly Libya 218|li Liechtenstein 423|lt Lithuania 370|lu Luxembourg 352|
mo Macau 853|mg Madagascar 261|mw Malawi 265|my Malaysia 60|mv Maldives 960|ml Mali 223|mt Malta 356|mr Mauritania 222|mu Mauritius 230|mx Mexico 52|md Moldova 373|mc Monaco 377|mn Mongolia 976|me Montenegro 382|ma Morocco 212|mz Mozambique 258|mm Myanmar 95|
na Namibia 264|np Nepal 977|nl Netherlands 31|nz New Zealand 64|ni Nicaragua 505|ne Niger 227|ng Nigeria 234|mk North Macedonia 389|no Norway 47|om Oman 968|
pk Pakistan 92|ps Palestine 970|pa Panama 507|pg Papua New Guinea 675|py Paraguay 595|pe Peru 51|ph Philippines 63|pl Poland 48|pr Puerto Rico 1|qa Qatar 974|
ro Romania 40|ru Russia 7|rw Rwanda 250|kn Saint Kitts and Nevis 1|lc Saint Lucia 1|vc Saint Vincent 1|sm San Marino 378|st São Tomé and Príncipe 239|sa Saudi Arabia 966|sn Senegal 221|rs Serbia 381|sc Seychelles 248|sl Sierra Leone 232|sg Singapore 65|sk Slovakia 421|si Slovenia 386|so Somalia 252|za South Africa 27|kr South Korea 82|ss South Sudan 211|lk Sri Lanka 94|sd Sudan 249|sr Suriname 597|se Sweden 46|ch Switzerland 41|sy Syria 963|
tw Taiwan 886|tj Tajikistan 992|tz Tanzania 255|th Thailand 66|tl Timor-Leste 670|tg Togo 228|tt Trinidad and Tobago 1|tn Tunisia 216|tr Türkiye 90|tm Turkmenistan 993|
ug Uganda 256|ae United Arab Emirates 971|uy Uruguay 598|uz Uzbekistan 998|ve Venezuela 58|vn Vietnam 84|ye Yemen 967|zm Zambia 260|zw Zimbabwe 263`;
export const COUNTRIES = C.split("|").map((s) => { const t = s.trim().split(" "); return { iso: t[0], name: t.slice(1, -1).join(" "), code: "+" + t[t.length - 1] }; });
const TOP = 9; // the agency's markets first
const DEFAULT = "pt";
const byIso = Object.fromEntries(COUNTRIES.map((c) => [c.iso, c]));
const flagImg = (c) => `<img src="img/flags/${c.iso}.svg" alt="" width="20" height="15">`;
const esc = (s) => String(s).replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[x]));

// "+351 912…" → { c, rest }. Longest matching code wins; shared codes (+1, +7) keep the current country if it fits.
function detect(v, current) {
  const d = String(v || "").replace(/^00/, "+").replace(/[^\d+]/g, "");
  if (!d.startsWith("+")) return null;
  if (current && d.startsWith(current.code)) return current;
  let best = null;
  for (const c of COUNTRIES) if (d.startsWith(c.code) && (!best || c.code.length > best.code.length)) best = c;
  return best;
}

export function enhancePhone(input) {
  if (!input || input._dial) return input?._dial;
  const name = input.name;
  const hidden = document.createElement("input");
  hidden.type = "hidden"; if (name) hidden.name = name;
  input.removeAttribute("name");
  input.type = "tel"; input.inputMode = "tel"; input.autocomplete = "tel-national";
  if (/^\+?\d/.test(input.placeholder || "")) input.placeholder = "912 345 678";
  const box = document.createElement("div"); box.className = "dial";
  box.innerHTML = `<button type="button" class="dial-btn" aria-haspopup="listbox" aria-expanded="false"></button>
    <div class="dial-pop" hidden><input type="search" class="dial-q" placeholder="Search country or code" aria-label="Search country or code" autocomplete="off"><ul role="listbox" tabindex="-1"></ul></div>`;
  input.before(box); box.after(input); input.after(hidden);
  const btn = box.querySelector(".dial-btn"), pop = box.querySelector(".dial-pop"), q = box.querySelector(".dial-q"), ul = box.querySelector("ul");
  let cur = byIso[DEFAULT];
  const sync = () => {
    const raw = input.value.trim();
    const own = detect(raw, cur);
    hidden.value = !raw.replace(/[^\d]/g, "") ? "" : own ? raw.replace(/^00/, "+") : `${cur.code} ${raw.replace(/^0+(?=\d)/, cur.iso === "it" ? "0" : "")}`;
    btn.innerHTML = `${flagImg(cur)}<span>${cur.code}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg>`;
    btn.setAttribute("aria-label", `Country code: ${cur.name} ${cur.code}`);
  };
  const setCountry = (c) => { cur = c; sync(); };
  const list = (term) => {
    const t = term.trim().toLowerCase().replace(/^00/, "+");
    const all = t ? COUNTRIES.filter((c) => c.name.toLowerCase().includes(t) || c.code.includes(t.replace(/^\+?/, "+")) || c.iso === t)
      : [...COUNTRIES.slice(0, TOP), ...COUNTRIES.slice(TOP).sort((a, b) => a.name.localeCompare(b.name))];
    ul.innerHTML = all.map((c, i) => `<li role="option" data-iso="${c.iso}" aria-selected="${c === cur}"${!t && i === TOP - 1 ? ' class="sep"' : ""}>${flagImg(c)}<span>${esc(c.name)}</span><b>${c.code}</b></li>`).join("") || '<li class="none">No country found</li>';
    hi = all.length ? 0 : -1; mark();
  };
  let hi = -1;
  const opts = () => [...ul.querySelectorAll("[data-iso]")];
  const mark = () => opts().forEach((li, i) => li.classList.toggle("hi", i === hi));
  const open = () => { pop.hidden = false; btn.setAttribute("aria-expanded", "true"); q.value = ""; list(""); q.focus(); ul.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" }); };
  const close = (focusBtn) => { pop.hidden = true; btn.setAttribute("aria-expanded", "false"); if (focusBtn) btn.focus(); };
  const choose = (iso) => {
    const c = byIso[iso]; if (!c) return;
    const own = detect(input.value, cur); if (own) input.value = input.value.replace(/^\s*(\+|00)\d*/, "").trim() || "";
    setCountry(c); close(); input.focus();
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };
  btn.addEventListener("click", () => (pop.hidden ? open() : close(true)));
  q.addEventListener("input", () => list(q.value));
  q.addEventListener("keydown", (e) => {
    const o = opts();
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); hi = Math.max(0, Math.min(o.length - 1, hi + (e.key === "ArrowDown" ? 1 : -1))); mark(); o[hi]?.scrollIntoView({ block: "nearest" }); }
    else if (e.key === "Enter") { e.preventDefault(); if (o[hi]) choose(o[hi].dataset.iso); }
    else if (e.key === "Escape") { e.preventDefault(); close(true); }
  });
  ul.addEventListener("click", (e) => { const li = e.target.closest("[data-iso]"); if (li) choose(li.dataset.iso); });
  document.addEventListener("click", (e) => { if (!pop.hidden && !box.contains(e.target)) close(); });
  input.addEventListener("input", () => {
    const own = detect(input.value, null);
    if (own && own !== cur && !(own.code === cur.code)) setCountry(own); else sync();
  });
  const api = {
    get value() { sync(); return hidden.value; },
    set(v) {
      const s = String(v || "").trim(), own = detect(s, cur);
      if (own) { cur = own; input.value = s.replace(/^00/, "+").slice(own.code.length).trim(); } else input.value = s;
      sync();
    },
  };
  input._dial = hidden._dial = api;
  if (input.value) api.set(input.value); else sync();
  return api;
}
export const phoneValue = (el) => (el?._dial ? el._dial.value : String(el?.value || "").trim());
export const setPhone = (el, v) => (el?._dial ? el._dial.set(v) : (el.value = v ?? ""));
export const enhanceAll = (root = document) => root.querySelectorAll('.tel-wa input[type="tel"], .tel-wa input[name="phone"]').forEach(enhancePhone);
enhanceAll();
