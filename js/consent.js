// Google Analytics, loaded only after the visitor says yes (GDPR / ePrivacy). The choice is kept in this browser.
// Any element with [data-cookie-settings] opens the choice again.
(() => {
  const GA_ID = "G-RR3LJK3ENF", KEY = "fc-consent";
  if (/^(localhost|127\.)/.test(location.hostname)) return;
  let loaded = false;
  const loadGA = () => {
    if (loaded) return; loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { dataLayer.push(arguments); };
    gtag("js", new Date());
    gtag("config", GA_ID, { anonymize_ip: true });
    const s = document.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
    document.head.append(s);
  };
  const clearGA = () => {
    for (const c of document.cookie.split(";")) {
      const n = c.split("=")[0].trim();
      if (/^_ga/.test(n)) for (const d of [location.hostname, "." + location.hostname.replace(/^www\./, "")])
        document.cookie = `${n}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=${d}`;
    }
  };
  const ask = () => {
    if (document.getElementById("fcConsent")) return;
    const b = document.createElement("div");
    b.id = "fcConsent"; b.className = "fc-consent"; b.setAttribute("role", "dialog"); b.setAttribute("aria-label", "Cookies");
    b.innerHTML = `<p>We use Google Analytics cookies to count visits and see which pages help players and coaches. Only if you agree. <a href="privacy.html#cookies">Privacy policy</a></p>
      <div><button type="button" data-v="no">Decline</button><button type="button" data-v="yes">Accept</button></div>`;
    b.addEventListener("click", (e) => {
      const v = e.target.closest("button")?.dataset.v; if (!v) return;
      localStorage.setItem(KEY, v); b.remove();
      if (v === "yes") loadGA(); else if (loaded) { clearGA(); location.reload(); } else clearGA();
    });
    document.body.append(b);
  };
  const start = () => {
    const v = localStorage.getItem(KEY);
    if (v === "yes") loadGA(); else if (v !== "no") ask();
    document.addEventListener("click", (e) => { if (e.target.closest("[data-cookie-settings]")) { e.preventDefault(); ask(); } });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
