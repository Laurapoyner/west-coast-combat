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

// Afspil kun videoer, der er synlige. Husk, hvis gæsten selv har sat en film på pause.
const player = $("#player");
const cinema = $("#cinema");
const footage = $(".footage");
const soundButton = $("#toggle-sound");
const fullButton = $("#fullscreen");
const canAutoplay = () => !reducedMotion.matches && !navigator.connection?.saveData;
const expanded = () => cinema.open || document.fullscreenElement === player || player.webkitDisplayingFullscreen;
const videos = [
  {node:player, button:$("#toggle-film"), label:"klubfilm"},
  {node:$("#glimt"), button:$("#toggle-clip"), label:"træningsklip"}
];
function iconButton(button, icon, label) {
  button.querySelector("use").setAttribute("href", "#" + icon);
  button.setAttribute("aria-label", label);
  button.title = label;
}
function syncClip() {
  for (const {node, visible, enabled, update} of videos) {
    if (node === player && expanded()) continue;
    const active = enabled && visible && !document.hidden && !$("dialog[open]");
    if (node === player) node.autoplay = Boolean(active);
    if (active) {
      if (node.paused) node.play().catch(update);
    } else {
      node.pause();
    }
  }
}
for (const item of videos) {
  const {node, button, label} = item;
  node.muted = true;
  item.enabled = canAutoplay();
  if (!item.enabled) node.autoplay = false;
  item.update = () => iconButton(button, node.paused ? "play" : "pause",
    node.paused ? "Afspil " + label : "Sæt " + label + " på pause");
  item.update();
  node.addEventListener("play", item.update);
  node.addEventListener("pause", item.update);
  button.addEventListener("click", () => {
    item.enabled = node.paused;
    item.visible = true;
    syncClip();
  });
  const watcher = new IntersectionObserver(([entry]) => {
    item.visible = entry.isIntersecting && entry.intersectionRatio >= .12;
    syncClip();
  }, {threshold:[0,.12]});
  watcher.observe(node);
}
reducedMotion.addEventListener("change", () => {
  for (const item of videos) item.enabled = canAutoplay();
  syncClip();
});
document.addEventListener("visibilitychange", syncClip);

function updateSound() {
  iconButton(soundButton, player.muted ? "silent" : "sound", player.muted ? "Slå lyd til" : "Slå lyd fra");
}
player.addEventListener("volumechange", updateSound);
soundButton.addEventListener("click", () => { player.muted = !player.muted; });
updateSound();
player.addEventListener("loadeddata", () => player.classList.add("loaded"));
if (player.readyState >= 2) player.classList.add("loaded");

// Den lydløse forside går direkte tilbage til træningen inden slutskiltet.
// Med lyd eller i fuld skærm vises hele den oprindelige film.
const endCard = 21.6;
function updateFrame() {
  const skipCard = player.muted && !expanded();
  if (skipCard && player.currentTime >= endCard - .10 && !player.seeking) player.currentTime = 0;
  player.classList.toggle("credits", !skipCard && player.currentTime >= endCard - .02);
}
if ("requestVideoFrameCallback" in player) {
  function nextFrame() {
    updateFrame();
    player.requestVideoFrameCallback(nextFrame);
  }
  player.requestVideoFrameCallback(nextFrame);
} else {
  player.addEventListener("timeupdate", updateFrame);
}
function exitFilm() {
  if (expanded()) return;
  player.controls = false;
  videos[0].enabled = !player.paused;
  updateFrame();
  syncClip();
}
// Indlejrede browsere kan afvise fuldskærm. Behold samme afspiller og position.
function showCinema() {
  const resume = !player.paused;
  cinema.showModal();
  cinema.append(player);
  if (resume) player.play().catch(videos[0].update);
}
cinema.addEventListener("close", () => {
  const resume = !player.paused;
  footage.append(player);
  player.controls = false;
  videos[0].enabled = resume;
  updateFrame();
  syncClip();
});
fullButton.addEventListener("click", async () => {
  player.controls = true;
  try {
    if (document.fullscreenEnabled && player.requestFullscreen) await player.requestFullscreen();
    else if (player.webkitEnterFullscreen) player.webkitEnterFullscreen();
    else showCinema();
  } catch {
    showCinema();
  }
});
document.addEventListener("fullscreenchange", exitFilm);
player.addEventListener("webkitendfullscreen", exitFilm);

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
