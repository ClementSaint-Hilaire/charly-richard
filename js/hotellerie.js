/* =========================================================
   Cabinet Charly-Richard — pages « Hôtellerie » (hotellerie.html)
   et « Hôtellerie de plein air » (hotellerie-de-plein-air.html)
   1. Échelle des volumes du hero (place disponible dans la carte)
   2. Navbar : transparente et en clair au-dessus du CTA (comme « Le Cabinet »)
   3. Liens internes (hero, sommaire) ; prestation en cours de lecture : sommaire et reliure du livre collant
   4. Intro : titre (lignes masquées), textes, volumes qui glissent de droite à gauche, navbar
      (sauf si elle vient de la page précédente : js/navbar.js, 1.)
   5. Apparitions au scroll : en-têtes, chiffres clés, enjeux, prestations, CTA, FAQ
   6. FAQ : ouverture / fermeture animées (même geste que l'accueil, js/main.js, 12.)
   Mouvement réduit ou GSAP indisponible : tout est affiché d'emblée.
   (IIFE : les scripts classiques partagent la portée globale)
   ========================================================= */
(function () {
  const page = document.querySelector("[data-hotel]");
  if (!page) return;
  const q = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const navbar = document.querySelector(".navbar");

  /* ---------- 1. Échelle des volumes du hero ---------- */
  const card = page.querySelector(".opening__card");
  const booksRow = page.querySelector("[data-books]");
  const slots = q(".book-slot", booksRow);
  const BOOK_GAP = 24;      // écart Figma entre deux livres
  const BOOKS_MAX_H = 0.8;  // part de la hauteur de la carte, livre le plus haut
  const sideBySide = window.matchMedia("(min-width: 992px)");
  const figma = (slot, name) => parseFloat(slot.style.getPropertyValue(name));
  function scaleBooks() {
    const rowW = slots.reduce((w, s) => w + figma(s, "--w"), 0) + (slots.length - 1) * BOOK_GAP;
    const rowH = Math.max(...slots.map((s) => figma(s, "--h")));
    const kW = booksRow.clientWidth / rowW;
    // sous le texte (petits écrans), la carte grandit avec les livres : seule la largeur compte
    const kH = sideBySide.matches ? (card.clientHeight * BOOKS_MAX_H) / rowH : 1;
    booksRow.style.setProperty("--k", Math.min(1, kW, kH).toFixed(4));
  }
  scaleBooks();
  window.addEventListener("resize", scaleBooks);

  /* ---------- 2. Navbar au-dessus du CTA (sombre), et du footer s'il monte jusqu'à elle ---------- */
  const cta = page.querySelector("[data-cta]");
  const tone = () => {
    const line = navbar.offsetHeight / 2;
    const { top, bottom } = cta.getBoundingClientRect();
    const overFooter = page.getBoundingClientRect().bottom < line;
    navbar.classList.toggle("is-over-dark", (top < line && bottom > line) || overFooter);
  };
  window.addEventListener("scroll", tone, { passive: true });
  window.addEventListener("resize", tone);
  tone();

  /* ---------- 3. Liens internes, sommaire et livre collant ---------- */
  page.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    const target = a && a.hash.length > 1 && document.getElementById(a.hash.slice(1));
    if (!target || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    history.pushState(null, "", a.hash);
    target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
    // Focus déplacé sur la cible (lecteurs d'écran, clavier), sans défilement natif
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  });

  const prestations = q("[data-prestation]", page);
  const links = new Map(q(".practice__toc .toc__link", page).map((a) => [a.hash.slice(1), a]));
  /* Livre collant : les reliures sont empilées dans l'ordre des prestations. shelf.at est la position dans
     la pile (2 = troisième reliure, 2.4 = la quatrième découverte à 40 %) : le sens du scroll s'inverse
     ou plusieurs prestations défilent d'un coup sans jamais laisser le livre entre deux états. */
  const tomes = q("[data-tome]", page);
  const shelf = { at: 0 };
  const showTomes = () => tomes.forEach((tome, i) => {
    const reveal = i ? Math.min(1, Math.max(0, shelf.at - i + 1)) : 1;
    const covered = i < tomes.length - 1 && shelf.at >= i + 1;
    tome.style.visibility = reveal > 0 && !covered ? "inherit" : "hidden";
    tome.style.setProperty("--reveal", reveal.toFixed(4));
    tome.classList.toggle("is-turning", reveal > 0 && reveal < 1);
  });
  let reading = -1;
  const turnTo = (i) => {
    if (i === reading) return;
    const first = reading < 0; // à l'ouverture de la page, la bonne reliure est posée d'emblée
    reading = i;
    if (window.gsap && !reduceMotion && !first) {
      gsap.to(shelf, { at: i, duration: 1, ease: "power2.out", overwrite: true, onUpdate: showTomes });
    } else {
      shelf.at = i;
      showTomes();
    }
  };

  // Prestation lue : la dernière dont le haut a passé le tiers haut de l'écran (la première avant cela)
  const markReading = () => {
    const line = window.innerHeight * 0.35;
    const passed = prestations.filter((el) => el.getBoundingClientRect().top < line);
    const current = passed.pop() || prestations[0];
    turnTo(prestations.indexOf(current));
    links.forEach((a, id) => {
      if (id === current.id) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  };
  window.addEventListener("scroll", markReading, { passive: true });
  window.addEventListener("resize", markReading);
  markReading();

  /* ---------- Sans animation : tout est affiché ---------- */
  const navItems = q(".navbar__logo, .navbar__links a, .navbar__right > *");
  const heroItems = q(".hero__eyebrow, .hero__title, .hero__text, .hero__ctas .btn", page);
  if (!window.gsap || !window.ScrollTrigger || !window.SplitText || reduceMotion) {
    [...navItems, ...heroItems, ...slots].forEach((el) => (el.style.visibility = "visible"));
    return;
  }
  gsap.registerPlugin(ScrollTrigger, SplitText);

  const ease = "power3.out";
  const fadeUp = { autoAlpha: 0, y: 18, duration: 0.9, ease };
  const once = (trigger, start = "top 85%") => ({ trigger, start, once: true });
  // Titres : chaque ligne monte derrière un masque agrandi (jambages : ç, q, p)
  const splitLines = (el) => {
    const split = SplitText.create(el, { type: "lines", mask: "lines" });
    gsap.set(split.masks, { paddingBottom: "0.14em", marginBottom: "-0.14em" });
    return split;
  };
  const LINES = { yPercent: 105, duration: 1.1, ease: "power4.out", stagger: 0.1 };

  /* ---------- 4. Intro ---------- */
  function intro() {
    const title = page.querySelector(".hero__title");
    const split = splitLines(title);
    gsap.set(title, { visibility: "visible" });
    const fade = { autoAlpha: 0, y: 14, duration: 0.8, ease };
    const tl = gsap.timeline({ delay: 0.15, onComplete: () => split.revert() })
      .from(page.querySelector(".opening__bg"), { scale: 1.08, duration: 1.8, ease: "power2.out" }, 0)
      .from(split.lines, { ...LINES, stagger: 0.11 }, 0)
      .from(q(".hero__eyebrow", page), fade, 0.45)
      .from(q(".hero__text", page), fade, 0.65)
      .from(q(".hero__ctas .btn", page), { ...fade, stagger: 0.08 }, 0.8);
    if (!document.documentElement.classList.contains("nav-persist")) {
      tl.from(q(".navbar__logo"), { autoAlpha: 0, y: -10, duration: 0.7, ease }, 1.0)
        .from(q(".navbar__links a"), { autoAlpha: 0, y: -10, duration: 0.6, ease, stagger: 0.05 }, 1.1)
        .from(q(".navbar__right > *"), { autoAlpha: 0, y: -10, duration: 0.6, ease, stagger: 0.06 }, 1.15);
    }

    // Volumes : glissent depuis le bord droit de la carte, penchés en arrière, basculent légèrement
    // vers l'avant à l'arrivée puis se redressent (l'entrée des livres de l'accueil, en plus court)
    const edge = card.getBoundingClientRect().right;
    gsap.set(slots, { visibility: "visible", transformOrigin: "0% 100%" });
    slots.forEach((slot, i) => {
      const at = 0.5 + i * 0.13;
      tl.fromTo(slot, { x: edge - slot.getBoundingClientRect().left + 40 + i * 30 }, { x: 0, duration: 1.7, ease: "power4.out" }, at)
        .fromTo(slot, { rotation: 2 }, { rotation: -1.6, duration: 0.95, ease: "sine.inOut" }, at)
        .to(slot, { rotation: 0, duration: 0.8, ease: "sine.inOut", onComplete: () => gsap.set(slot, { clearProps: "transform,transformOrigin" }) }, at + 0.95);
    });
  }

  /* ---------- 5. Apparitions au scroll ---------- */
  function reveals() {
    // En-têtes de section : surtitre, titre, chapeau
    q("[data-head]", page).forEach((head) => {
      const split = splitLines(head.querySelector(".hotel-head__title"));
      const lead = q(".hotel-head__lead", head);
      const tl = gsap.timeline({ scrollTrigger: once(head, "top 80%"), onComplete: () => split.revert() })
        .from(split.lines, LINES, 0.1);
      const eyebrow = head.querySelector(".hotel-head__eyebrow");
      if (eyebrow) tl.from(eyebrow, fadeUp, 0);
      if (lead.length) tl.from(lead, { ...fadeUp, stagger: 0.1 }, 0.35);
    });

    figures();

    // Enjeux : chaque ligne monte quand elle entre dans l'écran (comme les expertises de l'accueil ;
    // vraie liste seulement : pas la copie claire du survol, js/expertises.js)
    const stakes = q(".expertises__list > .expertise", page);
    const arts = (rows) => rows.map((li) => li.querySelector(".expertise__art img"));
    gsap.set(stakes, { opacity: 0, y: 24 }); // opacité seule : liens atteignables au clavier
    gsap.set(arts(stakes), { scale: 1.1 });
    ScrollTrigger.batch(stakes, {
      start: "top 88%",
      once: true,
      onEnter: (batch) => {
        gsap.to(batch, { opacity: 1, y: 0, duration: 0.9, ease, stagger: 0.1 });
        gsap.to(arts(batch), { scale: 1, duration: 1.4, ease: "power2.out", stagger: 0.1 });
      },
    });

    // Livre collant : il glisse à sa place une fois, à l'entrée de la section
    gsap.from(page.querySelector("[data-tomes]"), {
      autoAlpha: 0, x: 90, rotation: 2.5, transformOrigin: "0% 100%", duration: 1.3, ease,
      clearProps: "transform,transformOrigin", scrollTrigger: once(prestations[0], "top 78%"),
    });

    // Prestations : le texte monte, puis les filets se tracent
    prestations.forEach((el) => {
      const items = q(".prestation__item", el);
      gsap.timeline({ scrollTrigger: once(el, "top 78%") })
        .from(el.querySelector(".prestation__intro").children, { ...fadeUp, stagger: 0.08 }, 0.1);
      gsap.timeline({ scrollTrigger: once(el.querySelector(".prestation__list"), "top 88%") })
        .from(items, { autoAlpha: 0, y: 12, duration: 0.8, ease, stagger: 0.06 }, 0)
        .fromTo(items, { "--draw": 0 }, { "--draw": 1, duration: 1.1, ease: "power2.inOut", stagger: 0.06 }, 0.05);
    });

    // CTA : le fond se resserre, le titre monte, puis le texte et le bouton
    // (opacité seule : le bouton reste atteignable au clavier avant d'apparaître)
    const ctaTitle = splitLines(cta.querySelector(".cta__title"));
    const ctaEyebrow = cta.querySelector(".cta__eyebrow");
    const ctaIn = gsap.timeline({ scrollTrigger: once(cta, "top 75%"), onComplete: () => ctaTitle.revert() })
      .from(cta.querySelector(".cta__bg"), { scale: 1.08, duration: 1.6, ease: "power2.out" }, 0)
      .from(ctaTitle.lines, LINES, 0.1)
      .from(q(".cta__text, .cta__button", cta), { opacity: 0, y: 12, duration: 0.9, ease, stagger: 0.08 }, 0.35);
    if (ctaEyebrow) ctaIn.from(ctaEyebrow, { ...fadeUp, y: 12 }, 0);

    // FAQ : les questions apparaissent par petits groupes
    // (opacité seule : sinon la touche Tab saute les questions pas encore apparues)
    const questions = q(".faq__item", page);
    gsap.set(questions, { opacity: 0, y: 18 });
    ScrollTrigger.batch(questions, {
      start: "top 90%",
      once: true,
      onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 0.9, ease, stagger: 0.08 }),
    });

    // Clavier : une ligne qui reçoit le focus avant d'être apparue s'affiche aussitôt
    page.addEventListener("focusin", (e) => {
      const row = e.target.closest(".faq__item, .expertise");
      if (row && getComputedStyle(row).opacity === "0") gsap.to(row, { opacity: 1, y: 0, duration: 0.3, ease });
    });
  }

  /* Chiffres clés : chaque carte se déplie depuis la case de texte qu'elle touche, comme sur l'accueil
     (frises tracées, filigrane qui monte, chiffre compté) ; empilées, du haut vers le bas. */
  function figures() {
    const OPEN = "inset(0% 0% 0% 0%)";
    const CLIP_FROM = {
      top: "inset(100% 0% 0% 0%)",   // vers le haut, depuis son bord bas
      left: "inset(0% 0% 0% 100%)",  // vers la gauche, depuis son bord droit
      right: "inset(0% 100% 0% 0%)", // vers la droite, depuis son bord gauche
      bottom: "inset(0% 0% 100% 0%)", // vers le bas, depuis son bord haut
    };
    // Écriture française du nombre compté, avec les décimales de data-count (« 126.5 » → 126,5) ;
    // espace insécable ordinaire entre les milliers : la fine ne se voit presque pas en Gambetta
    const formatter = (value) => {
      const digits = (value.split(".")[1] || "").length;
      const fr = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
      return (v) => fr.format(v).replace(/\u202f/g, "\u00a0");
    };
    q("[data-stat]", page).forEach((stat) => {
      const [bandTop, bandBottom] = q(".stat__bands", stat);
      const title = stat.querySelector(".stat__title");
      const num = title.querySelector("[data-count]");
      const counter = { v: 0 };
      const format = formatter(num.dataset.count);
      // Grille complète (3 colonnes) : la carte touche sa case de texte
      const cross = getComputedStyle(stat.parentElement).gridTemplateColumns.split(" ").length === 3;
      // Largeur figée sur la valeur finale : le titre ne bouge pas pendant le compte
      Object.assign(num.style, { display: "inline-block", textAlign: "right", width: `${num.getBoundingClientRect().width}px` });
      num.textContent = format(0);
      gsap.timeline({
        scrollTrigger: once(stat, "top 80%"),
        // clip-path retiré à la fin (sinon liseré d'anticrénelage entre cases voisines)
        onComplete: () => { gsap.set([stat, bandTop, bandBottom], { clearProps: "clipPath" }); num.removeAttribute("style"); },
      })
        .fromTo(stat, { clipPath: cross ? CLIP_FROM[stat.dataset.stat] : "inset(0% 0% 100% 0%)" }, { clipPath: OPEN, duration: 1.1, ease: "power3.inOut" }, 0)
        .fromTo(bandTop, { clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: OPEN, duration: 1.3, ease: "power2.inOut" }, 0.35)
        .fromTo(bandBottom, { clipPath: "inset(0% 0% 0% 100%)" }, { clipPath: OPEN, duration: 1.3, ease: "power2.inOut" }, 0.35)
        .from(stat.querySelector(".stat__watermark"), { autoAlpha: 0, yPercent: 16, duration: 1.6, ease }, 0.45)
        .from(title, { autoAlpha: 0, y: 24, duration: 1.1, ease: "power4.out" }, 0.55)
        .to(counter, {
          v: Number(num.dataset.count), duration: 1.4, ease: "power2.out",
          onUpdate: () => (num.textContent = format(counter.v)),
        }, 0.55)
        .from(stat.querySelector(".stat__text"), { ...fadeUp, y: 12 }, 0.8);
    });
    q(".heritage__text", page).forEach((text) => gsap.from(text, { ...fadeUp, scrollTrigger: once(text, "top 88%") }));
    q(".heritage__more", page).forEach((more) => gsap.from(more.querySelector(".btn"), { opacity: 0, y: 12, duration: 0.9, ease, scrollTrigger: once(more, "top 92%") }));
  }

  /* ---------- 6. FAQ : ouverture / fermeture animées ---------- */
  q(".faq__item", page).forEach((item) => {
    const answer = item.querySelector(".faq__answer");
    const open = () => {
      const wasOpen = item.open;
      item.classList.remove("is-closing");
      item.open = true;
      gsap.killTweensOf(answer);
      if (!wasOpen) gsap.set(answer, { height: 0, autoAlpha: 0 });
      gsap.to(answer, {
        height: "auto", autoAlpha: 1, duration: 0.5, ease: "power3.out",
        clearProps: "height,opacity,visibility",
      });
    };
    const close = () => {
      item.classList.add("is-closing"); // l'icône revient sur « + » dès le clic
      gsap.killTweensOf(answer);
      gsap.to(answer, {
        height: 0, autoAlpha: 0, duration: 0.4, ease: "power3.inOut",
        onComplete: () => {
          item.open = false;
          item.classList.remove("is-closing");
          gsap.set(answer, { clearProps: "height,opacity,visibility" });
        },
      });
    };
    item.querySelector("summary").addEventListener("click", (e) => {
      e.preventDefault();
      if (item.open && !item.classList.contains("is-closing")) close();
      else open();
    });
  });

  /* ---------- Lancement : une fois les polices chargées (découpe des lignes) ---------- */
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  fontsReady.then(() => {
    scaleBooks();
    intro();
    reveals();
  });
})();
