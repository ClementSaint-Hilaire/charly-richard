/* =========================================================
   Cabinet Charly-Richard — tableau des expertises (accueil, page Hôtellerie) : carte sombre au survol
   Une seule carte glisse de la ligne quittée à la ligne survolée (pas de coupure
   entre deux lignes). Au-dessus, une copie claire de la liste (« lentille ») est
   découpée à la forme de la carte : textes clairs et illustrations blanches
   n'apparaissent qu'à travers elle, exactement à son bord, même en plein glissement.
   La carte déborde de la ligne (marge négative en CSS) : les contenus ne bougent pas.
   La ligne active (et sa copie) prend la classe .is-active : lien et filets en CSS.
   (IIFE : les scripts classiques partagent la portée globale)
   ========================================================= */
(function () {
  const root = document.querySelector("[data-expertises]");
  if (!root || !window.gsap) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const list = root.querySelector(".expertises__list");
  const rows = [...list.children];
  const hoverable = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 992px)");

  // Lentille : copie décorative, hors de l'arbre d'accessibilité et du focus
  const lens = list.cloneNode(true);
  lens.className = "expertises__lens";
  lens.setAttribute("aria-hidden", "true");
  lens.inert = true;
  const twins = [...lens.children];
  twins.forEach((li, i) => {
    li.removeAttribute("style");
    const name = li.querySelector(".expertise__name"); // pas de titres en double
    const div = document.createElement("div");
    div.className = name.className;
    div.textContent = name.textContent;
    name.replaceWith(div);
    li.querySelector("a").tabIndex = -1;
    // Même image que la ligne d'origine (mise en blanc en CSS) : chargée dès que celle-ci l'est,
    // le chargement différé ne verrait jamais une image cachée par la découpe
    const img = rows[i].querySelector("img");
    const copy = li.querySelector("img");
    ["transform", "translate", "scale"].forEach((p) => copy.style.removeProperty(p));
    const load = () => { copy.loading = "eager"; };
    if (img.complete && img.naturalWidth) load();
    else img.addEventListener("load", load, { once: true });
  });

  const card = document.createElement("div");
  card.className = "expertises__card";
  card.setAttribute("aria-hidden", "true");
  root.append(card, lens);

  // Rectangle de la carte, en px dans .expertises (hors débord) ; x = retrait horizontal, o = opacité
  const RADIUS = 9;
  const IN_X = 12, IN_Y = 8; // la carte naît / s'éteint légèrement en retrait
  const s = { top: 0, bottom: 0, x: IN_X, o: 0 };
  let height = 0;
  let active = -1;

  const render = () => {
    const vis = s.o > 0.001 ? "visible" : "hidden";
    lens.style.clipPath = `inset(${s.top}px ${s.x}px ${height - s.bottom}px ${s.x}px round ${RADIUS}px)`;
    lens.style.opacity = s.o;
    lens.style.visibility = vis;
    card.style.transform = `translate3d(0, ${s.top}px, 0)`;
    card.style.height = `${s.bottom - s.top}px`;
    card.style.left = card.style.right = `${s.x}px`;
    card.style.opacity = s.o;
    card.style.visibility = vis;
  };
  // offsetTop ignore les translations de l'apparition au scroll
  const rectOf = (i) => ({ top: rows[i].offsetTop, bottom: rows[i].offsetTop + rows[i].offsetHeight });

  const setActive = (i) => {
    if (active > -1) {
      rows[active].classList.remove("is-active");
      twins[active].classList.remove("is-active");
    }
    active = i;
    if (i > -1) {
      rows[i].classList.add("is-active");
      twins[i].classList.add("is-active");
    }
  };

  const show = (i) => {
    if (i < 0 || i === active) return;
    const fresh = s.o < 0.02; // carte éteinte : elle naît sur la ligne au lieu de glisser depuis l'ancienne
    setActive(i);
    height = list.offsetHeight;
    const { top, bottom } = rectOf(i);
    if (fresh) Object.assign(s, { top: top + IN_Y, bottom: bottom - IN_Y, x: IN_X });
    gsap.to(s, {
      top, bottom, x: 0, o: 1,
      duration: reduceMotion ? 0 : fresh ? 0.45 : 0.7,
      ease: fresh ? "power3.out" : "expo.out",
      overwrite: true, onUpdate: render, onComplete: render,
    });
  };

  const hide = () => {
    if (active < 0) return;
    const { top, bottom } = rectOf(active);
    setActive(-1);
    gsap.to(s, {
      top: top + IN_Y, bottom: bottom - IN_Y, x: IN_X, o: 0,
      duration: reduceMotion ? 0 : 0.35, ease: "power2.out",
      overwrite: true, onUpdate: render, onComplete: render,
    });
  };

  // Ligne encore en train d'apparaître au scroll (opacité < 1) : pas encore survolable
  const ready = (row) => !row.style.opacity || row.style.opacity === "1";
  const onPointer = (e) => {
    if (!hoverable.matches || e.pointerType === "touch") return;
    const row = e.target.closest(".expertise");
    if (row && ready(row)) show(rows.indexOf(row));
  };
  list.addEventListener("pointerover", onPointer);
  list.addEventListener("pointermove", onPointer);
  list.addEventListener("pointerleave", () => {
    const focused = document.activeElement;
    if (!(list.contains(focused) && focused.matches(":focus-visible"))) hide();
  });

  // Clavier : le lien « Prendre rendez-vous » active sa ligne ; son contour est
  // reporté sur la copie claire (le vrai lien est sous la carte)
  list.addEventListener("focusin", (e) => {
    if (!hoverable.matches) return;
    const i = rows.indexOf(e.target.closest(".expertise"));
    twins.forEach((li, j) => li.classList.toggle("is-focused", j === i && e.target.matches(":focus-visible")));
    show(i);
  });
  list.addEventListener("focusout", (e) => {
    twins.forEach((li) => li.classList.remove("is-focused"));
    if (!list.contains(e.relatedTarget) && !list.matches(":hover")) hide();
  });

  // Mise en page modifiée (largeur, polices) : la carte se recale sans animation
  new ResizeObserver(() => {
    height = list.offsetHeight;
    if (active < 0) return;
    gsap.killTweensOf(s);
    Object.assign(s, rectOf(active), { x: 0, o: 1 });
    render();
  }).observe(list);

  // Passage sous 992px ou sur écran tactile : plus de survol
  hoverable.addEventListener("change", () => {
    if (hoverable.matches) return;
    gsap.killTweensOf(s);
    setActive(-1);
    Object.assign(s, { x: IN_X, o: 0 });
    render();
  });
})();
