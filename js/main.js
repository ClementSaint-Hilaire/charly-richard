/* =========================================================
   Cabinet Charly-Richard — page d'accueil
   1. Horloge Paris (navbar) : js/navbar.js
   2. Échelle des livres (petits écrans)
   3. Entrée des livres : simulation physique (glissent de droite à gauche,
      s'inclinent et se reposent les uns sur les autres)
   4. Scroll : les livres deviennent les mots-clés de la section 2,
      les autres mots arrivent depuis l'extérieur de l'écran
   4b. Sortie de la section 2 (épinglée) : citation et mots s'éloignent
       (rétrécissent, se floutent, s'effacent) pendant que la section 3 monte par-dessus
   5. Lévitation des mots
   6. Intro du hero : textes + navbar (ordre = hiérarchie de l'info)
   7. Logo : logotype -> monogramme au scroll : js/navbar.js
   8. Section 3 : livres qui montent, traits ✓/✕, livres qui se referment
      puis se rouvrent sur l'histoire du cabinet
   9. Apparitions au scroll (citation, section 4, chiffres clés, comparatif mobile, CTA, FAQ)
   10. Chiffres clés : la section s'épingle, la citation du centre est remplacée au scroll
   11. Témoignages : la grille de cartes se disperse à l'arrivée de la section
   12. FAQ : ouverture / fermeture animées des questions (accordéon)
   ========================================================= */

gsap.registerPlugin(ScrollTrigger, SplitText);

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const booksRow = document.querySelector("[data-books]");
const slots = [...booksRow.querySelectorAll(".book-slot")]; // tous les livres de l'étagère (entrée, échelle)
const chipSlots = slots.filter((s) => !s.classList.contains("book-slot--deco")); // sans les livres d'habillage
const books = chipSlots.map((s) => s.querySelector(".book")); // ceux qui deviennent les mots-clés
const keywords = document.querySelector("[data-keywords]");
// Livres d'habillage masqués quand la rangée ne tient plus (CSS) : on ne compte que les livres affichés
const shownSlots = () => slots.filter((s) => getComputedStyle(s).display !== "none");

/* ---------- 1. Horloge : voir js/navbar.js ---------- */

/* ---------- 2. Échelle des livres ---------- */
const BOOK_GAP = 24; // écart Figma entre deux livres
function scaleBooks() {
  const shown = shownSlots();
  // largeur Figma de la rangée affichée : somme des --w + écarts
  const row = shown.reduce((w, s) => w + parseFloat(s.style.getPropertyValue("--w")), 0) + (shown.length - 1) * BOOK_GAP;
  const k = Math.min(1, booksRow.clientWidth / row);
  booksRow.style.setProperty("--k", k.toFixed(4));
}
scaleBooks();
window.addEventListener("resize", scaleBooks);

/* ---------- Utilitaire : position dans le document, sans les transforms ---------- */
function docOffset(el) {
  let x = 0, y = 0;
  for (let n = el; n; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
  return { x, y };
}

/* ---------- 3. Entrée des livres (physique) ----------
   Chaque livre est un corps rigide qui pivote sur son coin inférieur.
   θ > 0 : le haut penche vers la gauche (pivot coin bas-gauche)
   θ < 0 : le haut penche vers la droite (pivot coin bas-droit)
   - Pendant la glissade, le livre penche en arrière (traînée).
   - À l'arrêt, l'inertie le fait basculer vers l'avant → il touche son voisin.
   - Le contact transmet le mouvement (effet domino) puis chacun se redresse. */
function bookEntrance() {
  return new Promise((resolve) => {
    if (reduceMotion) {
      slots.forEach((s) => (s.style.visibility = "visible"));
      return resolve();
    }

    const K = 90;          // raideur : le livre suit son inclinaison cible
    const C = 17;          // amortissement quasi critique → aucun rebond
    const LEAN_BACK = 0.05;  // inclinaison arrière en début de glissade (rad ≈ 3°)
    const LEAN_FWD = 0.075;  // inclinaison avant à l'arrivée (rad ≈ 4°) → se pose sur le voisin
    const DURATION = 1.8;  // durée de glissade (s)
    const STAGGER = 0.13;  // décalage entre livres (s) : arrivées enchaînées
    const DELAY = 0.2;

    const vw = window.innerWidth;
    const bodies = shownSlots().map((slot, i) => {
      const r = slot.getBoundingClientRect();
      return {
        slot,
        h: r.height,
        left: r.left,
        right: r.right,
        dist: vw - r.left + 60 + i * 30, // départ juste hors écran, à droite
        start: DELAY + i * STAGGER,
        x: 0, v: 0,
        th: 0, om: 0,
        arrived: false,
      };
    });
    bodies.forEach((b) => { b.x = b.dist; b.slot.style.visibility = "visible"; render(b); });

    function render(b) {
      const deg = (-b.th * 180) / Math.PI;
      b.slot.style.transformOrigin = b.th >= 0 ? "0% 100%" : "100% 100%";
      b.slot.style.transform = `translate3d(${b.x.toFixed(2)}px,0,0) rotate(${deg.toFixed(3)}deg)`;
    }

    const STEP = 1 / 120;
    let t = 0, acc = 0, last = performance.now();

    function step(dt) {
      t += dt;
      for (const b of bodies) {
        const s = (t - b.start) / DURATION;
        // Position : glissade en easeOutQuart → longue décélération, arrivée feutrée
        if (s <= 0) b.x = b.dist;
        else if (s < 1) b.x = b.dist * Math.pow(1 - s, 4);
        else { b.x = 0; b.arrived = true; }
        // Inclinaison cible : légèrement en arrière pendant la glissade,
        // puis bascule douce vers l'avant à l'arrivée (appui sur le voisin), puis retour à plat
        const sc = Math.max(0, s);
        const target = s <= 0 ? 0
          : -LEAN_BACK * Math.pow(Math.max(0, 1 - sc), 3) * Math.min(1, sc * 6)
            + (b === bodies[0] ? 0.6 : 1) * LEAN_FWD * Math.exp(-Math.pow((sc - 0.6) / 0.17, 2));
        b.om += (-K * (b.th - target) - C * b.om) * dt;
        b.th += b.om * dt;
      }
      // Contacts entre voisins (plusieurs passes pour propager)
      for (let pass = 0; pass < 4; pass++) {
        for (let i = 1; i < bodies.length; i++) {
          const a = bodies[i - 1], b = bodies[i];
          const y = Math.min(a.h, b.h) - 6; // hauteur du point de contact
          const baseGap = b.left - a.right;
          const gap = baseGap + b.x - a.x - y * Math.sin(b.th) + y * Math.sin(a.th);
          if (gap < 0) {
            const corr = -gap / y;
            b.th -= corr * 0.5;
            a.th += corr * 0.5;
            const rel = b.om - a.om;
            if (rel > 0) {
              const avg = (a.om + b.om) / 2, e = 0; // contact mou, sans rebond
              b.om = avg - (e * rel) / 2;
              a.om = avg + (e * rel) / 2;
            }
          }
        }
      }
    }

    function frame(now) {
      acc += Math.min(0.05, (now - last) / 1000);
      last = now;
      while (acc >= STEP) { step(STEP); acc -= STEP; }
      bodies.forEach(render);

      const done = bodies.every((b) => b.arrived && Math.abs(b.th) < 0.0004 && Math.abs(b.om) < 0.003);
      if (done) {
        bodies.forEach((b) => { b.slot.style.transform = ""; b.slot.style.transformOrigin = ""; });
        return resolve();
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}

/* ---------- 4. Scroll : livres → mots-clés ---------- */
function setupMorph() {
  const tl = gsap.timeline({
    defaults: { ease: "power2.inOut" },
    scrollTrigger: {
      trigger: keywords,
      start: "top 90%",
      end: "top top",
      scrub: 0.8,
      invalidateOnRefresh: true,
      onUpdate(self) {
        const floating = self.progress > 0.985;
        books.forEach((b) => {
          b.classList.toggle("is-chip", self.progress > 0.02);
          b.classList.toggle("is-floating", floating && !reduceMotion);
        });
      },
    },
  });

  books.forEach((book, i) => {
    const slot = chipSlots[i];
    const chip = keywords.querySelector(`[data-target="${book.dataset.chip}"]`);
    const color = getComputedStyle(chip).backgroundColor;
    const at = i * 0.06;

    const spine = book.querySelector(".book__spine");
    tl.fromTo(book, { x: 0, y: 0, width: "100%", height: "100%" }, {
      x: () => docOffset(chip).x - docOffset(slot).x,
      y: () => docOffset(chip).y - docOffset(slot).y,
      width: () => chip.offsetWidth,
      height: () => chip.offsetHeight,
      duration: 1,
    }, at)
      .to(spine, { borderRadius: 5, backgroundColor: color, duration: 1 }, at)
      .to(book.querySelector(".book__cover"), { opacity: 0, duration: 0.35, ease: "none" }, at + 0.05)
      .to(book.querySelector(".book__label"), { opacity: 1, duration: 0.3, ease: "none" }, at + 0.62);
  });

  // Livres d'habillage : pas de mot-clé, ils s'écartent de part et d'autre jusqu'à sortir de l'écran.
  // Variable --slide → propriété `translate` du slot (ombre comprise), indépendante de la transform de l'entrée.
  slots.filter((s) => !chipSlots.includes(s)).forEach((slot) => {
    const toLeft = slots.indexOf(slot) < slots.indexOf(chipSlots[0]);
    tl.fromTo(slot, { "--slide": "0px" }, {
      "--slide": () => {
        const left = docOffset(slot).x;
        return `${toLeft ? -(left + slot.offsetWidth + 80) : window.innerWidth - left + 80}px`;
      },
      duration: 0.8,
      ease: "power1.in",
    }, 0);
  });

  // Mots supplémentaires : depuis l'extérieur de l'écran, côté le plus proche
  const extras = [...keywords.querySelectorAll("[data-extra]")];
  extras.forEach((chip, j) => {
    tl.from(chip, {
      x: () => {
        const left = docOffset(chip).x;
        const fromLeft = left + chip.offsetWidth / 2 < window.innerWidth / 2;
        return fromLeft ? -(left + chip.offsetWidth + 80) : window.innerWidth - left + 80;
      },
      y: () => gsap.utils.random(-120, 120),
      rotation: () => gsap.utils.random(-14, 14),
      duration: 0.75,
      ease: "power3.out",
    }, 0.25 + j * 0.035);
  });

  return tl;
}

/* ---------- 4b. Sortie de la section 2 : la citation et les mots s'éloignent ----------
   La section 2 est épinglée (avec le hero, d'où viennent les livres-mots) :
   a. chaque élément rétrécit vers le centre de la section (point de fuite), se floute
      puis s'efface ; la citation part en premier, les mots suivent en différé, chacun
      avec sa propre profondeur → parallaxe ;
   b. en parallèle, la section 3 (comparatif) monte par-dessus presque aussitôt.
   Pilotage par variables CSS (--recede, --blur) et propriété `scale` indépendante :
   aucune interférence avec la transform GSAP (morph livres → mots) ni la lévitation. */
// Défilements exprimés en hauteur d'écran, depuis le début de la sortie
const HOLD = 0.15;   // avant que la section 3 n'apparaisse en bas de l'écran
const RECEDE = 0.8;  // durée de l'éloignement (la section 3 monte pendant ce temps)

function setupRecede() {
  if (reduceMotion) return;
  const intro = document.querySelector("[data-intro]");
  const next = document.querySelector("[data-about]");
  const quote = keywords.querySelector(".keywords__quote");
  const chips = [...books, ...keywords.querySelectorAll(".chip:not(.chip--target)")];
  const all = [quote, ...chips];
  const r = gsap.utils.random;

  // b. La section 3 démarre plus bas et passe au-dessus de la section 2 épinglée
  next.style.setProperty("--hold", HOLD);
  next.classList.add("is-overlay");
  ScrollTrigger.create({
    trigger: keywords,
    start: "top top",
    endTrigger: next,
    end: "top top", // la section 3 couvre tout l'écran : on libère
    pin: intro,
    pinSpacing: false,
  });

  // Point de fuite exprimé dans le repère de chaque mot (indépendant de sa transform GSAP)
  const measure = () => {
    const k = docOffset(keywords);
    const vx = k.x + keywords.offsetWidth / 2;
    const vy = k.y + keywords.offsetHeight / 2;
    chips.forEach((el) => {
      const o = docOffset(el);
      el.style.setProperty("--ox", `${(vx - o.x).toFixed(1)}px`);
      el.style.setProperty("--oy", `${(vy - o.y).toFixed(1)}px`);
    });
  };

  // a. Éloignement sur RECEDE écrans, pendant que la section 3 monte
  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: keywords,
      start: "top top",
      endTrigger: next,
      end: () => `top ${(1 - (RECEDE - HOLD)) * 100}%`, // RECEDE écrans après le début
      scrub: 0.8,
      onRefresh: measure,
      // Le filtre aplatit la 3D des livres : on ne l'applique que pendant la sortie
      onUpdate: (self) => all.forEach((el) => el.classList.toggle("is-receding", self.progress > 0.001)),
    },
  });

  // Citation : rétrécit, se floute, puis s'efface
  tl.fromTo(quote, { "--recede": 1 }, { "--recede": 0.5, duration: 0.6 }, 0)
    .fromTo(quote, { "--blur": "0px" }, { "--blur": "14px", duration: 0.55, ease: "power1.in" }, 0.25)
    .fromTo(quote, { opacity: 1 }, { opacity: 0, duration: 0.45, ease: "power1.in" }, 0.35);

  // Mots : même geste, en différé, profondeur propre à chacun
  chips.forEach((el) => {
    const lag = r(0.1, 0.3);
    tl.fromTo(el, { "--recede": 1 }, { "--recede": r(0.4, 0.7), duration: 0.55 }, lag)
      .fromTo(el, { "--blur": "0px" }, { "--blur": `${r(8, 13).toFixed(1)}px`, duration: 0.45, ease: "power1.in" }, lag + 0.2)
      .fromTo(el, { opacity: 1 }, { opacity: 0, duration: 0.4, ease: "power1.in" }, lag + 0.3);
  });

  measure();
  return tl;
}

/* ---------- 5. Lévitation : rythme propre à chaque mot ---------- */
[...keywords.querySelectorAll(".chip"), ...books].forEach((el) => {
  const r = gsap.utils.random;
  el.style.setProperty("--float-dur", `${r(3.2, 5.4).toFixed(2)}s`);
  el.style.setProperty("--float-delay", `${-r(0, 5).toFixed(2)}s`);
  el.style.setProperty("--float-y", `${-r(4, 9).toFixed(1)}px`);
  el.style.setProperty("--float-r", `${r(-0.8, 0.8).toFixed(2)}deg`);
});

/* ---------- 6. Intro du hero ----------
   1. h1 : chaque ligne monte depuis le bas, derrière un masque
   2. surtitre  3. paragraphe  4. boutons  5. navbar (logo, liens, droite) */
function heroIntro() {
  const q = (sel) => [...document.querySelectorAll(sel)];
  const title = document.querySelector(".hero__title");
  const eyebrow = q(".hero__eyebrow");
  const text = q(".hero__text");
  const ctas = q(".hero__ctas .btn");
  const logo = q(".navbar__logo");
  const links = q(".navbar__links a");
  const right = q(".navbar__right > *");
  const all = [title, ...eyebrow, ...text, ...ctas, ...logo, ...links, ...right];

  if (reduceMotion) {
    gsap.set(all, { visibility: "visible" });
    return gsap.timeline();
  }

  const split = SplitText.create(title, { type: "lines", mask: "lines", linesClass: "hero__line" });
  // line-height 1 : on agrandit le masque pour ne pas rogner les jambages (ç, q, p)
  gsap.set(split.masks, { paddingBottom: "0.14em", marginBottom: "-0.14em" });
  gsap.set(title, { visibility: "visible" });

  const ease = "power3.out";
  const fade = { autoAlpha: 0, y: 14, duration: 0.8, ease };

  return gsap.timeline({ delay: 0.15, onComplete: () => split.revert() })
    .from(split.lines, { yPercent: 105, duration: 1.1, ease: "power4.out", stagger: 0.11 })
    .from(eyebrow, fade, 0.45)
    .from(text, fade, 0.65)
    .from(ctas, { ...fade, stagger: 0.08 }, 0.8)
    .from(logo, { autoAlpha: 0, y: -10, duration: 0.7, ease }, 1.0)
    .from(links, { autoAlpha: 0, y: -10, duration: 0.6, ease, stagger: 0.05 }, 1.1)
    .from(right, { autoAlpha: 0, y: -10, duration: 0.6, ease, stagger: 0.06 }, 1.15);
}

/* ---------- 7. Logo : voir js/navbar.js ---------- */

/* ---------- 8. Section 3 : livres, comparatif, histoire ----------
   a. Les deux livres montent depuis le bas de l'écran, le comparatif apparaît
   b. Scène épinglée : les filets du comparatif se tracent, ligne après ligne,
      d'un seul trait de « Sans » à « Avec »
   c. Les livres se referment au centre (le comparatif s'efface)
   d. Ils se rouvrent et l'histoire du cabinet apparaît par derrière,
      découpée exactement entre leurs bords intérieurs */
const about = document.querySelector("[data-about]");
const navbar = document.querySelector(".navbar");

function setupAbout() {
  if (!about) return;
  const stage = about.querySelector("[data-about-stage]");
  const compare = about.querySelector("[data-compare]");
  const story = about.querySelector("[data-about-story]");
  // Titre + texte de l'histoire
  const storyParts = [story.querySelector(".about__title"), story.querySelector(".about__text")];
  // Apparition : titre et texte forment un seul bloc (sans décalage), flou puis net
  const REVEAL_FROM = { autoAlpha: 0, filter: "blur(16px)" };
  const REVEAL_TO = { autoAlpha: 1, filter: "blur(0px)", duration: 1.3, ease: "power2.out" };
  // … et il grandit de 0.6 à 1 : les deux éléments grandissent autour du même point, le centre
  // du bloc, pour que l'ensemble grandisse d'un seul tenant (sans changer l'écart entre eux)
  const blockOrigin = (i, el) => {
    const [title, text] = storyParts;
    const mid = (title.offsetTop + text.offsetTop + text.offsetHeight) / 2;
    return `50% ${(mid - el.offsetTop).toFixed(1)}px`;
  };
  const GROW_FROM = { scale: 0.6, transformOrigin: blockOrigin };
  const [bookL, bookR] = about.querySelectorAll("[data-about-book]");
  // Signature : un trait continu à vitesse de plume régulière, puis le point du « i »
  // (pathLength = 1 : le tiret de longueur 1 glisse de hors-tracé à plein tracé ;
  //  autoRound: false, sinon GSAP arrondit au px entier et le trait apparaît d'un bloc)
  const sigPaths = [...story.querySelectorAll("[data-signature] path")];
  const drawSignature = (duration = 1.2) => {
    const [stroke, dot] = sigPaths;
    const from = { strokeDashoffset: 1.01 };
    const to = { strokeDashoffset: 0, autoRound: false };
    const t = gsap.timeline();
    if (stroke) t.fromTo(stroke, from, { ...to, duration, ease: "power1.inOut" });
    if (dot) t.fromTo(dot, from, { ...to, duration: duration * 0.08, ease: "none" }, "+=0.06");
    return t;
  };
  // Comparatif : les deux titres, puis les lignes par paires (ligne n de « Sans » ↔ ligne n de « Avec »)
  const titles = [...compare.querySelectorAll(".compare__title")];
  const rowsWithout = [...compare.querySelectorAll(".compare__col--without .compare__item")];
  const rowsWith = [...compare.querySelectorAll(".compare__col--with .compare__item")];
  const pairs = Array.from({ length: Math.max(rowsWithout.length, rowsWith.length) },
    (_, i) => [rowsWithout[i], rowsWith[i]].filter(Boolean));
  const rows = pairs.flat();

  const mm = gsap.matchMedia();
  mm.add("(min-width: 992px) and (prefers-reduced-motion: no-preference)", () => {
    about.classList.add("is-pinned");

    // Dimensions de la scène : les livres tiennent dans l'écran sous la navbar
    const measure = () => {
      const nav = navbar.offsetHeight;
      const avail = window.innerHeight - nav;
      const k = Math.min(1, (avail - 48) / 652);
      about.style.setProperty("--nav", `${nav}px`);
      about.style.setProperty("--k", k.toFixed(4));
      about.style.setProperty("--top", `${nav + (avail - 652 * k) / 2}px`);
      about.style.setProperty("--story-s", Math.min(1, (avail - 48) / story.offsetHeight).toFixed(4));
    };
    measure();

    // Histoire : visible uniquement entre les bords intérieurs des livres
    const clipStory = () => {
      const sw = story.offsetWidth;
      const sLeft = story.offsetLeft - sw / 2; // translate -50 %
      const innerL = bookL.offsetLeft + bookL.offsetWidth + gsap.getProperty(bookL, "x");
      const innerR = bookR.offsetLeft + gsap.getProperty(bookR, "x");
      const s = parseFloat(getComputedStyle(about).getPropertyValue("--story-s")) || 1;
      // le clip-path s'applique avant le scale (centré) : conversion écran -> local
      const toLocal = (px) => sw / 2 + (px - (sLeft + sw / 2)) / s;
      const l = Math.max(0, toLocal(innerL));
      const r = Math.max(0, sw - toLocal(innerR));
      story.style.clipPath = `inset(-20px ${r.toFixed(1)}px -20px ${l.toFixed(1)}px)`;
    };

    // Comparatif : coupé aux bords intérieurs des livres, qui l'effacent en passant dessus
    const clipCompare = () => {
      const cw = compare.offsetWidth;
      const innerL = bookL.offsetLeft + bookL.offsetWidth + gsap.getProperty(bookL, "x");
      const innerR = bookR.offsetLeft + gsap.getProperty(bookR, "x");
      const s = gsap.getProperty(compare, "scale") || 1;
      // le clip-path s'applique avant le scale (centré) : conversion écran -> local
      const toLocal = (px) => cw / 2 + (px - compare.offsetLeft - cw / 2) / s;
      const l = Math.max(0, toLocal(innerL));
      const r = Math.max(0, cw - toLocal(innerR));
      compare.style.clipPath = `inset(-100vh ${r.toFixed(1)}px -100vh ${l.toFixed(1)}px)`;
    };
    const clipScene = () => { clipStory(); clipCompare(); };

    // État initial explicite (un .from() décalé ne masque que le premier élément en scrub)
    gsap.set([...titles, ...rows], { autoAlpha: 0, y: 16 });
    gsap.set(rows, { "--draw": 0 }); // filets tracés en b.

    // a. Entrée : les livres montent depuis le bas (avant l'épinglage)
    const enter = gsap.timeline({
      scrollTrigger: { trigger: about, start: "top bottom", end: "top top", scrub: 0.8, invalidateOnRefresh: true },
    })
      .fromTo([bookL, bookR], { y: () => window.innerHeight * 0.9 }, { y: 0, ease: "power3.out", duration: 1, stagger: 0.12 }, 0)
      .to([...titles, ...rows], { autoAlpha: 1, y: 0, ease: "power2.out", duration: 0.35, stagger: 0.025 }, 0.55);

    // b–d. Scène épinglée
    // Les livres se referment sur le milieu entre leurs bords intérieurs (là où est centrée l'histoire)
    const seam = () => (bookL.offsetLeft + bookL.offsetWidth + bookR.offsetLeft) / 2;
    const closedX = {
      L: () => seam() - (bookL.offsetLeft + bookL.offsetWidth),
      R: () => seam() - bookR.offsetLeft,
    };
    gsap.set(story, { autoAlpha: 0 });

    const tl = gsap.timeline({
      defaults: { ease: "power2.inOut" },
      onUpdate: clipScene,
      scrollTrigger: {
        trigger: about,
        start: "top top",
        end: () => `+=${window.innerHeight * 3.8}`,
        pin: stage,
        scrub: 0.8,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onRefresh: () => { measure(); clipScene(); },
      },
    });

    // b. Les filets se tracent ligne après ligne, d'un seul trait de « Sans » à « Avec » :
    //    power1.in puis power1.out sur la même durée → vitesse continue à la jonction des colonnes
    const DRAW = 0.45;
    pairs.forEach((pair, i) => pair.forEach((row, j) => {
      const ease = pair.length < 2 ? "power1.inOut" : j ? "power1.out" : "power1.in";
      tl.fromTo(row, { "--draw": 0 }, { "--draw": 1, duration: DRAW, ease }, i * 0.08 + j * DRAW);
    }));
    // pause de lecture
    tl.to({}, { duration: 0.6 })
      // c. Les livres se referment au centre, le comparatif s'efface sous eux
      .addLabel("close")
      .to(bookL, { x: closedX.L, duration: 1.1 }, "close")
      .to(bookR, { x: closedX.R, duration: 1.1 }, "close")
      .to(compare, { autoAlpha: 0, scale: 0.96, duration: 0.55, ease: "power1.out" }, "close+=0.1")
      .set(story, { autoAlpha: 1 }, "close+=1.1")
      // d. Les livres se rouvrent, l'histoire apparaît par derrière
      .addLabel("open", "close+=1.3")
      .to([bookL, bookR], { x: 0, duration: 1.3, ease: "power3.inOut" }, "open")
      .fromTo(story, { y: 24 }, { y: 0, duration: 1.3, ease: "power3.out" }, "open")
      .fromTo(storyParts, REVEAL_FROM, REVEAL_TO, "open")
      // le bloc grandit au rythme des livres qui s'écartent (même courbe), sinon il aurait
      // presque fini de grandir avant d'être découvert
      .fromTo(storyParts, GROW_FROM, { scale: 1, duration: 1.3, ease: "power3.inOut" }, "open")
      // e. Le texte posé, la signature se trace sous l'histoire
      .add(drawSignature(), "open+=0.9")
      // temps de lecture avant de libérer la scène
      .to({}, { duration: 0.8 });

    clipScene();

    return () => {
      about.classList.remove("is-pinned");
      ["--nav", "--k", "--top", "--story-s"].forEach((p) => about.style.removeProperty(p));
      story.style.clipPath = "";
      compare.style.clipPath = "";
      enter.kill(); tl.kill();
      gsap.set([bookL, bookR, compare, story, ...storyParts, ...titles, ...rows, ...sigPaths], { clearProps: "all" });
    };
  });

  // Petits écrans : le bloc titre + texte passe du flou au net et grandit quand il entre dans l'écran,
  // puis la signature se trace au rythme du défilement
  mm.add("(max-width: 991px) and (prefers-reduced-motion: no-preference)", () => {
    const t = gsap.fromTo(storyParts, { ...REVEAL_FROM, ...GROW_FROM }, {
      ...REVEAL_TO,
      scale: 1,
      duration: 0.9,
      clearProps: "filter,transform",
      scrollTrigger: { trigger: story, start: "top 85%", once: true },
    });
    const sig = sigPaths.length ? drawSignature() : null;
    const sigTrigger = sig && ScrollTrigger.create({
      trigger: sigPaths[0].ownerSVGElement, start: "top 90%", end: "bottom 55%", scrub: 0.8, animation: sig,
    });
    return () => {
      t.scrollTrigger?.kill(); t.kill();
      sigTrigger?.kill(); sig?.kill();
      gsap.set([...storyParts, ...sigPaths], { clearProps: "all" });
    };
  });
}

/* ---------- 9. Apparitions au scroll ----------
   Discrètes et jouées une seule fois : citation de la section 2,
   section 4 (en-tête, cartes, sous-titre, expertises), chiffres clés, CTA, FAQ,
   et lignes du comparatif sur petits écrans (pas de scène épinglée). */
function setupReveals() {
  if (reduceMotion) return;
  const ease = "power3.out";
  const once = (trigger, start = "top 85%") => ({ trigger, start, once: true });
  const fadeUp = { autoAlpha: 0, y: 18, duration: 0.9, ease };

  // Titres : chaque ligne monte derrière un masque (même geste que le h1 du hero)
  const splitLines = (el) => {
    const split = SplitText.create(el, { type: "lines", mask: "lines" });
    gsap.set(split.masks, { paddingBottom: "0.14em", marginBottom: "-0.14em" });
    return split;
  };
  const lineReveal = (el, trigger, start) => {
    if (!el) return;
    const split = splitLines(el);
    gsap.from(split.lines, {
      yPercent: 105, duration: 1.1, ease: "power4.out", stagger: 0.1,
      scrollTrigger: once(trigger || el, start),
      onComplete: () => split.revert(),
    });
  };

  // Section 2 : la citation se pose en fin de transformation des livres
  lineReveal(document.querySelector(".keywords__quote"), keywords, "top 30%");

  // Section 4 : en-tête
  const head = document.querySelector(".domains__head");
  if (head) {
    const title = head.querySelector(".domains__title");
    const split = splitLines(title);
    gsap.timeline({ scrollTrigger: once(head, "top 80%"), onComplete: () => split.revert() })
      .from(head.querySelector(".domains__eyebrow"), fadeUp, 0)
      .from(split.lines, { yPercent: 105, duration: 1.1, ease: "power4.out", stagger: 0.1 }, 0.1)
      .from(head.querySelector(".domains__lead"), fadeUp, 0.35);
  }

  // Cartes : légère montée, l'image se resserre, le contenu apparaît ensuite
  // (pas d'opacité sur la carte : elle sert déjà à l'état replié)
  const cards = [...document.querySelectorAll("[data-domain-card]")];
  if (cards.length) {
    const tl = gsap.timeline({ scrollTrigger: once(cards[0].parentElement, "top 85%") });
    cards.forEach((card, i) => {
      const at = i * 0.12;
      tl.from(card, { y: 40, duration: 1.1, ease }, at)
        .from(card.querySelector(".domain-card__bg"), { scale: 1.12, duration: 1.6, ease: "power2.out" }, at)
        .from(card.querySelectorAll(".domain-card__body > *, .domain-card__btn"), { ...fadeUp, y: 12, stagger: 0.08 }, at + 0.35);
    });
  }

  // Sous-titre des expertises
  lineReveal(document.querySelector(".domains__subtitle"));

  // Expertises : chaque ligne monte quand elle entre dans l'écran, par petits groupes
  // (vraie liste seulement : pas la copie claire du survol, voir « Section 4 — expertises »)
  const expertises = gsap.utils.toArray(".expertises__list > .expertise");
  if (expertises.length) {
    gsap.set(expertises, { autoAlpha: 0, y: 24 });
    gsap.set(expertises.map((li) => li.querySelector(".expertise__art img")), { scale: 1.1 });
    ScrollTrigger.batch(expertises, {
      start: "top 88%",
      once: true,
      onEnter: (batch) => {
        gsap.to(batch, { autoAlpha: 1, y: 0, duration: 0.9, ease, stagger: 0.1 });
        gsap.to(batch.map((li) => li.querySelector(".expertise__art img")), { scale: 1, duration: 1.4, ease: "power2.out", stagger: 0.1 });
      },
    });
  }

  // Section 5 — chiffres clés
  // La citation se pose, puis chaque carte se déplie depuis le bord qui touche la citation
  // (vers l'extérieur de la croix) : frises tracées, filigrane qui monte, chiffre compté.
  // (citation du centre : voir 10.)
  const stats = document.querySelector("[data-stats]");
  if (stats) {
    const OPEN = "inset(0% 0% 0% 0%)";
    const CLIP_FROM = {
      top: "inset(100% 0% 0% 0%)",    // se déplie vers le haut, depuis son bord bas
      left: "inset(0% 0% 0% 100%)",   // vers la gauche, depuis son bord droit
      right: "inset(0% 100% 0% 0%)",  // vers la droite, depuis son bord gauche
      bottom: "inset(0% 0% 100% 0%)", // vers le bas, depuis son bord haut
    };
    const cards = [...stats.querySelectorAll("[data-stat]")];

    gsap.matchMedia().add({ cross: "(min-width: 992px)", stacked: "(max-width: 991px)" }, (ctx) => {
      const { cross } = ctx.conditions;
      const restores = new Set(); // titres encore enveloppés (à remettre si le breakpoint change)

      const cardReveal = (card) => {
        const [bandTop, bandBottom] = card.querySelectorAll(".stat__bands");
        const title = card.querySelector(".stat__title");
        const num = title.querySelector("[data-count]");
        const counter = { v: Number(num.dataset.countFrom || 0) };
        const numWidth = num.getBoundingClientRect().width;

        // Titre : monte derrière un masque. Enveloppe temporaire plutôt que SplitText,
        // qui duplique le <span data-count> imbriqué (le compteur écrirait dans une copie).
        const line = document.createElement("span");
        line.style.display = "block";
        line.append(...title.childNodes);
        title.append(line);
        Object.assign(title.style, { overflow: "clip", paddingBottom: "0.14em", marginBottom: "-0.14em" });
        // Compteur : largeur figée sur la valeur finale → le titre ne bouge pas
        Object.assign(num.style, { display: "inline-block", textAlign: "right", width: `${numWidth}px` });
        num.textContent = counter.v;

        const restore = () => {
          if (!line.isConnected) return;
          num.textContent = num.dataset.count;
          num.removeAttribute("style");
          title.append(...line.childNodes);
          line.remove();
          title.removeAttribute("style");
          restores.delete(restore);
        };
        restores.add(restore);

        // En croix : depuis la citation ; empilées : rideau du haut vers le bas
        const from = cross ? CLIP_FROM[card.dataset.stat] : CLIP_FROM.bottom;
        // Fin : clip-path retiré (sinon liseré d'anticrénelage entre cartes voisines)
        const done = () => { gsap.set([card, bandTop, bandBottom], { clearProps: "clipPath" }); restore(); };
        return gsap.timeline({ paused: true, onComplete: done })
          .fromTo(card, { clipPath: from }, { clipPath: OPEN, duration: 1.1, ease: "power3.inOut" }, 0)
          .fromTo(bandTop, { clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: OPEN, duration: 1.3, ease: "power2.inOut" }, 0.35)
          .fromTo(bandBottom, { clipPath: "inset(0% 0% 0% 100%)" }, { clipPath: OPEN, duration: 1.3, ease: "power2.inOut" }, 0.35)
          .from(card.querySelector(".stat__watermark"), { autoAlpha: 0, yPercent: 16, duration: 1.6, ease }, 0.45)
          .from(line, { yPercent: 105, duration: 1.1, ease: "power4.out" }, 0.55)
          .to(counter, {
            v: Number(num.dataset.count),
            duration: 1.4,
            ease: "power2.out",
            onUpdate: () => (num.textContent = Math.round(counter.v)),
          }, 0.55)
          .from(card.querySelector(".stat__text"), { ...fadeUp, y: 12 }, 0.8);
      };
      const reveals = new Map(cards.map((card) => [card, cardReveal(card)]));

      // En croix, les cartes de la rangée centrale attendent que la citation monte
      // pinnedContainer : sur petits écrans, les cartes du bas n'entrent qu'après l'épinglage (voir 10.)
      ScrollTrigger.batch(cards, {
        start: "top 85%",
        once: true,
        pinnedContainer: stats,
        onEnter: (batch) => batch.forEach((card, i) => {
          const wait = cross && /left|right/.test(card.dataset.stat) ? 0.3 : 0;
          gsap.delayedCall(wait + i * 0.12, () => reveals.get(card).play());
        }),
      });

      return () => restores.forEach((restore) => restore());
    });
  }

  // Petits écrans : titres et lignes du comparatif (sur desktop, gérés par la scène épinglée)
  gsap.matchMedia().add("(max-width: 991px)", () => {
    const rows = gsap.utils.toArray(".compare__title, .compare__item");
    gsap.set(rows, { autoAlpha: 0, y: 16 });
    ScrollTrigger.batch(rows, {
      start: "top 90%",
      once: true,
      onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, duration: 0.7, ease, stagger: 0.06 }),
    });
  });

  // Section 7 — CTA : le fond se resserre, le titre monte, puis le texte et le bouton apparaissent
  const cta = document.querySelector("[data-cta]");
  if (cta) {
    const split = splitLines(cta.querySelector(".cta__title"));
    gsap.timeline({ scrollTrigger: once(cta, "top 75%"), onComplete: () => split.revert() })
      .from(cta.querySelector(".cta__bg"), { scale: 1.08, duration: 1.6, ease: "power2.out" }, 0)
      .from(split.lines, { yPercent: 105, duration: 1.1, ease: "power4.out", stagger: 0.1 }, 0.1)
      .from(cta.querySelectorAll(".cta__text, .cta__button"), { ...fadeUp, y: 12, stagger: 0.08 }, 0.35);
  }

  // Section 8 — FAQ : le titre monte, puis les questions apparaissent par petits groupes
  const faq = document.querySelector("[data-faq]");
  if (faq) {
    lineReveal(faq.querySelector(".faq__title"));
    const items = gsap.utils.toArray(".faq__item", faq);
    gsap.set(items, { autoAlpha: 0, y: 18 });
    ScrollTrigger.batch(items, {
      start: "top 90%",
      once: true,
      onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, duration: 0.9, ease, stagger: 0.08 }),
    });
  }
}

/* ---------- 10. Chiffres clés : la section s'épingle, la citation du centre est remplacée ----------
   a. Entrée : les lignes de la première citation montent derrière un masque
   b. La section reste figée le temps de STATS_PIN hauteurs d'écran : les lignes sortent
      par le haut, puis celles de la seconde citation montent ; la page reprend ensuite
      son défilement. Lié au scroll : en remontant, l'échange se rejoue à l'envers.
   La section est centrée dans l'écran sous la navbar (en croix, la citation au centre) ;
   empilée et plus haute que l'écran (mobile), elle se cale sous la navbar.
   SplitText autoSplit : lignes redécoupées si la largeur change, état conservé. */
const STATS_PIN = 0.8; // durée de l'épinglage, en hauteurs d'écran

function setupStatsQuotes() {
  const section = document.querySelector("[data-stats]");
  const box = section?.querySelector("[data-stats-quotes]");
  if (!box) return;
  const [first, alt] = box.querySelectorAll(".stats__quote");

  // Sans animation : pas d'épinglage, la seconde citation remplace la première
  // dès que le centre de la case passe le milieu de l'écran.
  // (onUpdate plutôt qu'onToggle : tout en bas de page on est pile sur `end`)
  if (reduceMotion) {
    const sync = (self) => {
      const on = self.progress > 0;
      gsap.set(first, { autoAlpha: on ? 0 : 1 });
      gsap.set(alt, { autoAlpha: on ? 1 : 0 });
    };
    ScrollTrigger.create({ trigger: box, start: "center center", end: "max", onUpdate: sync, onRefresh: sync });
    return;
  }

  let intro, swap, pin;
  let linesA = [], linesB = [];
  let introDone = false;
  const finishIntro = () => { introDone = true; intro.progress(1); };

  // Échange, en fraction de l'épinglage : temps d'arrêt, sortie de la première citation,
  // entrée de la seconde une fois la première sortie (elles se superposent), temps de lecture.
  // Sortie en y (px), entrée en yPercent : les deux animations des mêmes lignes ne s'écrasent pas.
  // Reconstruit au redécoupage des lignes, dans l'état courant.
  const fillSwap = () => {
    if (!swap) return;
    const p = swap.duration() ? swap.progress() : 0;
    swap.clear()
      .fromTo(linesA, { y: 0 }, {
        y: (i, line) => -1.05 * line.offsetHeight, duration: 0.3, ease: "power2.in", stagger: 0.06, immediateRender: false,
      }, 0.1)
      .fromTo(linesB, { yPercent: 105 }, {
        yPercent: 0, duration: 0.32, ease: "power3.out", stagger: 0.06,
      }, 0.5)
      .set({}, {}, 1)
      .progress(p);
  };

  SplitText.create([first, alt], {
    type: "lines",
    mask: "lines",
    autoSplit: true,
    onSplit(self) {
      intro?.kill();
      gsap.set(self.masks, { paddingBottom: "0.14em", marginBottom: "-0.14em" }); // jambages (ç, q, p)
      linesA = self.lines.filter((l) => first.contains(l));
      linesB = self.lines.filter((l) => alt.contains(l));
      gsap.set(alt, { visibility: "visible" }); // ses lignes restent cachées sous leur masque

      intro = gsap.fromTo(linesA, { yPercent: 105 }, {
        yPercent: 0, duration: 1.1, ease: "power4.out", stagger: 0.1, paused: true,
      });
      if (introDone) intro.progress(1);
      fillSwap();
    },
  });

  // Épinglage recréé au changement de breakpoint, comme les scènes des sections 3 et 6 :
  // ScrollTrigger calcule les positions dans l'ordre de création des déclencheurs.
  gsap.matchMedia().add({ cross: "(min-width: 992px)", stacked: "(max-width: 991px)" }, (ctx) => {
    const { cross } = ctx.conditions;
    swap = gsap.timeline({ paused: true });
    fillSwap();
    pin = ScrollTrigger.create({
      animation: swap,
      trigger: section,
      start: () => {
        const nav = navbar.offsetHeight;
        const room = window.innerHeight - nav;
        // centrée sous la navbar si elle tient dans l'écran (en croix : toujours, la citation au centre),
        // sinon calée sous la navbar
        return cross || section.offsetHeight <= room ? `center ${nav + room / 2}px` : `top ${nav}px`;
      },
      end: () => `+=${window.innerHeight * STATS_PIN}`,
      pin: true,
      scrub: 0.8,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      // défilement rapide : l'entrée de la première citation se termine d'abord
      onUpdate: (self) => self.progress > 0 && intro.progress() < 1 && finishIntro(),
    });
  });

  ScrollTrigger.create({
    trigger: box,
    start: "top 85%",
    once: true,
    onEnter: () => {
      if (introDone) return;
      // rechargement en milieu d'épinglage : pas d'entrée, la citation est déjà sortie
      if (pin.progress > 0) finishIntro();
      else { introDone = true; intro.play(); }
    },
  });
}

/* ---------- 11. Témoignages : la grille se disperse à l'arrivée ----------
   Desktop : la section s'épingle quand son titre arrive sous la navbar.
   Les cartes partent de la grille Figma 3 × 3 (réduite si elle ne tient pas dans l'écran)
   et se dispersent sur toute la largeur, jusqu'à leur place --sx / --sy (HTML) :
   le centre part d'abord, puis les bords, puis les coins, avec une légère inclinaison en vol.
   Petits écrans : grille, les cartes montent en entrant dans l'écran. */
const STORIES_TOP = 32;    // écart navbar / titre pendant l'épinglage (px)
const STORIES_BOTTOM = 32; // marge sous la grille de départ (px)
const STORIES_PIN = 1.1;   // durée de l'épinglage, en hauteurs d'écran

function setupStories() {
  const section = document.querySelector("[data-stories]");
  if (!section) return;
  const title = section.querySelector(".stories__title");
  const list = section.querySelector("[data-stories-list]");
  const cards = [...list.children];
  const COLS = 3, GAP_X = 12, GAP_Y = 10; // grille Figma
  const ROWS = Math.ceil(cards.length / COLS);
  if (reduceMotion) return;

  // Titre : chaque ligne monte derrière un masque (même geste que les autres titres)
  const split = SplitText.create(title, { type: "lines", mask: "lines" });
  gsap.set(split.masks, { paddingBottom: "0.14em", marginBottom: "-0.14em" });
  gsap.from(split.lines, {
    yPercent: 105, duration: 1.1, ease: "power4.out", stagger: 0.1,
    scrollTrigger: { trigger: title, start: "top 85%", once: true },
    onComplete: () => split.revert(),
  });

  const mm = gsap.matchMedia();
  mm.add("(min-width: 992px)", () => {
    section.classList.add("is-scatter");

    // Cartes en absolu : la liste prend la hauteur de la plus basse
    const fitList = () => {
      list.style.height = `${Math.max(...cards.map((c) => c.offsetTop + c.offsetHeight))}px`;
    };
    fitList();
    ScrollTrigger.addEventListener("refreshInit", fitList);

    // Case de la carte dans la grille de départ, exprimée depuis sa place dispersée :
    // décalage (x, y) et échelle s (grille réduite pour tenir entière sous le titre épinglé)
    const gridState = (card) => {
      const i = cards.indexOf(card);
      const cw = Math.max(...cards.map((c) => c.offsetWidth));
      const ch = Math.max(...cards.map((c) => c.offsetHeight));
      const gridW = COLS * cw + (COLS - 1) * GAP_X;
      const gridH = ROWS * ch + (ROWS - 1) * GAP_Y;
      const above = navbar.offsetHeight + STORIES_TOP + (list.offsetTop - title.offsetTop);
      const s = gsap.utils.clamp(0.4, 1, (window.innerHeight - above - STORIES_BOTTOM) / gridH);
      const col = i % COLS, row = Math.floor(i / COLS);
      const left = list.clientWidth / 2 + (col * (cw + GAP_X) - gridW / 2) * s;
      const top = row * (ch + GAP_Y) * s;
      // échelle depuis le centre : le coin haut-gauche se décale de (1 - s) / 2 de la carte
      return {
        x: left - card.offsetLeft - (card.offsetWidth * (1 - s)) / 2,
        y: top - card.offsetTop - (card.offsetHeight * (1 - s)) / 2,
        s,
      };
    };

    const tl = gsap.timeline({
      defaults: { ease: "power3.inOut" },
      scrollTrigger: {
        trigger: title,
        start: () => `top ${navbar.offsetHeight + STORIES_TOP}px`,
        end: () => `+=${window.innerHeight * STORIES_PIN}`,
        pin: section,
        scrub: 0.8,
        anticipatePin: 1,
        invalidateOnRefresh: true,
      },
    });
    cards.forEach((card, i) => {
      // centre de la grille (0), bords (1), coins (2)
      const at = (Math.abs((i % COLS) - 1) + Math.abs(Math.floor(i / COLS) - 1)) * 0.08;
      // inclinaison dans le sens du déplacement horizontal
      const tilt = () => (gridState(card).x > 0 ? -2.5 : 2.5);
      tl.fromTo(card,
        { x: () => gridState(card).x, y: () => gridState(card).y, scale: () => gridState(card).s },
        { x: 0, y: 0, scale: 1, duration: 1 }, at)
        .to(card, { rotation: tilt, duration: 0.5, ease: "sine.out" }, at)
        .to(card, { rotation: 0, duration: 0.5, ease: "sine.inOut" }, at + 0.5);
    });
    tl.to({}, { duration: 0.3 }); // temps de lecture avant de libérer la section

    // Apparition de la grille, depuis son centre, quand elle entre dans l'écran
    gsap.set(cards, { autoAlpha: 0 });
    gsap.to(cards, {
      autoAlpha: 1, duration: 0.8, ease: "power2.out",
      stagger: { each: 0.06, grid: [ROWS, COLS], from: "center" },
      scrollTrigger: { trigger: list, start: "top 90%", once: true },
    });

    return () => {
      ScrollTrigger.removeEventListener("refreshInit", fitList);
      section.classList.remove("is-scatter");
      list.style.height = "";
    };
  });

  mm.add("(max-width: 991px)", () => {
    gsap.set(cards, { autoAlpha: 0, y: 24 });
    ScrollTrigger.batch(cards, {
      start: "top 90%",
      once: true,
      onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, duration: 0.8, ease: "power3.out", stagger: 0.08 }),
    });
  });
}

/* ---------- Lancement ---------- */
const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
fontsReady.then(() => {
  heroIntro();
  setupMorph();
  setupRecede();
  setupAbout();
  // Épinglages avant les apparitions : un ScrollTrigger ne tient compte que des épinglages
  // créés avant lui (cartes des chiffres clés, CTA et FAQ sous les sections épinglées)
  setupStatsQuotes();
  setupStories();
  setupReveals();
  // Les livres arrivent une fois le message principal posé
  gsap.delayedCall(reduceMotion ? 0 : 0.9, () => bookEntrance().then(() => ScrollTrigger.refresh()));
});

/* =========================================================
   Section 4 — cartes domaines : la carte survolée / focalisée s'élargit
   ========================================================= */
(function setupDomains() {
  const cards = [...document.querySelectorAll("[data-domain-card]")];
  const activate = (card) => cards.forEach((c) => c.classList.toggle("is-active", c === card));
  cards.forEach((card) => {
    card.addEventListener("mouseenter", () => activate(card));
    card.addEventListener("focusin", () => activate(card));
  });
})();

/* =========================================================
   Section 4 — expertises : carte sombre au survol
   Une seule carte glisse de la ligne quittée à la ligne survolée (pas de coupure
   entre deux lignes). Au-dessus, une copie claire de la liste (« lentille ») est
   découpée à la forme de la carte : textes clairs et illustrations blanches
   n'apparaissent qu'à travers elle, exactement à son bord, même en plein glissement.
   La carte déborde de la ligne (marge négative en CSS) : les contenus ne bougent pas.
   La ligne active (et sa copie) prend la classe .is-active : lien et filets en CSS.
   ========================================================= */
(function setupExpertises() {
  const root = document.querySelector("[data-expertises]");
  if (!root) return;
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
    const name = li.querySelector("h4"); // pas de titres en double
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

/* =========================================================
   12. FAQ — accordéon : ouverture / fermeture animées
   Les questions sont des <details> natifs, repliés par défaut : sans JS ou avec
   mouvement réduit, le navigateur les ouvre / ferme seul (sans animation).
   Sinon, la hauteur de la réponse est animée ; .is-closing remet l'icône sur « + »
   dès le clic, l'attribut open n'étant retiré qu'en fin d'animation.
   ========================================================= */
(function setupFaq() {
  if (reduceMotion) return;
  document.querySelectorAll("[data-faq] .faq__item").forEach((item) => {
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
      item.classList.add("is-closing");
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
})();
