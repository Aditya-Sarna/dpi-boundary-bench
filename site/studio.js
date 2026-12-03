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
    video.addEventListener("playing", () => op.classList.add("rolling"), { once: true });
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
// A short narrative told in steps. The Dots picture beside it stays put while you scroll, and morphs to match
// whichever step is in the middle of the screen: its pattern, colours and (for progress) how full it is.
for (const story of document.querySelectorAll(".story")) {
  const vis = story.querySelector(".story-vis [data-dots]");
  const cap = story.querySelector(".story-cap");
  const count = story.querySelector(".story-count");
  const steps = [...story.querySelectorAll("[data-step]")];
  if (!vis || !steps.length) continue;
  let current = null;
  const show = (li) => {
    if (li === current) return;
    current = li;
    steps.forEach((s) => s.classList.toggle("on", s === li));
    const d = li.dataset;
    const next = { pattern: d.pattern, color: d.color, value: d.value === undefined ? undefined : Number(d.value) };
    if (d.colors) next.look = { colors: d.colors.split(",") };
    whenDots(() => window.dots.set(vis, next));
    if (cap) cap.textContent = d.cap || "";
    if (count) count.textContent = `${String(steps.indexOf(li) + 1).padStart(2, "0")} / ${String(steps.length).padStart(2, "0")}`;
  };
  const io = new IntersectionObserver((entries) => { for (const e of entries) if (e.isIntersecting) show(e.target); },
    { rootMargin: "-45% 0px -45% 0px" });
  steps.forEach((s) => io.observe(s));
  show(steps[0]);
}
