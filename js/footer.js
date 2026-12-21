/* =========================================================
   Cabinet Charly-Richard — footer (toutes les pages)
   1. Échelle : les livres suivent la largeur du conteneur (comme ceux du hero),
      et le footer tient dans l'écran sous la navbar pour être révélé en entier
   2. Bibliothèque en boucle : le motif de 5 livres est répété pour couvrir l'écran ;
      l'animation CSS (footer-roll) le décale d'un motif puis reboucle, sans saut
   3. Révélation : collant en bas de l'écran derrière <main>, le footer se découvre
      à mesure que la page remonte (.is-reveal, seulement s'il tient dans l'écran) ;
      les livres sont en pause tant qu'il est caché
   (IIFE : les scripts classiques partagent la portée globale)
   ========================================================= */
(function () {
  const footer = document.querySelector("[data-footer]");
  if (!footer) return;
  const track = footer.querySelector("[data-footer-track]");
  const [pattern, ...copies] = track.querySelectorAll("[data-footer-books]");
  const bottom = footer.querySelector(".footer__bottom");
  const navbar = document.querySelector(".navbar");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Mesures Figma (px)
  const ROW_W = 1372;                                   // conteneur
  const SHELF_H = 652 + 20;                             // livre le plus haut + marge au-dessus
  const PERIOD = 109 + 159 + 133 + 129 + 144 + 5 * 24;  // motif + écart vers le suivant (794)
  const ANCHOR = ROW_W / 2 + 96;                        // 1er livre : 96px à gauche du conteneur
  const BOTTOM_GAP = 4;                                 // entre les livres et la barre légale
  const K_MIN = 0.45;                                   // plus petits, les livres ne se lisent plus

  /* ---------- 1 + 2. Échelle et bibliothèque ---------- */
  let lastW = 0, lastH = 0;
  function layout(force) {
    const vw = footer.clientWidth;
    const vh = window.innerHeight;
    if (!force && vw === lastW && vh === lastH) return;
    lastW = vw; lastH = vh;

    const kW = Math.max(K_MIN, Math.min(1, bottom.clientWidth / ROW_W));
    const room = vh - (navbar ? navbar.offsetHeight : 0) - bottom.offsetHeight - BOTTOM_GAP;
    const k = Math.max(0.3, Math.min(kW, room / SHELF_H));
    footer.style.setProperty("--k", k.toFixed(4));

    // 1er motif calé comme dans Figma, puis ramené juste à gauche de l'écran ;
    // assez de motifs pour couvrir l'écran, plus un : l'animation décale d'un motif
    const p = PERIOD * k;
    let start = vw / 2 - ANCHOR * k;
    start -= Math.ceil(start / p) * p;                  // dans ]-p, 0]
    track.style.setProperty("--start", `${start.toFixed(2)}px`);
    const need = Math.max(1, Math.ceil((vw - start + p) / p));
    while (copies.length < need - 1) {
      const copy = pattern.cloneNode(true);
      track.append(copy);
      copies.push(copy);
    }
    while (copies.length > need - 1) copies.pop().remove();

    // 3. Révélation par-dessous la page, seulement si le footer tient dans l'écran
    footer.classList.toggle("is-reveal", footer.offsetHeight <= vh);
  }

  layout(true);
  window.addEventListener("resize", () => layout(false));
  // La barre légale et la navbar changent de hauteur une fois les polices chargées
  if (document.fonts) document.fonts.ready.then(() => layout(true));

  /* ---------- Défilement des livres ---------- */
  const setRolling = () => footer.classList.toggle("is-rolling", !reduceMotion.matches);
  setRolling();
  reduceMotion.addEventListener("change", setRolling);

  // Pause tant que le footer est caché : repère à sa place dans le flux, juste sous <main>
  // (le footer lui-même, collant, est toujours « dans l'écran », derrière la page)
  const marker = document.createElement("div");
  marker.setAttribute("aria-hidden", "true");
  footer.before(marker);
  new IntersectionObserver(([entry]) => {
    const shown = entry.isIntersecting || entry.boundingClientRect.top < 0;
    footer.classList.toggle("is-paused", !shown);
  }).observe(marker);

  // Clavier : un lien du footer peut recevoir le focus alors que le footer est encore
  // sous la page (collant, il est « dans l'écran » et le navigateur ne défile pas) → on le découvre
  footer.addEventListener("focusin", () => {
    if (marker.getBoundingClientRect().top > footer.getBoundingClientRect().top + 1) {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: reduceMotion.matches ? "auto" : "smooth" });
    }
  });
})();
