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
  let seen = false;
  try { seen = sessionStorage.getItem("dpi-intro") === "1"; } catch { /* storage blocked */ }

  const finish = () => {
    if (op.classList.contains("titled")) return;
    op.classList.add("titled");
    document.body.classList.add("titled");
    document.body.classList.remove("intro");
    try { sessionStorage.setItem("dpi-intro", "1"); } catch { /* storage blocked */ }
    video?.pause();
    whenDots(() => dots().scan());
  };

  if (still || seen || !video) {
    finish();
  } else {
    document.body.classList.add("intro");
    const tick = () => {
      const len = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : FALLBACK;
      if (ring) whenDots(() => dots().set(ring, { value: Math.min(1, video.currentTime / len) }));
    };
    video.addEventListener("timeupdate", tick);
    video.addEventListener("ended", finish);
    video.play().catch(finish);
    setTimeout(finish, (FALLBACK + 4) * 1000); // never trap anyone behind a stalled video
    op.querySelector(".skip-intro")?.addEventListener("click", finish);
    addEventListener("keydown", (e) => { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") finish(); }, { once: true });
    addEventListener("wheel", finish, { once: true, passive: true });
    addEventListener("touchmove", finish, { once: true, passive: true });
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
