// Offer form helpers: every country (type to filter), the basketball leagues of the chosen country,
// clubs from the database, and housing / meals toggles.
export const COUNTRIES = ["Afghanistan","Albania","Algeria","Andorra","Angola","Antigua and Barbuda","Argentina","Armenia","Australia","Austria","Azerbaijan","Bahamas","Bahrain","Bangladesh","Barbados","Belarus","Belgium","Belize","Benin","Bhutan","Bolivia","Bosnia and Herzegovina","Botswana","Brazil","Brunei","Bulgaria","Burkina Faso","Burundi","Cabo Verde","Cambodia","Cameroon","Canada","Central African Republic","Chad","Chile","China","Colombia","Comoros","Congo","Costa Rica","Côte d'Ivoire","Croatia","Cuba","Cyprus","Czechia","DR Congo","Denmark","Djibouti","Dominica","Dominican Republic","Ecuador","Egypt","El Salvador","England","Equatorial Guinea","Eritrea","Estonia","Eswatini","Ethiopia","Fiji","Finland","France","Gabon","Gambia","Georgia","Germany","Ghana","Greece","Grenada","Guatemala","Guinea","Guinea-Bissau","Guyana","Haiti","Honduras","Hong Kong","Hungary","Iceland","India","Indonesia","Iran","Iraq","Ireland","Israel","Italy","Jamaica","Japan","Jordan","Kazakhstan","Kenya","Kosovo","Kuwait","Kyrgyzstan","Laos","Latvia","Lebanon","Lesotho","Liberia","Libya","Liechtenstein","Lithuania","Luxembourg","Madagascar","Malawi","Malaysia","Maldives","Mali","Malta","Mauritania","Mauritius","Mexico","Moldova","Monaco","Mongolia","Montenegro","Morocco","Mozambique","Myanmar","Namibia","Nepal","Netherlands","New Zealand","Nicaragua","Niger","Nigeria","North Macedonia","Northern Ireland","Norway","Oman","Pakistan","Panama","Papua New Guinea","Paraguay","Peru","Philippines","Poland","Portugal","Puerto Rico","Qatar","Romania","Russia","Rwanda","Saint Lucia","San Marino","São Tomé and Príncipe","Saudi Arabia","Scotland","Senegal","Serbia","Seychelles","Sierra Leone","Singapore","Slovakia","Slovenia","Somalia","South Africa","South Korea","South Sudan","Spain","Sri Lanka","Sudan","Suriname","Sweden","Switzerland","Syria","Taiwan","Tajikistan","Tanzania","Thailand","Togo","Trinidad and Tobago","Tunisia","Turkey","Turkmenistan","Uganda","Ukraine","United Arab Emirates","United Kingdom","United States","Uruguay","Uzbekistan","Venezuela","Vietnam","Wales","Yemen","Zambia","Zimbabwe"];

export const LEAGUES = {
  "Portugal": ["Liga Betclic", "Proliga", "CN1", "CN2"],
  "Spain": ["Liga ACB", "Primera FEB", "Segunda FEB", "Tercera FEB", "Liga EBA"],
  "Germany": ["BBL", "ProA", "ProB", "1. Regionalliga", "2. Regionalliga"],
  "France": ["Betclic Élite", "Élite 2 (Pro B)", "Nationale 1", "Nationale 2", "Nationale 3"],
  "Italy": ["Serie A", "Serie A2", "Serie B Nazionale", "Serie B Interregionale"],
  "Ireland": ["Super League", "National League Division 1"],
  "United Kingdom": ["Super League Basketball", "NBL Division 1", "NBL Division 2"],
  "England": ["Super League Basketball", "NBL Division 1", "NBL Division 2"],
  "Scotland": ["Super League Basketball", "Scottish Men's National League"],
  "Ukraine": ["Superleague", "Higher League"],
  "Poland": ["Orlen Basket Liga", "1. Liga", "2. Liga"],
  "Greece": ["Greek Basketball League", "Elite League"],
  "Turkey": ["Basketbol Süper Ligi", "Türkiye Basketbol Ligi"],
  "Belgium": ["BNXT League", "Top Division Men 1"],
  "Netherlands": ["BNXT League", "Promotiedivisie"],
  "Switzerland": ["SB League", "NLB"],
  "Austria": ["Basketball Superliga", "Zweite Liga"],
  "Czechia": ["NBL", "1. liga"],
  "Slovakia": ["Slovak Basketball League"],
  "Hungary": ["NB I/A", "NB I/B"],
  "Romania": ["Liga Națională", "Liga 1"],
  "Bulgaria": ["NBL"],
  "Croatia": ["HT Premijer liga", "Prva muška liga"],
  "Serbia": ["Basketball League of Serbia", "Second League"],
  "Slovenia": ["Slovenian League"],
  "Bosnia and Herzegovina": ["Basketball Championship of BiH"],
  "Montenegro": ["Prva A liga"],
  "North Macedonia": ["Macedonian First League"],
  "Albania": ["Albanian Superleague"],
  "Kosovo": ["Kosovo Superleague"],
  "Cyprus": ["Cyprus Basketball Division A"],
  "Israel": ["Israeli Basketball Premier League", "Liga Leumit"],
  "Denmark": ["Basketligaen", "1. division"],
  "Sweden": ["Basketligan", "Superettan"],
  "Norway": ["BLNO", "1. divisjon"],
  "Finland": ["Korisliiga", "I divisioona A"],
  "Iceland": ["Úrvalsdeild", "1. deild"],
  "Estonia": ["Estonian-Latvian Basketball League"],
  "Latvia": ["Estonian-Latvian Basketball League", "Latvian Basketball League"],
  "Lithuania": ["LKL", "NKL"],
  "Luxembourg": ["Total League", "Nationale 2"],
  "Georgia": ["Georgian Superleague"],
  "Kazakhstan": ["Kazakhstan National League"],
  "Russia": ["VTB United League", "Super League 1"],
  "United States": ["NBA", "NBA G League", "NCAA Division I", "NCAA Division II", "NCAA Division III", "NAIA", "JUCO (NJCAA)", "TBL"],
  "Canada": ["CEBL", "U SPORTS"],
  "Mexico": ["LNBP", "CIBACOPA", "CIBAPAC"],
  "Puerto Rico": ["BSN"],
  "Dominican Republic": ["LNB"],
  "Argentina": ["Liga Nacional", "Liga Argentina"],
  "Brazil": ["NBB"],
  "Uruguay": ["Liga Uruguaya"],
  "Chile": ["LNB Chile"],
  "Australia": ["NBL", "NBL1"],
  "New Zealand": ["NZNBL"],
  "Japan": ["B.League B1", "B.League B2", "B.League B3"],
  "South Korea": ["KBL"],
  "China": ["CBA", "NBL China"],
  "Taiwan": ["P. League+", "TPBL"],
  "Philippines": ["PBA", "MPBL"],
  "Indonesia": ["IBL"],
  "Lebanon": ["Lebanese Basketball League"],
  "Saudi Arabia": ["Saudi Premier League"],
  "Qatar": ["Qatari Basketball League"],
  "Bahrain": ["Bahraini Premier League"],
  "Egypt": ["Egyptian Basketball Super League"],
  "Morocco": ["Division Excellence"],
  "Tunisia": ["Championnat Pro A"],
  "Angola": ["Unitel Basket"],
  "Cabo Verde": ["Campeonato Nacional"],
  "Mozambique": ["Liga Moçambicana"],
  "Nigeria": ["NBBF Premier League"],
  "Senegal": ["Nationale 1"],
  "South Africa": ["Basketball National League"],
};
const ALIAS = { "usa": "United States", "us": "United States", "eua": "United States", "uk": "United Kingdom", "espanha": "Spain", "alemanha": "Germany", "irlanda": "Ireland", "ucrânia": "Ukraine", "frança": "France", "itália": "Italy" };
export const countryName = (v) => { const t = String(v || "").trim(); const k = t.toLowerCase(); return ALIAS[k] || COUNTRIES.find((c) => c.toLowerCase() === k) || t; };

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => "pl" + Math.random().toString(36).slice(2, 8);

// HTML for the club / country / league fields and the housing / meals toggles.
export function placeFields(o = {}, opts = {}) {
  const id = uid(), later = !!(opts.later && o.club_pending);
  return `
      <div><label>Country</label><input name="country" list="${id}-c" autocomplete="off" placeholder="Start typing…" value="${esc(o.country || "")}"><datalist id="${id}-c">${COUNTRIES.map((c) => `<option value="${esc(c)}">`).join("")}</datalist></div>
      <div><label>League</label><input name="league" list="${id}-l" autocomplete="off" placeholder="Choose a country first" value="${esc(o.league || "")}"><datalist id="${id}-l"></datalist></div>
      <div class="span-2"><label>Club <span class="opt">(required)</span></label><input name="club" ${later ? "disabled" : "required"} list="${id}-k" autocomplete="off" placeholder="${later ? "To fill in later" : "Pick a club from the list"}" value="${esc(o.club || "")}"><datalist id="${id}-k"></datalist>
        ${opts.later ? `<div class="incl tog-later"><label class="tog"><input type="checkbox" name="club_pending" ${later ? "checked" : ""}><span>Fill in club later</span></label></div>` : ""}
        <p class="club-note small muted" data-note hidden>New club. It will be added to the club list; you can fill in its details later.</p></div>
      <div class="span-2"><label>Included</label><div class="incl">
        <label class="tog"><input type="checkbox" name="housing" ${o.housing ? "checked" : ""}><span>Housing</span></label>
        <label class="tog"><input type="checkbox" name="meals" ${o.meals ? "checked" : ""}><span>Meals</span></label>
      </div></div>`;
}

// Wire the fields inside a form. clubs: rows from the clubs table.
export function wirePlaces(form, clubs = []) {
  let clubsNow = clubs;
  const c = form.querySelector('[name="country"]'), l = form.querySelector('[name="league"]'), k = form.querySelector('[name="club"]');
  const ll = document.getElementById(l.getAttribute("list")), kl = document.getElementById(k.getAttribute("list")), note = form.querySelector("[data-note]");
  const sync = () => {
    const country = countryName(c.value);
    const fromDb = clubsNow.filter((x) => x.league && (!country || (x.country || "").toLowerCase() === country.toLowerCase())).map((x) => x.league);
    const leagues = [...new Set([...(LEAGUES[country] || []), ...fromDb])];
    ll.innerHTML = leagues.map((x) => `<option value="${esc(x)}">`).join("");
    l.placeholder = leagues.length ? "Choose or type a league" : (country ? "Type the league" : "Choose a country first");
    const list = clubsNow.filter((x) => !country || !x.country || x.country.toLowerCase() === country.toLowerCase())
      .filter((x) => !l.value || !x.league || x.league.toLowerCase() === l.value.trim().toLowerCase());
    kl.innerHTML = list.map((x) => `<option value="${esc(x.name)}">${esc([x.league, x.country].filter(Boolean).join(" · "))}</option>`).join("");
    const name = k.value.trim().toLowerCase();
    note.hidden = !name || clubsNow.some((x) => x.name.toLowerCase() === name);
  };
  const lt = form.querySelector('[name="club_pending"]');
  if (lt) lt.addEventListener("change", () => { k.disabled = lt.checked; k.required = !lt.checked; k.placeholder = lt.checked ? "To fill in later" : "Pick a club from the list"; if (lt.checked) k.value = ""; sync(); });
  c.addEventListener("change", () => { c.value = countryName(c.value); sync(); });
  c.addEventListener("input", sync); l.addEventListener("input", sync); k.addEventListener("input", sync);
  // picking a known club fills its country and league
  k.addEventListener("change", () => {
    const hit = clubsNow.find((x) => x.name.toLowerCase() === k.value.trim().toLowerCase());
    if (hit) { if (!c.value && hit.country) c.value = hit.country; if (!l.value && hit.league) l.value = hit.league; }
    sync();
  });
  sync();
  return (rows) => { clubsNow = rows || []; sync(); };
}

// Values for the offers row.
export function placeValues(form) {
  const v = (n) => form.querySelector(`[name="${n}"]`);
  const country = countryName(v("country").value);
  const pending = !!v("club_pending")?.checked;
  return { club: pending ? null : v("club").value.trim(), club_pending: pending, country: country || null, league: v("league").value.trim() || null,
    housing: v("housing").checked, meals: v("meals").checked };
}
