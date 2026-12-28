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
const startButton = $("#start-film");
const original = player.querySelector("source:not([media])").src;
const shortFilm = () => player.currentSrc !== original && player.src !== original;
const hero = videos[0];

// Vent på afspilning, ikke bare en anmodning om at starte.
// Nogle indbyggede browsere venter på et tryk uden at afvise play().
let startTimer;
function offerStart(delay = 0) {
  clearTimeout(startTimer);
  const show = () => {
    startButton.hidden = hero.playing || !hero.visible || expanded();
  };
  if (delay) startTimer = setTimeout(show, delay);
  else show();
}
function playbackState(item, playing) {
  const {node, button, label} = item;
  item.playing = playing;
  iconButton(button, playing ? "pause" : "play",
    playing ? "Sæt " + label + " på pause" : "Afspil " + label);
  if (node !== player) return;
  if (playing || !item.visible || expanded()) {
    clearTimeout(startTimer);
    startButton.hidden = true;
  } else {
    offerStart(item.enabled && !node.error ? 1800 : 0);
  }
}
function playClip(item) {
  const {node} = item;
  if (node.error) node.load();
  const attempt = node.play();
  attempt?.catch(error => {
    if (error.name === "AbortError" || item.playing) return;
    if (error.name === "NotAllowedError") item.enabled = false;
    playbackState(item, false);
    if (item === hero) offerStart();
  });
}
function syncClip() {
  for (const item of videos) {
    const {node, enabled, visible} = item;
    if (visible === undefined || (item === hero && expanded())) continue;
    if (visible && enabled && !document.hidden && !$("dialog[open]")) {
      if (node.paused) playClip(item);
    } else {
      node.pause();
    }
    if (item === hero && !item.playing) playbackState(item, false);
  }
}
function startClip(item) {
  item.enabled = true;
  item.visible = true;
  // Afbryd en eventuel start, der stadig venter uden at vise billeder.
  if (!item.playing && !item.node.paused) item.node.pause();
  if (item === hero) {
    startButton.hidden = true;
    offerStart(1800);
  }
  // Bevar brugerens tryk i samme hændelse som play() på iPhone.
  playClip(item);
}
startButton.addEventListener("click", () => startClip(hero));
for (const item of videos) {
  const {node, button} = item;
  node.defaultMuted = true;
  node.muted = true;
  node.playsInline = true;
  item.enabled = canAutoplay();
  if (!item.enabled) {
    node.autoplay = false;
    node.pause();
  }
  const confirm = () => {
    if (!item.playing && !node.paused && node.currentTime > 0 && node.readyState >= 2) {
      playbackState(item, true);
    }
  };
  playbackState(item, false);
  node.addEventListener("playing", confirm);
  node.addEventListener("timeupdate", confirm);
  for (const event of ["pause", "waiting", "emptied", "error"]) {
    node.addEventListener(event, () => playbackState(item, false));
  }
  button.addEventListener("click", () => {
    if (!item.playing) return startClip(item);
    item.enabled = false;
    node.autoplay = false;
    node.pause();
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
window.addEventListener("pageshow", syncClip);

// Skift først til originalen med musik, når den efterspørges.
function selectOriginal() {
  if (!shortFilm()) return;
  const position = player.currentTime;
  player.src = original;
  if (position > 0) player.currentTime = position;
}
function updateSound() {
  iconButton(soundButton, player.muted ? "silent" : "sound", player.muted ? "Slå lyd til" : "Slå lyd fra");
}
player.addEventListener("volumechange", updateSound);
soundButton.addEventListener("click", () => {
  const unmute = player.muted;
  if (unmute) selectOriginal();
  player.muted = !unmute;
  if (unmute) startClip(hero);
});
updateSound();
player.addEventListener("loadeddata", () => player.classList.add("loaded"));
if (player.readyState >= 2) player.classList.add("loaded");

// Den lydløse forside går direkte tilbage til træningen inden slutskiltet.
// Med lyd eller i fuld skærm vises hele den oprindelige film.
const endCard = 21.6;
function updateFrame() {
  if (shortFilm()) return;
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
  hero.enabled = !player.paused;
  updateFrame();
  syncClip();
}
// Indlejrede browsere kan afvise fuldskærm. Behold samme afspiller og position.
function showCinema() {
  const resume = !player.paused;
  cinema.showModal();
  cinema.append(player);
  if (resume) playClip(hero);
}
cinema.addEventListener("close", () => {
  const resume = !player.paused;
  footage.append(player);
  player.controls = false;
  hero.enabled = resume;
  updateFrame();
  syncClip();
});
fullButton.addEventListener("click", async () => {
  selectOriginal();
  player.controls = true;
  if (player.paused) startClip(hero);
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
