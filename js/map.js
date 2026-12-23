// Where we work: a dotted world map. Countries where our players have played light up in sand as it scrolls in;
// countries with offers in "Received" (admin view) glow in red, read live from the database (country and count only).
(() => {
  const box = document.getElementById("mpMap"), fig = document.getElementById("mpFig");
  if (!box || !fig) return;
  const API = "https://ryunpcdbcnylsmjtytib.supabase.co/rest/v1/rpc/public_offer_countries";
  const KEY = "sb_publishable_HUwuQ-vKXCbMrtaWo9pooQ_GSH86L9u";
  const NAMES = {"zimbabwe":"716","zambia":"894","yemen":"887","vietnam":"704","venezuela":"862","vatican":"336","vanuatu":"548","uzbekistan":"860","uruguay":"858","micronesia":"583","marshall is.":"584","n. mariana is.":"580","u.s. virgin is.":"850","guam":"316","american samoa":"016","puerto rico":"630","united states of america":"840","s. geo. and the is.":"239","br. indian ocean ter.":"086","saint helena":"654","pitcairn is.":"612","anguilla":"660","falkland is.":"238","cayman is.":"136","bermuda":"060","british virgin is.":"092","turks and caicos is.":"796","montserrat":"500","jersey":"832","guernsey":"831","isle of man":"833","united kingdom":"826","united arab emirates":"784","ukraine":"804","uganda":"800","turkmenistan":"795","turkey":"792","tunisia":"788","trinidad and tobago":"780","tonga":"776","togo":"768","timor-leste":"626","thailand":"764","tanzania":"834","tajikistan":"762","taiwan":"158","syria":"760","switzerland":"756","sweden":"752","eswatini":"748","suriname":"740","s. sudan":"728","sudan":"729","sri lanka":"144","spain":"724","south korea":"410","south africa":"710","somalia":"706","somaliland":"n-somaliland","solomon is.":"090","slovakia":"703","slovenia":"705","singapore":"702","sierra leone":"694","seychelles":"690","serbia":"688","senegal":"686","saudi arabia":"682","são tomé and principe":"678","san marino":"674","samoa":"882","st. vin. and gren.":"670","saint lucia":"662","st. kitts and nevis":"659","rwanda":"646","russia":"643","romania":"642","qatar":"634","portugal":"620","poland":"616","philippines":"608","peru":"604","paraguay":"600","papua new guinea":"598","panama":"591","palau":"585","pakistan":"586","oman":"512","norway":"578","north korea":"408","nigeria":"566","niger":"562","nicaragua":"558","new zealand":"554","niue":"570","cook is.":"184","netherlands":"528","aruba":"533","curaçao":"531","nepal":"524","nauru":"520","namibia":"516","mozambique":"508","morocco":"504","w. sahara":"732","montenegro":"499","mongolia":"496","moldova":"498","monaco":"492","mexico":"484","mauritius":"480","mauritania":"478","malta":"470","mali":"466","maldives":"462","malaysia":"458","malawi":"454","madagascar":"450","macedonia":"807","luxembourg":"442","lithuania":"440","liechtenstein":"438","libya":"434","liberia":"430","lesotho":"426","lebanon":"422","latvia":"428","laos":"418","kyrgyzstan":"417","kuwait":"414","kosovo":"n-kosovo","kiribati":"296","kenya":"404","kazakhstan":"398","jordan":"400","japan":"392","jamaica":"388","italy":"380","israel":"376","palestine":"275","ireland":"372","iraq":"368","iran":"364","indonesia":"360","india":"356","iceland":"352","hungary":"348","honduras":"340","haiti":"332","guyana":"328","guinea-bissau":"624","guinea":"324","guatemala":"320","grenada":"308","greece":"300","ghana":"288","germany":"276","georgia":"268","gambia":"270","gabon":"266","france":"250","st. pierre and miquelon":"666","wallis and futuna is.":"876","st-martin":"663","st-barthélemy":"652","fr. polynesia":"258","new caledonia":"540","fr. s. antarctic lands":"260","åland":"248","finland":"246","fiji":"242","ethiopia":"231","estonia":"233","eritrea":"232","eq. guinea":"226","el salvador":"222","egypt":"818","ecuador":"218","dominican rep.":"214","dominica":"212","djibouti":"262","greenland":"304","faeroe is.":"234","denmark":"208","czechia":"203","n. cyprus":"n-n-cyprus","cyprus":"196","cuba":"192","croatia":"191","côte d'ivoire":"384","costa rica":"188","dem. rep. congo":"180","congo":"178","comoros":"174","colombia":"170","china":"156","macao":"446","hong kong":"344","chile":"152","chad":"148","central african rep.":"140","cabo verde":"132","canada":"124","cameroon":"120","cambodia":"116","myanmar":"104","burundi":"108","burkina faso":"854","bulgaria":"100","brunei":"096","brazil":"076","botswana":"072","bosnia and herz.":"070","bolivia":"068","bhutan":"064","benin":"204","belize":"084","belgium":"056","belarus":"112","barbados":"052","bangladesh":"050","bahrain":"048","bahamas":"044","azerbaijan":"031","austria":"040","australia":"036","indian ocean ter.":"n-indian-ocean-ter-","heard i. and mcdonald is.":"334","norfolk island":"574","ashmore and cartier is.":"036","armenia":"051","argentina":"032","antigua and barb.":"028","angola":"024","andorra":"020","algeria":"012","albania":"008","afghanistan":"004","siachen glacier":"n-siachen-glacier","sint maarten":"534"};
  const ALIAS = { "usa": "united states of america", "us": "united states of america", "united states": "united states of america", "america": "united states of america",
    "uk": "united kingdom", "england": "united kingdom", "scotland": "united kingdom", "wales": "united kingdom", "northern ireland": "united kingdom", "great britain": "united kingdom",
    "czech republic": "czechia", "holland": "netherlands", "the netherlands": "netherlands", "bosnia": "bosnia and herz.", "bosnia and herzegovina": "bosnia and herz.",
    "north macedonia": "macedonia", "turkey": "turkey", "türkiye": "turkey", "republic of ireland": "ireland", "eire": "ireland", "russia": "russia", "south korea": "south korea", "korea": "south korea",
    "portugal": "portugal", "espanha": "spain", "españa": "spain", "alemanha": "germany", "deutschland": "germany", "ucrânia": "ukraine", "irlanda": "ireland", "frança": "france", "itália": "italy",
    "suíça": "switzerland", "eua": "united states of america", "estados unidos": "united states of america", "reino unido": "united kingdom", "inglaterra": "united kingdom", "bélgica": "belgium", "grécia": "greece", "polónia": "poland", "polonia": "poland" };
  const idOf = (name) => { const k = String(name || "").trim().toLowerCase(); return NAMES[ALIAS[k] || k]; };
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  fetch("img/world-map.svg?v=3").then((r) => r.text()).then((svg) => {
    fig.innerHTML = svg;
    const dots = [...fig.querySelectorAll(".mp-dots circle")];
    // Sand: light the placed countries one after another, from west to east, as the map scrolls in.
    const placed = dots.filter((d) => d.classList.contains("pl")).sort((a, b) => a.cx.baseVal.value - b.cx.baseVal.value);
    let lit = 0, raf = 0;
    const frame = () => {
      raf = 0;
      const r = fig.getBoundingClientRect(), vh = innerHeight;
      const t = Math.max(0, Math.min(1, (vh * .9 - r.top) / (r.height * .9)));
      const n = calm ? placed.length : Math.round(t * placed.length);
      if (n === lit) return;
      for (let i = Math.min(n, lit); i < Math.max(n, lit); i++) placed[i].classList.toggle("on", n > lit);
      lit = n; box.classList.toggle("lit", n >= placed.length);
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(frame); };
    addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); frame();
    // Red: countries with offers received right now.
    fetch(API, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" }, body: "{}" })
      .then((r) => (r.ok ? r.json() : [])).then((rows) => {
        let total = 0; const ids = new Set();
        (rows || []).forEach((row) => { const id = idOf(row.country); total += row.n || 0; if (id) ids.add(id); });
        dots.forEach((d) => { if (ids.has(d.dataset.c)) d.classList.add("op"); });
        document.getElementById("mpOpen").textContent = total;
        box.classList.toggle("has-op", total > 0);
      }).catch(() => {});
  });
})();
