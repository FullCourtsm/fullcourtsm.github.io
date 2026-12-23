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
    // Hover (or tap) a lit country: a small label with its flag and name, centred on the country.
    const NICE = { "united states of america": "United States", "bosnia and herz.": "Bosnia and Herzegovina", "czechia": "Czechia" };
    const nameOf = {}; Object.entries(NAMES).forEach(([k, v]) => { nameOf[v] = NICE[k] || k.replace(/(^|[\s.-])\S/g, (m) => m.toUpperCase()); });
    const svgEl = fig.querySelector("svg"), tip = document.createElement("div");
    tip.className = "mp-tip"; tip.setAttribute("aria-hidden", "true"); fig.appendChild(tip);
    const ISO = {"004":"af","008":"al","012":"dz","016":"as","020":"ad","024":"ao","028":"ag","031":"az","032":"ar","036":"au","040":"at","044":"bs","048":"bh","050":"bd","051":"am","052":"bb","056":"be","060":"bm","064":"bt","068":"bo","070":"ba","072":"bw","076":"br","084":"bz","086":"io","090":"sb","092":"vg","096":"bn","100":"bg","104":"mm","108":"bi","112":"by","116":"kh","120":"cm","124":"ca","132":"cv","136":"ky","140":"cf","144":"lk","148":"td","152":"cl","156":"cn","158":"tw","170":"co","174":"km","178":"cg","180":"cd","184":"ck","188":"cr","191":"hr","192":"cu","196":"cy","203":"cz","204":"bj","208":"dk","212":"dm","214":"do","218":"ec","222":"sv","226":"gq","231":"et","232":"er","233":"ee","234":"fo","238":"fk","239":"gs","242":"fj","246":"fi","248":"ax","250":"fr","258":"pf","260":"tf","262":"dj","266":"ga","268":"ge","270":"gm","275":"ps","276":"de","288":"gh","296":"ki","300":"gr","304":"gl","308":"gd","316":"gu","320":"gt","324":"gn","328":"gy","332":"ht","334":"hm","336":"va","340":"hn","344":"hk","348":"hu","352":"is","356":"in","360":"id","364":"ir","368":"iq","372":"ie","376":"il","380":"it","384":"ci","388":"jm","392":"jp","398":"kz","400":"jo","404":"ke","408":"kp","410":"kr","414":"kw","417":"kg","418":"la","422":"lb","426":"ls","428":"lv","430":"lr","434":"ly","438":"li","440":"lt","442":"lu","446":"mo","450":"mg","454":"mw","458":"my","462":"mv","466":"ml","470":"mt","478":"mr","480":"mu","484":"mx","492":"mc","496":"mn","498":"md","499":"me","500":"ms","504":"ma","508":"mz","512":"om","516":"na","520":"nr","524":"np","528":"nl","531":"cw","533":"aw","534":"sx","540":"nc","548":"vu","554":"nz","558":"ni","562":"ne","566":"ng","570":"nu","574":"nf","578":"no","580":"mp","583":"fm","584":"mh","585":"pw","586":"pk","591":"pa","598":"pg","600":"py","604":"pe","608":"ph","612":"pn","616":"pl","620":"pt","624":"gw","626":"tl","630":"pr","634":"qa","642":"ro","643":"ru","646":"rw","652":"bl","654":"sh","659":"kn","660":"ai","662":"lc","663":"mf","666":"pm","670":"vc","674":"sm","678":"st","682":"sa","686":"sn","688":"rs","690":"sc","694":"sl","702":"sg","703":"sk","704":"vn","705":"si","706":"so","710":"za","716":"zw","724":"es","728":"ss","729":"sd","732":"eh","740":"sr","748":"sz","752":"se","756":"ch","760":"sy","762":"tj","764":"th","768":"tg","776":"to","780":"tt","784":"ae","788":"tn","792":"tr","795":"tm","796":"tc","800":"ug","804":"ua","807":"mk","818":"eg","826":"gb","831":"gg","832":"je","833":"im","834":"tz","840":"us","850":"vi","854":"bf","858":"uy","860":"uz","862":"ve","876":"wf","882":"ws","887":"ye","894":"zm"};
    let shown = "";
    const centre = {};
    const hide = () => { shown = ""; tip.classList.remove("on"); };
    const point = (e) => {
      const lit = dots.filter((d) => d.classList.contains("on") || d.classList.contains("op"));
      if (!lit.length) return hide();
      const m = svgEl.getScreenCTM(); if (!m) return hide();
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()), x = p.x, y = p.y;
      let best = null, bd = 12 * 12;
      for (const d of lit) { const dx = d.cx.baseVal.value - x, dy = d.cy.baseVal.value - y, q = dx * dx + dy * dy; if (q < bd) { bd = q; best = d; } }
      if (!best) return hide();
      const c = best.dataset.c;
      if (c === shown) return;
      if (!centre[c]) { const ds = dots.filter((d) => d.dataset.c === c); centre[c] = [ds.reduce((a, d) => a + d.cx.baseVal.value, 0) / ds.length, Math.min(...ds.map((d) => d.cy.baseVal.value))]; }
      const name = nameOf[c] || ""; if (!name) return hide();
      shown = c; tip.innerHTML = `${ISO[c] ? `<img class="flag" src="img/flags/${ISO[c]}.svg" alt="" width="22" height="16">` : ""}<span>${name}</span>`;
      const q = new DOMPoint(centre[c][0], centre[c][1]).matrixTransform(m), f = fig.getBoundingClientRect();
      tip.style.left = (q.x - f.left) + "px"; tip.style.top = (q.y - f.top) + "px";
      tip.classList.add("on");
    };
    svgEl.addEventListener("pointermove", point); svgEl.addEventListener("pointerdown", point); svgEl.addEventListener("pointerleave", hide);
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
