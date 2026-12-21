/* =========================================================
   Cabinet Charly-Richard — navbar (toutes les pages)
   1. Horloge Paris
   2. Logo : logotype -> monogramme selon le sens du défilement
   3. Hauteur de la navbar -> variable CSS --nav-h
   (IIFE : les scripts classiques partagent la portée globale)
   ========================================================= */
(function () {
  /* ---------- 1. Horloge ---------- */
  const clock = document.querySelector("[data-clock]");
  if (clock) {
    const fmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });
    const tick = () => (clock.textContent = fmt.format(new Date()));
    tick();
    setInterval(tick, 15000);
  }

  /* ---------- 2. Logo ----------
     scroll down -> monogramme, scroll up -> logotype complet.
     En haut de page (< 40 px), toujours le logotype. */
  const logo = document.querySelector("[data-logo]");
  if (logo) {
    const TOP = 40;      // zone du haut de page
    const DELTA = 6;     // seuil anti-tremblement (px)
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y <= TOP) { logo.classList.remove("is-mono"); lastY = y; return; }
      if (Math.abs(y - lastY) < DELTA) return;
      logo.classList.toggle("is-mono", y > lastY);
      lastY = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ---------- 3. Hauteur de la navbar -> --nav-h ----------
     (page contact : le bloc tient dans l'écran sous la navbar) */
  const navbar = document.querySelector(".navbar");
  if (navbar) {
    const setNavH = () =>
      document.documentElement.style.setProperty("--nav-h", `${navbar.getBoundingClientRect().height}px`);
    setNavH();
    if ("ResizeObserver" in window) new ResizeObserver(setNavH).observe(navbar);
    else window.addEventListener("resize", setNavH);
  }
})();
