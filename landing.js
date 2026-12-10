const filmTrack = document.querySelector(".film-track");
const filmStage = document.querySelector(".film-stage");
const film = document.querySelector(".film-video");
const filmControls = document.querySelector(".film-controls");
const filmHelp = document.querySelector(".film-help");
const filmAnnouncement = document.querySelector("#film-announcement");
const filmButtons = [...filmControls.querySelectorAll("button")];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const framePoints = [0, 1 / 3, 2 / 3, 1];

let requestedPosition = 0;
let animation = 0;

function limitPosition(position) {
  return Math.min(1, Math.max(0, position));
}

function scrollDistance() {
  return Math.max(1, filmTrack.offsetHeight - filmStage.offsetHeight);
}

function seekToPosition() {
  const end = Math.max(0, film.duration - 0.05);
  const time = requestedPosition * end;
  if (!film.seeking && Number.isFinite(time) && Math.abs(time - film.currentTime) > 0.025) {
    film.currentTime = time;
  }
}

function setFilmPosition(position) {
  requestedPosition = position;
  filmControls.style.setProperty("--film-position", position);
  filmButtons[0].setAttribute("aria-disabled", String(position <= 0.002));
  filmButtons[1].setAttribute("aria-disabled", String(position >= 0.998));
  seekToPosition();
}

function readScroll() {
  animation = 0;
  if (!filmTrack.classList.contains("is-scrubbable")) return;
  const position = -filmTrack.getBoundingClientRect().top / scrollDistance();
  setFilmPosition(limitPosition(position));
}

function queueScroll() {
  if (!animation) animation = window.requestAnimationFrame(readScroll);
}

function updateFilmMode() {
  const canScrub = !film.error && film.readyState >= HTMLMediaElement.HAVE_METADATA &&
    Number.isFinite(film.duration) && film.duration > 0;
  filmControls.hidden = !canScrub;
  filmTrack.classList.toggle("is-scrubbable", canScrub && !reducedMotion.matches);
  filmHelp.textContent = reducedMotion.matches ? "Step through the film" : "Scroll to explore";
  if (reducedMotion.matches) setFilmPosition(0);
  if (canScrub) queueScroll();
}

function stepFilm(direction) {
  if (filmControls.hidden) return;
  const points = direction > 0 ? framePoints : [...framePoints].reverse();
  const next = points.find((point) => (point - requestedPosition) * direction > 0.004);
  if (next === undefined) return;

  if (reducedMotion.matches) {
    setFilmPosition(next);
  } else {
    const trackStart = filmTrack.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: trackStart + next * scrollDistance(), behavior: "instant" });
    queueScroll();
  }

  filmAnnouncement.textContent = `Film point ${framePoints.indexOf(next) + 1} of ${framePoints.length}`;
}

async function loadFilm() {
  if (window.location.protocol === "file:") {
    film.src = film.dataset.src;
    return;
  }
  try {
    // Buffer this short clip so it can seek even when the preview server lacks byte-range support.
    const response = await fetch(film.dataset.src);
    if (response.ok) film.src = URL.createObjectURL(await response.blob());
  } catch {
    // The poster and community links remain available when the clip cannot load.
  }
}

for (const button of filmButtons) {
  button.addEventListener("click", () => stepFilm(Number(button.dataset.step)));
}
filmControls.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
  event.preventDefault();
  stepFilm(event.key === "ArrowRight" ? 1 : -1);
});
film.addEventListener("loadedmetadata", updateFilmMode);
film.addEventListener("loadeddata", () => film.classList.add("is-visible"));
film.addEventListener("seeked", seekToPosition);
film.addEventListener("error", () => {
  film.classList.remove("is-visible");
  updateFilmMode();
});
window.addEventListener("scroll", queueScroll, { passive: true });
window.addEventListener("resize", queueScroll);
reducedMotion.addEventListener("change", updateFilmMode);
loadFilm();

const communities = {
  ranches: {
    name: "Arabian Ranches",
    description: "Start with villa layouts, outdoor space and access to the places you visit every week.",
    prompt: "On a viewing, compare garden orientation, privacy and road access.",
  },
  hills: {
    name: "Dubai Hills Estate",
    description: "Map out the route between the home and the places that shape your day.",
    prompt: "On a viewing, check actual walking and driving routes to the amenities you use.",
  },
  springs: {
    name: "The Springs",
    description: "Compare townhouse layouts and how they make use of living, storage and outdoor space.",
    prompt: "On a viewing, check the home’s condition, recent upgrades and outdoor privacy.",
  },
};

const communitySelect = document.querySelector("#community-select");
const communityName = document.querySelector("#community-name");
const communityDescription = document.querySelector("#community-description");
const communityPrompt = document.querySelector("#community-prompt");
const inquiryDialog = document.querySelector(".inquiry-dialog");
const inquiryMessage = document.querySelector("#inquiry-message");

function renderCommunity() {
  const community = communities[communitySelect.value];
  communityName.textContent = community.name;
  communityDescription.textContent = community.description;
  communityPrompt.textContent = community.prompt;
}

renderCommunity();
communitySelect.addEventListener("change", renderCommunity);
document.querySelector("#show-inquiry").addEventListener("click", () => {
  const community = communities[communitySelect.value];
  inquiryMessage.textContent = `I’m interested in homes in ${community.name}. Could you tell me which layouts are available to view?`;
  inquiryDialog.showModal();
});
