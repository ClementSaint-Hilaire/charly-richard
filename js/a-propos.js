/* =========================================================
   Cabinet Charly-Richard — page « Le Cabinet » (a-propos.html)
   1. Intro : titre (lignes masquées, même geste que le hero de l'accueil), sommaire,
      premier volume, navbar ; le titre et le millésime du chapitre 01 attendent que ce volume soit posé
   2. Lecture horizontale (≥ 992px, animations actives) : la scène s'épingle sous la navbar,
      la piste des chapitres défile de droite à gauche au rythme du scroll vertical
      - échelle des volumes (--k) : le plus haut prend la hauteur utile de la scène
      - sommaire et « Revenir au sommaire » : position de scroll équivalente
      - clavier : l'élément qui prend le focus hors de l'écran y est ramené ;
        flèches gauche / droite : défilement
      - pavé tactile : un glissement horizontal fait aussi avancer la lecture
   3. Animations dans la piste (ScrollTrigger containerAnimation) : volumes qui arrivent par la droite,
      titres, tirages qui se découvrent (et parallaxe), millésime, filets tracés,
      chiffres comptés, signature
   4. Lecture verticale (petits écrans) : apparitions simples au scroll
   Navbar : transparente et en clair au-dessus de la quatrième de couverture et du footer
   Mouvement réduit ou GSAP indisponible : lecture verticale, tout est affiché d'emblée.
   (IIFE : les scripts classiques partagent la portée globale)
   ========================================================= */
(function () {
  const page = document.querySelector("[data-cabinet]");
  if (!page) return;
  const q = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const navbar = document.querySelector(".navbar");
  const stage = page.querySelector("[data-stage]");
  const track = page.querySelector("[data-track]");
  const cover = page.querySelector("[data-cover]");
  const chapters = q("[data-chapter]", page);
  const closing = page.querySelector("[data-closing]");
  const volumes = q("[data-volume]", page);

  /* Navbar au-dessus de la quatrième de couverture puis du footer (sombres) : transparente, en clair.
     (Lecture horizontale : la quatrième de couverture ne remonte sous la navbar qu'une fois la scène libérée.) */
  if (navbar && closing) {
    const tone = () => navbar.classList.toggle("is-over-dark", closing.getBoundingClientRect().top < navbar.offsetHeight / 2);
    window.addEventListener("scroll", tone, { passive: true });
    window.addEventListener("resize", tone);
    tone();
  }

  const navItems = q(".navbar__logo, .navbar__links a, .navbar__right > *");
  const introItems = q("[data-intro]", page);
  const showAll = () => [...navItems, ...introItems].forEach((el) => (el.style.visibility = "visible"));

  if (!window.gsap || !window.ScrollTrigger) { showAll(); return; }
  gsap.registerPlugin(ScrollTrigger, SplitText);

  const ease = "power3.out";
  const fadeUp = { autoAlpha: 0, y: 24, duration: 0.9, ease };

  // Retours à la ligne que le navigateur calcule dans un titre (text-wrap: balance compris), figés en <br>.
  // SplitText coupe « au plus long » : sans cela, les lignes de l'animation ne sont pas celles du texte
  // restitué à la fin, et un mot saute d'une ligne à l'autre (« … collectif, la / proximité… » puis
  // « … collectif, / la proximité… »). Les <br> sont retirés à la restitution (onRevert).
  // Titres à texte direct seulement (texte et <br>) : SplitText découpe autrement un texte imbriqué (citation dans un <p>).
  const freezeLines = (el) => {
    if (![...el.children].every((child) => child.nodeName === "BR")) return;
    const range = document.createRange();
    const breaks = [];
    let lastTop = null;
    el.childNodes.forEach((node) => {
      if (node.nodeName === "BR") { lastTop = null; return; } // saut déjà forcé par le balisage
      if (node.nodeType !== Node.TEXT_NODE) return;
      // mots séparés par une vraie espace (l'insécable &nbsp; reste dans le mot)
      for (const word of node.data.matchAll(/[^ \t\n\r\f]+/g)) {
        range.setStart(node, word.index);
        range.setEnd(node, word.index + 1);
        const rect = range.getClientRects()[0];
        if (!rect) continue;
        if (lastTop !== null && rect.top > lastTop + rect.height / 2) breaks.push([node, word.index]);
        lastTop = rect.top;
      }
    });
    // de la fin vers le début : les indices restent valables dans un même nœud texte
    breaks.reverse().forEach(([node, i]) => {
      const br = document.createElement("br");
      br.dataset.frozen = "";
      node.parentNode.insertBefore(br, node.splitText(i));
    });
  };

  // Lignes d'un titre : montent derrière un masque (jambages préservés, comme sur l'accueil)
  const splitLines = (el) => {
    freezeLines(el);
    const split = SplitText.create(el, {
      type: "lines", mask: "lines",
      onRevert: () => q("br[data-frozen]", el).forEach((br) => br.remove()),
    });
    gsap.set(split.masks, { paddingBottom: "0.14em", marginBottom: "-0.14em" });
    return split;
  };

  /* Premier volume : le titre et le millésime du chapitre 01 n'apparaissent qu'une fois qu'il est posé.
     landing : file des apparitions en attente pendant qu'il glisse (intro, lecture horizontale), sinon null. */
  let landing = null;
  const afterLanding = (play) => (landing ? landing.push(play) : play());

  /* ---------- 1. Intro ---------- */
  function intro(horizontal) {
    if (reduceMotion) { showAll(); return; }
    const title = cover.querySelector(".cover__title");
    // Lecture horizontale : largeur du titre figée pendant la découpe. En lignes séparées, il se réduirait
    // à sa plus longue ligne ; la page de titre (largeur auto) rétrécirait, et tout ce qui suit, premier
    // volume compris, se décalerait d'un coup à la fin de l'intro (déclencheurs de la piste faussés d'autant).
    if (horizontal) gsap.set(title, { width: title.getBoundingClientRect().width });
    const split = splitLines(title);
    gsap.set(title, { visibility: "visible" });
    const fade = { autoAlpha: 0, y: 14, duration: 0.8, ease };
    const tl = gsap.timeline({ delay: 0.15, onComplete: () => { split.revert(); gsap.set(title, { clearProps: "width" }); } })
      .from(split.lines, { yPercent: 105, duration: 1.1, ease: "power4.out", stagger: 0.11 })
      .from(q(".toc__item", cover), { ...fade, stagger: 0.07 }, 0.5)
      .from(q(".navbar__logo"), { autoAlpha: 0, y: -10, duration: 0.7, ease }, 1.0)
      .from(q(".navbar__links a"), { autoAlpha: 0, y: -10, duration: 0.6, ease, stagger: 0.05 }, 1.1)
      .from(q(".navbar__right > *"), { autoAlpha: 0, y: -10, duration: 0.6, ease, stagger: 0.06 }, 1.15);
    // Lecture horizontale : le premier volume glisse depuis le bord droit de l'écran jusqu'à sa place
    // (seulement s'il est à l'écran : rechargée plus loin dans la lecture, la page ne le fait pas traverser)
    if (horizontal) {
      const r = volumes[0].getBoundingClientRect();
      const vw = stage.clientWidth;
      if (r.right > 0 && r.left < vw) {
        landing = [];
        tl.from(volumes[0], {
          x: vw - r.left, duration: 1.6, ease: "power3.out",
          onComplete: () => { const waiting = landing || []; landing = null; waiting.forEach((play) => play()); },
        }, 0.55);
      }
    }
  }

  /* ---------- Animations communes (piste horizontale ou page verticale) ----------
     ca : animation de la piste (containerAnimation) ou null en lecture verticale. */
  function contentAnimations(ca) {
    const enter = (trigger, hStart = "left 82%", vStart = "top 85%") => ({
      trigger, containerAnimation: ca || undefined, start: ca ? hStart : vStart, once: true,
    });

    // En-têtes de chapitre : les lignes du titre montent l'une après l'autre
    // (chapitre 01 : pas avant que le premier volume soit posé)
    chapters.forEach((chapter, i) => {
      const head = chapter.querySelector(".chapter__head");
      const split = splitLines(head.querySelector(".chapter__title"));
      const tl = gsap.timeline({ paused: true, onComplete: () => split.revert() })
        .from(split.lines, { yPercent: 105, duration: 1.1, ease: "power4.out", stagger: 0.1 }, 0);
      ScrollTrigger.create({ ...enter(head), onEnter: () => (i ? tl.play() : afterLanding(() => tl.play())) });
    });

    // Textes : chaque bloc monte en entrant, décalé dans sa colonne
    q(".chapter__text > p, .chapter__lead, .chapter__statement", page).forEach((el) => {
      const col = el.closest(".chapter__col") || el.parentElement;
      const i = q(".chapter__text > p, .chapter__lead, .chapter__statement", col).indexOf(el);
      gsap.from(el, { ...fadeUp, delay: Math.max(0, i) * 0.1, scrollTrigger: enter(ca ? col : el, "left 85%") });
    });

    // Photographies : le tirage se découvre de gauche à droite, l'image se resserre
    q(".photo", page).forEach((fig) => {
      const frame = fig.querySelector(".photo__frame");
      const img = fig.querySelector(".photo__img");
      const caption = fig.querySelector(".photo__caption");
      // Découpe retirée à la fin de l'apparition
      const hidden = "inset(0% 0% 0% 100%)";
      const tl = gsap.timeline({
        scrollTrigger: enter(frame, "left 92%", "top 90%"),
        onComplete: () => gsap.set(frame, { clearProps: "clipPath" }),
      })
        .fromTo(frame, { clipPath: hidden }, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.3, ease: "power3.inOut" }, 0)
        .from(img, { scale: 1.25, duration: 1.8, ease: "power2.out" }, 0);
      if (caption) tl.from(caption, { ...fadeUp, y: 10 }, 0.7);
    });

    // Portraits : nom et fonction après la photo
    q(".member", page).forEach((m) => {
      gsap.from(q(".member__name, .member__role", m), { ...fadeUp, y: 12, stagger: 0.06, delay: 0.45, scrollTrigger: enter(m, "left 92%", "top 90%") });
    });

    // Millésime : les chiffres montent un à un derrière leur masque (pas avant que le premier volume soit posé)
    const vintage = page.querySelector(".vintage");
    if (vintage) {
      const split = SplitText.create(vintage, { type: "chars", mask: "chars" });
      const rise = gsap.from(split.chars, { yPercent: 110, duration: 1.3, ease: "power4.out", stagger: 0.09, paused: true });
      ScrollTrigger.create({ ...enter(vintage, "left 88%", "top 85%"), onEnter: () => afterLanding(() => rise.play()) });
    }

    // Chiffres : la carte se déplie depuis le bas, les frises se tracent, les nombres comptent
    const figures = page.querySelector("[data-figures]");
    if (figures) {
      const [bandTop, bandBottom] = q(".stat__bands", figures);
      const nums = q("[data-count]", figures);
      const counters = nums.map(() => ({ v: 0 }));
      nums.forEach((n) => {
        // largeur figée sur la valeur finale : le texte ne bouge pas pendant le compte
        n.textContent = n.dataset.count;
        n.style.display = "inline-block";
        n.style.textAlign = "right";
        n.style.minWidth = `${n.getBoundingClientRect().width}px`;
        n.textContent = "0";
      });
      const tl = gsap.timeline({ scrollTrigger: enter(figures, "left 85%"), onComplete: () => gsap.set([figures, bandTop, bandBottom], { clearProps: "clipPath" }) })
        .fromTo(figures, { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.1, ease: "power3.inOut" }, 0)
        .fromTo(bandTop, { clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.3, ease: "power2.inOut" }, 0.35)
        .fromTo(bandBottom, { clipPath: "inset(0% 0% 0% 100%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.3, ease: "power2.inOut" }, 0.35)
        .from(q(".figure__label", figures), { ...fadeUp, y: 12, stagger: 0.12 }, 0.7);
      nums.forEach((n, i) => {
        tl.to(counters[i], {
          v: Number(n.dataset.count), duration: 1.5, ease: "power2.out",
          onUpdate: () => (n.textContent = Math.round(counters[i].v)),
        }, 0.55 + i * 0.12);
      });
    }

    // Méthode : numéros, titres et textes de chaque étape
    q(".method__step", page).forEach((step) => {
      gsap.timeline({ scrollTrigger: enter(step, "left 78%", "top 85%") })
        .from(step.querySelector(".method__num"), { yPercent: 40, autoAlpha: 0, duration: 1, ease }, 0)
        .from(q(".method__title, .method__text", step), { ...fadeUp, y: 16, stagger: 0.08 }, 0.15);
    });

    // Générations : légendes
    q(".lineage__label", page).forEach((label) => {
      gsap.from(label.children, { ...fadeUp, y: 14, stagger: 0.07, scrollTrigger: enter(label.parentElement, "left 75%", "top 85%") });
    });

    // Valeurs : chaque couverture se redresse en entrant, comme un livre posé sur l'étagère
    q(".value", page).forEach((v, i) => {
      gsap.from(v, {
        y: 60, rotation: i % 2 ? -2.5 : 2.5, autoAlpha: 0, duration: 1.1, ease,
        scrollTrigger: enter(v, "left 92%", "top 90%"),
      });
    });

    // Citation : les lignes montent, puis l'auteur
    const maxim = page.querySelector("[data-maxim]");
    if (maxim) {
      const split = splitLines(maxim.querySelector(".maxim__quote"));
      gsap.timeline({ scrollTrigger: enter(maxim, "left 70%", "top 80%"), onComplete: () => split.revert() })
        .from(maxim.querySelector(".maxim__label"), { ...fadeUp, y: 12 }, 0)
        .from(split.lines, { yPercent: 105, duration: 1.1, ease: "power4.out", stagger: 0.1 }, 0.1)
        .from(maxim.querySelector(".maxim__cite > span"), { ...fadeUp, y: 12 }, 0.5);
    }

    // Quatrième de couverture : le fond se resserre, le titre monte, puis le texte et les liens
    if (closing) {
      const split = splitLines(closing.querySelector(".cta__title"));
      gsap.timeline({ scrollTrigger: enter(closing, "left 55%", "top 75%"), onComplete: () => split.revert() })
        .from(closing.querySelector(".cta__bg"), { scale: 1.08, duration: 1.6, ease: "power2.out" }, 0)
        .from(split.lines, { yPercent: 105, duration: 1.1, ease: "power4.out", stagger: 0.1 }, 0.1)
        // opacité seule (pas autoAlpha) : le bouton et le lien restent atteignables au clavier avant d'apparaître
        .from(q(".cta__text, .cta__button, .closing__back", closing), { opacity: 0, y: 12, duration: 0.9, ease, stagger: 0.08 }, 0.35);
    }
  }

  /* ---------- Signature : un trait continu à vitesse de plume régulière, puis le point du « i » ---------- */
  function signatureTimeline() {
    const [stroke, dot] = q("[data-maxim] [data-signature] path", page);
    const from = { strokeDashoffset: 1.01 };
    const to = { strokeDashoffset: 0, autoRound: false };
    const t = gsap.timeline();
    if (stroke) t.fromTo(stroke, from, { ...to, duration: 1, ease: "power1.inOut" });
    if (dot) t.fromTo(dot, from, { ...to, duration: 0.08, ease: "none" }, "+=0.05");
    return t;
  }

  /* ---------- 2. Lecture horizontale ---------- */
  function setupHorizontal() {
    page.classList.add("is-horizontal");
    document.documentElement.classList.add("has-hscroll");

    // Échelle des volumes : le plus haut (652px dans Figma) occupe la hauteur utile
    const measure = () => {
      const cs = getComputedStyle(page);
      const ch = stage.clientHeight - parseFloat(cs.getPropertyValue("--pad-top")) - parseFloat(cs.getPropertyValue("--pad-bottom"));
      page.style.setProperty("--k", gsap.utils.clamp(0.5, 1.3, ch / 652).toFixed(4));
    };
    measure();
    ScrollTrigger.addEventListener("refreshInit", measure);

    const distance = () => Math.max(0, track.scrollWidth - stage.clientWidth);
    const scroll = gsap.to(track, {
      x: () => -distance(),
      ease: "none",
      scrollTrigger: {
        trigger: stage,
        start: () => `top ${navbar.offsetHeight}px`,
        end: () => `+=${distance()}`,
        pin: true,
        scrub: 0.8,
        anticipatePin: 1,
        invalidateOnRefresh: true,
      },
    });
    const st = scroll.scrollTrigger;
    const reading = () => window.scrollY >= st.start - 1 && window.scrollY <= st.end + 1;

    // Position de scroll qui amène l'abscisse x de la piste au bord gauche de l'écran
    const scrollToX = (x, smooth) => {
      const top = gsap.utils.clamp(st.start, st.end, st.start + x);
      window.scrollTo({ top, behavior: smooth ? "smooth" : "auto" });
    };
    const xOf = (el) => (el === cover ? 0 : el.offsetLeft);

    // Liens internes (sommaire, retour au sommaire)
    let navigating = false;
    const targetOf = (hash) => {
      const el = hash.length > 1 && document.getElementById(decodeURIComponent(hash.slice(1)));
      return el && track.contains(el) ? el : null;
    };
    const goTo = (target, smooth) => {
      navigating = true;
      scrollToX(xOf(target), smooth);
      // Focus déplacé sur la cible (lecteurs d'écran, clavier), sans défilement natif
      if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
      setTimeout(() => (navigating = false), 100);
    };
    const onAnchor = (e) => {
      const a = e.target.closest('a[href^="#"]');
      const target = a && targetOf(a.hash);
      if (!target) return;
      e.preventDefault();
      history.replaceState(null, "", a.hash);
      goTo(target, true);
    };
    page.addEventListener("click", onAnchor);
    // Ancre modifiée sans rechargement (barre d'adresse, lien venu d'ailleurs dans la page)
    const onHash = () => { const target = targetOf(location.hash); if (target) goTo(target, false); };
    window.addEventListener("hashchange", onHash);

    // Clavier : un élément focalisé hors de l'écran est amené au premier quart de l'écran
    const onFocus = (e) => {
      if (navigating || !track.contains(e.target)) return;
      const r = e.target.getBoundingClientRect();
      const vw = stage.clientWidth;
      if (r.left >= 0 && r.right <= vw) return;
      scrollToX(-gsap.getProperty(track, "x") + r.left - vw * 0.25, false);
    };
    page.addEventListener("focusin", onFocus);

    // Flèches gauche / droite : la lecture avance ou recule
    const onKey = (e) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !/^Arrow(Left|Right)$/.test(e.key)) return;
      if (e.target.closest?.("input, textarea, select, [contenteditable]") || !reading()) return;
      e.preventDefault();
      window.scrollBy({ top: (e.key === "ArrowRight" ? 1 : -1) * stage.clientWidth * 0.4, behavior: "smooth" });
    };
    window.addEventListener("keydown", onKey);

    // Pavé tactile : un glissement horizontal fait défiler la page (donc la piste)
    const onWheel = (e) => {
      if (!reading() || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      window.scrollBy(0, e.deltaMode === 1 ? e.deltaX * 16 : e.deltaX);
    };
    window.addEventListener("wheel", onWheel, { passive: true });

    /* ---------- 3. Animations dans la piste ---------- */
    const along = (trigger, start, end, extra = {}) => ({
      trigger, containerAnimation: scroll, start, end, scrub: true, invalidateOnRefresh: true, ...extra,
    });

    // Volumes : glissent de droite à gauche en entrant, plus vite que la page, et se posent à leur place
    // (le premier fait partie de l'intro). Déclencheur : le chapitre, dont le volume est le premier
    // élément ; mesuré sur le volume lui-même, le départ serait retardé d'autant qu'il est poussé à droite.
    volumes.slice(1).forEach((v) => {
      gsap.fromTo(v, { x: () => stage.clientWidth * 0.4 }, {
        x: 0, ease: "power2.out", scrollTrigger: along(v.closest("[data-chapter]"), "left right", "left 60%", { scrub: 0.6 }),
      });
    });

    // Parallaxe des photos dans leur cadre
    q(".photo__img", page).forEach((img) => {
      gsap.fromTo(img, { xPercent: -5 }, { xPercent: 5, ease: "none", scrollTrigger: along(img.parentElement, "left right", "right left") });
    });

    // Millésime : glisse un peu moins vite que la page (profondeur)
    const vintage = page.querySelector(".vintage");
    if (vintage) {
      gsap.fromTo(vintage, { x: () => stage.clientWidth * 0.1 }, {
        x: () => -stage.clientWidth * 0.04, ease: "none", scrollTrigger: along(vintage, "left right", "right left"),
      });
    }

    // Filets continus : tracés au rythme de la lecture
    const lineage = page.querySelector("[data-lineage]");
    if (lineage) {
      gsap.fromTo(lineage, { "--draw": 0 }, { "--draw": 1, ease: "none", scrollTrigger: along(lineage, "left 85%", "right 70%") });
    }
    const method = page.querySelector("[data-method]");
    if (method) {
      gsap.fromTo(method, { "--draw": 0 }, { "--draw": 1, ease: "none", scrollTrigger: along(method, "left 80%", "right 75%") });
    }

    // Signature : tracée pendant que la citation traverse le milieu de l'écran
    const maxim = page.querySelector("[data-maxim]");
    if (maxim) {
      ScrollTrigger.create({ ...along(maxim, "center 72%", "center 38%", { scrub: 0.8 }), animation: signatureTimeline() });
    }

    // Intro d'abord : la file d'attente du premier volume doit exister avant que les déclencheurs
    // des apparitions, créés ensuite, puissent se déclencher
    intro(true);
    contentAnimations(scroll);

    // Arrivée sur un chapitre (a-propos.html#equipe) : la mise en page verticale initiale
    // a pu faire défiler le navigateur ; on se place sur le chapitre dans la piste
    if (targetOf(location.hash)) {
      ScrollTrigger.refresh();
      scrollToX(xOf(targetOf(location.hash)), false);
    }

    return () => {
      page.classList.remove("is-horizontal");
      document.documentElement.classList.remove("has-hscroll");
      ScrollTrigger.removeEventListener("refreshInit", measure);
      page.removeEventListener("click", onAnchor);
      window.removeEventListener("hashchange", onHash);
      page.removeEventListener("focusin", onFocus);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel);
      page.style.removeProperty("--k");
      landing = null; // intro interrompue (passage en lecture verticale) : plus rien n'attend le volume
    };
  }

  /* ---------- 4. Lecture verticale (petits écrans) ---------- */
  function setupVertical() {
    contentAnimations(null);
    intro(false);
    const sig = page.querySelector("[data-maxim] [data-signature]");
    if (sig) {
      ScrollTrigger.create({ trigger: sig, start: "top 90%", end: "bottom 55%", scrub: 0.8, animation: signatureTimeline() });
    }
  }

  /* ---------- Lancement ---------- */
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  fontsReady.then(() => {
    if (reduceMotion) { showAll(); return; }
    const mm = gsap.matchMedia();
    mm.add({ wide: "(min-width: 992px)", narrow: "(max-width: 991px)" }, (ctx) =>
      ctx.conditions.wide ? setupHorizontal() : setupVertical());
  });
})();
