"use strict";

const $ = selector => document.querySelector(selector);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Mobilmenu
const header = $("header");
const menuButton = $("#hamburger");
function menu(open) {
  header.classList.toggle("open", open);
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "Luk menu" : "Åbn menu");
}
menuButton.addEventListener("click", event => {
  const opening = !header.classList.contains("open");
  menu(opening);
  if (opening && event.detail === 0) $("#menu a").focus({preventScroll:true});
});
document.addEventListener("click", e => {
  if (e.target.closest("a") || !header.contains(e.target)) menu(false);
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && header.classList.contains("open")) {
    menu(false);
    menuButton.focus();
  }
});
header.addEventListener("focusout", e => {
  if (e.relatedTarget && !header.contains(e.relatedTarget)) menu(false);
});
window.matchMedia("(max-width: 910px)").addEventListener("change", () => menu(false));

// Afspil kun det lydløse klip, mens det er synligt.
const clip = $("#glimt");
const clipButton = $("#toggle-clip");
let visible = false;
let allowLoop = !reducedMotion.matches && !navigator.connection?.saveData;
clip.muted = true;
function clipState() {
  const playing = !clip.paused;
  clipButton.querySelector("use").setAttribute("href", playing ? "#pause" : "#play");
  clipButton.setAttribute("aria-label", playing ? "Sæt træningsklip på pause" : "Afspil træningsklip");
}
function syncClip() {
  if (visible && allowLoop && !document.hidden && !$("dialog[open]")) {
    clip.play().catch(clipState);
  } else {
    clip.pause();
  }
}
clip.addEventListener("play", clipState);
clip.addEventListener("pause", clipState);
clipButton.addEventListener("click", () => {
  allowLoop = clip.paused;
  if (allowLoop) visible = true;
  syncClip();
});
const watcher = new IntersectionObserver(([entry]) => {
  visible = entry.intersectionRatio >= 0.18;
  syncClip();
}, {threshold:[0,0.18]});
watcher.observe(clip);
reducedMotion.addEventListener("change", () => {
  allowLoop = !reducedMotion.matches && !navigator.connection?.saveData;
  syncClip();
});
document.addEventListener("visibilitychange", syncClip);

// Filmen starter altid efter et aktivt valg og stopper, når dialogen lukkes.
const film = $("#film");
const player = $("#player");
document.querySelectorAll("[data-film]").forEach(button => {
  button.addEventListener("click", () => {
    film.showModal();
    syncClip();
    player.play().catch(() => { player.controls = true; });
  });
});
film.addEventListener("close", () => {
  player.pause();
  player.currentTime = 0;
  syncClip();
});
document.querySelectorAll("dialog").forEach(modal => {
  modal.querySelector(".close").addEventListener("click", () => modal.close());
  modal.addEventListener("click", event => {
    if (event.target === modal) modal.close();
  });
});

// Billedrækken kan rulles med fingeren, pegefeltet eller de to knapper.
const rail = $(".rail");
const cards = [...rail.querySelectorAll("button")];
const prev = $("#rail-prev");
const next = $("#rail-next");
const progress = $(".progress>div");
function railState() {
  const max = rail.scrollWidth - rail.clientWidth;
  const x = Math.max(0, Math.min(rail.scrollLeft, max));
  prev.disabled = x < 2;
  next.disabled = x >= max - 2;
  progress.style.width = (rail.clientWidth / rail.scrollWidth * 100) + "%";
  progress.style.transform = "translateX(" + (100 * x / rail.clientWidth) + "%)";
}
function scrollRail(direction) {
  const step = cards[1].offsetLeft - cards[0].offsetLeft;
  rail.scrollBy({left:step * direction, behavior:reducedMotion.matches ? "instant" : "smooth"});
}
rail.addEventListener("scroll", railState, {passive:true});
new ResizeObserver(railState).observe(rail);
prev.addEventListener("click", () => scrollRail(-1));
next.addEventListener("click", () => scrollRail(1));
railState();

// Vis de enkelte billeder i deres originale format.
const lightbox = $("#lightbox");
const full = $("#full");
let photoIndex = 0;
function selectPhoto(index) {
  photoIndex = (index + cards.length) % cards.length;
  const src = cards[photoIndex].querySelector("img");
  full.src = src.src;
  full.alt = src.alt;
  lightbox.querySelector("figcaption").textContent = (photoIndex + 1) + " / " + cards.length + "  ·  " + src.alt;
}
cards.forEach((card, i) => {
  card.insertAdjacentHTML("beforeend", '<svg aria-hidden="true" class="icon"><use href="#expand"/></svg>');
  card.setAttribute("aria-label", "Åbn billede. " + card.querySelector("img").alt);
  card.addEventListener("click", () => {
    selectPhoto(i);
    lightbox.showModal();
    syncClip();
  });
});
lightbox.addEventListener("close", syncClip);
lightbox.querySelector(".back").addEventListener("click", () => selectPhoto(photoIndex - 1));
lightbox.querySelector(".forward").addEventListener("click", () => selectPhoto(photoIndex + 1));
lightbox.addEventListener("keydown", e => {
  if (e.key === "ArrowLeft") selectPhoto(photoIndex - 1);
  if (e.key === "ArrowRight") selectPhoto(photoIndex + 1);
});
let touch = null;
full.addEventListener("touchstart", e => {
  touch = e.touches.length === 1 ? e.touches[0] : null;
}, {passive:true});
full.addEventListener("touchend", e => {
  if (!touch) return;
  const dx = e.changedTouches[0].clientX - touch.clientX;
  const dy = e.changedTouches[0].clientY - touch.clientY;
  if (Math.abs(dx) > Math.max(48, Math.abs(dy) * 1.5)) selectPhoto(photoIndex + (dx > 0 ? -1 : 1));
  touch = null;
}, {passive:true});

// Forsidebillederne skifter kun, når den besøgende vælger det.
const slides = [...document.querySelectorAll(".slides img")];
const dots = [...document.querySelectorAll(".dots i")];
let selected = 0;
function moveSlide(step) {
  selected = (selected + step + slides.length) % slides.length;
  slides.forEach((image, i) => {
    image.classList.toggle("active", i === selected);
    image.setAttribute("aria-hidden", String(i !== selected));
    dots[i].classList.toggle("active", i === selected);
  });
  $("#current-slide").textContent = slides[selected].alt;
}
$("#hero-next").addEventListener("click", () => moveSlide(1));
$("#hero-prev").addEventListener("click", () => moveSlide(-1));
const slidesBox = $(".hero-view");
slidesBox.addEventListener("keydown", e => {
  if (e.key === "ArrowRight") moveSlide(1);
  if (e.key === "ArrowLeft") moveSlide(-1);
});
let start = null;
slidesBox.addEventListener("touchstart", e => {
  start = e.touches.length === 1 ? e.touches[0] : null;
}, {passive:true});
slidesBox.addEventListener("touchend", e => {
  if (!start) return;
  const dx = e.changedTouches[0].clientX - start.clientX;
  const dy = e.changedTouches[0].clientY - start.clientY;
  if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 1.5)) moveSlide(dx > 0 ? -1 : 1);
  start = null;
}, {passive:true});
