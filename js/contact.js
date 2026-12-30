/* =========================================================
   Cabinet Charly-Richard — page contact
   1. Intro : visuel, accroche (lignes masquées, même geste que le hero de l'accueil),
      champs, étapes, puis navbar (sauf si elle vient de la page précédente : js/navbar.js, 1.)
   2. Étapes : le bandeau, plus large que la colonne, défile en le glissant à la souris
      (pavé tactile, tactile et clavier : défilement natif)
   ========================================================= */
(function () {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const q = (sel) => [...document.querySelectorAll(sel)];

  /* ---------- 1. Intro ---------- */
  const visual = document.querySelector(".contact__visual");
  const intro = document.querySelector(".contact__intro");
  const address = q(".contact__address > *");
  const fields = q(".contact__field, .contact__submit");
  const steps = q(".steps");
  const logo = q(".navbar__logo");
  const links = q(".navbar__links a");
  const right = q(".navbar__right > *");
  const hidden = [visual, intro, ...fields, ...steps, ...logo, ...links, ...right].filter(Boolean);

  // Sans GSAP (CDN indisponible) ou mouvement réduit : tout est affiché d'emblée
  if (!window.gsap || reduceMotion) {
    hidden.forEach((el) => (el.style.visibility = "visible"));
  } else {
    const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
    fontsReady.then(() => {
      const ease = "power3.out";
      const fade = { autoAlpha: 0, y: 14, duration: 0.8, ease };
      const tl = gsap.timeline({ delay: 0.15 });

      tl.from(visual, { autoAlpha: 0, duration: 1, ease: "power2.out" }, 0)
        .from(visual.querySelector(".contact__visual-img"), { scale: 1.08, duration: 1.6, ease: "power2.out" }, 0)
        .from(address, { ...fade, stagger: 0.08 }, 0.5);

      if (window.SplitText) {
        const split = SplitText.create(intro, { type: "lines", mask: "lines" });
        // on agrandit le masque pour ne pas rogner les jambages (ç, q, p)
        gsap.set(split.masks, { paddingBottom: "0.14em", marginBottom: "-0.14em" });
        gsap.set(intro, { visibility: "visible" });
        tl.from(split.lines, {
          yPercent: 105, duration: 1.1, ease: "power4.out", stagger: 0.09,
          onComplete: () => split.revert(),
        }, 0.1);
      } else {
        tl.from(intro, fade, 0.1);
      }

      tl.from(fields, { ...fade, stagger: 0.04 }, 0.45)
        .from(steps, { ...fade, y: 18 }, 0.85);
      if (!document.documentElement.classList.contains("nav-persist")) {
        tl.from(logo, { autoAlpha: 0, y: -10, duration: 0.7, ease }, 1.0)
          .from(links, { autoAlpha: 0, y: -10, duration: 0.6, ease, stagger: 0.05 }, 1.1)
          .from(right, { autoAlpha: 0, y: -10, duration: 0.6, ease, stagger: 0.06 }, 1.15);
      }
    });
  }

  /* ---------- 2. Étapes : glisser pour faire défiler ---------- */
  const scroller = document.querySelector("[data-steps]");
  if (scroller) {
    const update = () =>
      scroller.classList.toggle("is-scrollable", scroller.scrollWidth > scroller.clientWidth + 1);
    update();
    if ("ResizeObserver" in window) new ResizeObserver(update).observe(scroller);
    else window.addEventListener("resize", update);

    let startX = 0;
    let startLeft = 0;
    let dragging = false;
    scroller.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0 || !scroller.classList.contains("is-scrollable")) return;
      dragging = true;
      startX = e.clientX;
      startLeft = scroller.scrollLeft;
      scroller.setPointerCapture(e.pointerId);
      scroller.classList.add("is-dragging");
    });
    scroller.addEventListener("pointermove", (e) => {
      if (dragging) scroller.scrollLeft = startLeft - (e.clientX - startX);
    });
    const stop = () => {
      dragging = false;
      scroller.classList.remove("is-dragging");
    };
    scroller.addEventListener("pointerup", stop);
    scroller.addEventListener("pointercancel", stop);
  }
})();
