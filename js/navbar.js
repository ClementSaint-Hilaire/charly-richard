/* =========================================================
   Cabinet Charly-Richard — navbar (toutes les pages)
   1. Navbar persistante : son entrée ne se joue qu'à l'arrivée sur le site (ou au rechargement)
   2. Horloge Paris
   3. Logo : logotype -> monogramme selon le sens du défilement
   4. Hauteur de la navbar -> variable CSS --nav-h
   (IIFE : les scripts classiques partagent la portée globale)
   ========================================================= */
(function () {
  const root = document.documentElement;

  /* ---------- 1. Navbar persistante ----------
     De page en page, .nav-persist la garde affichée (CSS) et les scripts des pages ne l'animent pas.
     Pages concernées : celles qui chargent ce script avec data-persist, dans le <head>.
     Exception : « Le Cabinet » (a-propos.html), qui joue toujours son intro.
     KEY : état du logo sur la page quittée ("mono" ou "full") ; absent = arrivée sur le site. */
  const KEY = "ccr-nav";
  const persistent = document.currentScript.hasAttribute("data-persist");
  let left = null;
  if (persistent) {
    const [nav] = performance.getEntriesByType("navigation");
    try { left = nav && nav.type === "reload" ? null : sessionStorage.getItem(KEY); } catch (e) { /* stockage bloqué : l'entrée se rejoue */ }
    root.classList.toggle("nav-persist", left !== null);
  }

  function init() {
    /* ---------- 2. Horloge ---------- */
    const clock = document.querySelector("[data-clock]");
    if (clock) {
      const fmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });
      const tick = () => (clock.textContent = fmt.format(new Date()));
      tick();
      setInterval(tick, 15000);
    }

    /* ---------- 3. Logo ----------
       scroll down -> monogramme, scroll up -> logotype complet.
       En haut de page (< 40 px), toujours le logotype. */
    const logo = document.querySelector("[data-logo]");
    if (logo) {
      const TOP = 40;      // zone du haut de page
      const DELTA = 6;     // seuil anti-tremblement (px)
      // Dans le <head>, le CSS n'est pas encore chargé : lire le défilement forcerait une mise en page
      // sans style, et des transitions parasites à l'arrivée du CSS. La page y est de toute façon en haut.
      let lastY = persistent ? 0 : window.scrollY;
      const onScroll = () => {
        const y = window.scrollY;
        if (y <= TOP) { logo.classList.remove("is-mono"); lastY = y; return; }
        if (Math.abs(y - lastY) < DELTA) return;
        logo.classList.toggle("is-mono", y > lastY);
        lastY = y;
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      if (left === "mono") {
        // Page quittée en monogramme : il l'est encore au premier affichage, puis se redéploie,
        // comme pour un retour en haut de page
        logo.classList.add("is-mono");
        requestAnimationFrame(() => requestAnimationFrame(onScroll));
      }
      window.addEventListener("pagehide", () => {
        try { sessionStorage.setItem(KEY, logo.classList.contains("is-mono") ? "mono" : "full"); } catch (e) { /* stockage bloqué */ }
      });
    }

    /* ---------- 4. Hauteur de la navbar -> --nav-h ----------
       (page contact : le bloc tient dans l'écran sous la navbar) */
    const navbar = document.querySelector(".navbar");
    if (navbar) {
      const setNavH = () => root.style.setProperty("--nav-h", `${navbar.getBoundingClientRect().height}px`);
      if (!persistent) setNavH(); // dans le <head> : l'observateur mesure au premier affichage, CSS chargé
      new ResizeObserver(setNavH).observe(navbar);
    }
  }

  // Chargé dans le <head>, le script attend que la navbar soit lue en entier (un élément la suit) :
  // l'observateur est appelé avant tout affichage. En fin de page (a-propos.html), elle est déjà là.
  const ready = () => document.querySelector(".navbar + *");
  if (ready()) init();
  else new MutationObserver((_, observer) => {
    if (ready()) { observer.disconnect(); init(); }
  }).observe(root, { childList: true, subtree: true });
})();
