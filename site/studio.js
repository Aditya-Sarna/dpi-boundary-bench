// Page motion for the DPI Boundary Bench site: the full opening film, then the title, plus scroll reveals.
const FALLBACK = 10; // seconds, until the video reports its own length
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const dots = () => window.dots;
const whenDots = (fn) => (window.dots ? fn() : document.addEventListener("dots:ready", fn, { once: true }));

// ------------------------------------------------------------------ Opening
const op = document.getElementById("opening");
if (op) {
  op.classList.add("js");
  const video = op.querySelector("video");
  const ring = op.querySelector(".skip-intro [data-dots]");

  const finish = () => {
    if (op.classList.contains("titled")) return;
    op.classList.add("titled");
    document.body.classList.add("titled");
    document.body.classList.remove("intro");
    video?.pause();
    whenDots(() => dots().scan());
  };

  if (!video) {
    finish();
  } else {
    document.body.classList.add("intro");
    const tick = () => {
      const len = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : FALLBACK;
      if (ring) whenDots(() => dots().set(ring, { value: Math.min(1, video.currentTime / len) }));
    };
    video.addEventListener("timeupdate", tick);
    video.addEventListener("ended", finish);
    // Sound: play with it if the browser allows. Most browsers only allow sound after a click or key press, so
    // otherwise the film starts silent and the first click, tap or key (or the button) turns the sound on.
    const sound = op.querySelector(".sound");
    let chosen = false; // the visitor has used the button, so nothing else changes the sound
    const paint = () => {
      sound.hidden = false;
      sound.setAttribute("aria-pressed", String(!video.muted));
      sound.querySelector(".t").textContent = video.muted ? "Sound on" : "Mute";
    };
    // HD for everyone, unless the browser says the connection is slow or data saver is on.
    const net = navigator.connection;
    if (video.dataset.lite && net && (net.saveData || /(^|-)2g|3g/.test(net.effectiveType || ""))) video.src = video.dataset.lite;
    const tryPlay = async () => {
      try {
        video.muted = false;
        await video.play();
      } catch {
        video.muted = true;
        try { await video.play(); } catch { op.classList.add("blocked"); return; }
      }
      op.classList.remove("blocked");
      paint();
    };
    sound.addEventListener("click", () => { chosen = true; video.muted = !video.muted; paint(); });
    const unmute = (e) => {
      if (chosen || op.classList.contains("titled") || e.target?.closest?.(".sound,.skip-intro,.play-intro") || e.key === "Escape") return;
      tryPlay(); // falls back to silent if the browser still says no
    };
    addEventListener("click", unmute);
    addEventListener("keydown", unmute);
    tryPlay();
    op.querySelector(".play-intro")?.addEventListener("click", tryPlay);
    // A stalled download never traps anyone: if nothing has played after 12s, show the title.
    setTimeout(() => { if (video.currentTime === 0) finish(); }, 12000);
    op.querySelector(".skip-intro")?.addEventListener("click", finish);
    addEventListener("keydown", (e) => { if (e.key === "Escape") finish(); });
  }
}

// ------------------------------------------------------------------ Scroll reveals
const items = document.querySelectorAll("[data-reveal]");
if (items.length && !still && "IntersectionObserver" in window) {
  document.documentElement.classList.add("reveal-on");
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
  }, { rootMargin: "0px 0px -8% 0px" });
  items.forEach((el, i) => { el.style.transitionDelay = `${(Number(el.dataset.reveal) || 0) * 90}ms`; io.observe(el); void i; });
}

// ------------------------------------------------------------------ Header: the app name drops into place
// Letters fall in one by one with a bounce, then scramble through pixel glyphs on hover. On the home page the giant
// title flies up and fades as you scroll.
const bar = document.querySelector(".top");
const brandT = document.querySelector(".brand-t");
if (bar && brandT) {
  const name = brandT.textContent;
  brandT.setAttribute("aria-hidden", "true");
  brandT.textContent = "";
  const letters = [...name].map((ch, i) => {
    const s = document.createElement("span");
    s.className = "bl";
    s.textContent = ch === " " ? " " : ch;
    s.style.animationDelay = `${i * 45}ms`;
    brandT.append(s);
    return s;
  });
  const drop = () => {
    bar.classList.remove("named");
    void brandT.offsetWidth; // restart the keyframes
    bar.classList.add("named");
  };
  const GLYPHS = "#%&@$*+=?/<>[]{}01";
  let busy = false;
  const scramble = () => {
    if (busy || still) return;
    busy = true;
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / 650);
      letters.forEach((s, i) => {
        if (name[i] === " ") return;
        s.textContent = p > (i / letters.length) * 0.85 + 0.15 ? name[i] : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      });
      if (p < 1) requestAnimationFrame(tick); else busy = false;
    };
    requestAnimationFrame(tick);
  };
  const link = brandT.closest("a");
  link?.addEventListener("mouseenter", scramble);
  link?.addEventListener("focus", scramble);

  const opening = document.getElementById("opening");
  const titleEl = opening?.querySelector(".title");
  // The header stays at the top of the page. The name drops in on load, or once the opening hands over to the title.
  if (!opening || opening.classList.contains("titled")) drop();
  else new MutationObserver((_, mo) => { if (opening.classList.contains("titled")) { mo.disconnect(); drop(); } }).observe(opening, { attributes: true, attributeFilter: ["class"] });
  let queued = false;
  const onScroll = () => {
    queued = false;
    const y = scrollY;
    if (opening) {
      const p = Math.min(1, Math.max(0, y / (innerHeight * 0.7)));
      if (titleEl && opening.classList.contains("titled") && !still) {
        titleEl.style.transform = p ? `translateY(${-p * 24}vh) scale(${1 - p * 0.45})` : "";
        titleEl.style.opacity = p ? String(Math.max(0, 1 - p * 1.15)) : "";
      }
    }
  };
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();
}

// ------------------------------------------------------------------ Story sections
// A short narrative told as a centred timeline: each step becomes a card with its own small Dots picture and a tag,
// the same on every screen. Cards rise in as they reach the screen.
for (const story of document.querySelectorAll(".story")) {
  const steps = [...story.querySelectorAll("[data-step]")];
  for (const li of steps) {
    const d = li.dataset;
    const card = document.createElement("div");
    card.className = "card";
    card.append(...li.childNodes);
    if (d.cap) {
      const tag = document.createElement("p");
      tag.className = "tag";
      tag.textContent = d.cap;
      card.append(tag);
    }
    const ic = document.createElement("span");
    ic.className = "ic";
    ic.setAttribute("aria-hidden", "true");
    const dot = document.createElement("span");
    dot.dataset.dots = "";
    dot.dataset.pattern = d.pattern || "pulse";
    dot.dataset.lattice = "circle";
    dot.dataset.size = "52";
    if (d.color) dot.dataset.color = d.color;
    if (d.value !== undefined) dot.dataset.value = d.value;
    ic.append(dot);
    li.replaceChildren(ic, card);
  }
  whenDots(() => window.dots.scan(story));
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("on"); io.unobserve(e.target); }
  }, { rootMargin: "0px 0px -12% 0px" });
  steps.forEach((s) => io.observe(s));
}
