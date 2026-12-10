const villaTrack = document.querySelector('.villa-track');
const villaStage = document.querySelector('.villa-stage');
const villaVideo = document.querySelector('.villa-video');
const villaIntro = document.querySelector('.villa-intro');
const villaControls = document.querySelector('.villa-ui');
const villaInstruction = document.querySelector('.villa-instruction');
const villaStart = document.querySelector('.villa-start');
const villaStatus = document.querySelector('.villa-status');
const chapterButtons = [...document.querySelectorAll('.villa-chapters button')];
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const frameDuration = 1 / 30;

let scrollDriven = false;
let targetProgress = 0;
let displayedProgress = 0;
let activeChapter = chapterButtons[0];
let renderRequest = 0;

function scrollDistance() {
  return Math.max(1, villaTrack.offsetHeight - villaStage.offsetHeight);
}

function requestRender() {
  if (!renderRequest) renderRequest = window.requestAnimationFrame(renderVilla);
}

function syncWithScroll() {
  if (!scrollDriven) return;
  targetProgress = Math.min(1, Math.max(0, -villaTrack.getBoundingClientRect().top / scrollDistance()));
  requestRender();
}

function seekToCurrentFrame() {
  if (villaVideo.seeking || !Number.isFinite(villaVideo.duration)) return;
  const lastFrame = Math.max(0, Math.round(villaVideo.duration / frameDuration) - 1);
  const frameTime = Math.round(displayedProgress * lastFrame) * frameDuration;
  if (Math.abs(villaVideo.currentTime - frameTime) >= frameDuration / 2) villaVideo.currentTime = frameTime;
}

function showChapter() {
  const chapter = chapterButtons.findLast((button) => Number(button.dataset.time) <= displayedProgress + 0.12);
  if (chapter === activeChapter) return;
  activeChapter.removeAttribute('aria-current');
  chapter.setAttribute('aria-current', 'true');
  activeChapter = chapter;
}

function renderVilla() {
  renderRequest = 0;
  const distance = targetProgress - displayedProgress;
  const isNearTarget = Math.abs(distance) < 0.004;
  displayedProgress = scrollDriven && !isNearTarget ? displayedProgress + distance * 0.31 : targetProgress;
  const introOpacity = scrollDriven ? 1 - Math.min(1, Math.max(0, (displayedProgress - 0.14) / 0.37)) : 1;
  villaStage.style.setProperty('--villa-intro', introOpacity);
  villaStage.style.setProperty('--villa-progress', displayedProgress);
  villaIntro.classList.toggle('is-out-of-view', introOpacity < 0.08);
  showChapter();
  seekToCurrentFrame();
  if (displayedProgress !== targetProgress) requestRender();
}

function updateMotionMode() {
  const ready = villaVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && !villaVideo.error;
  scrollDriven = ready && !motionPreference.matches;
  villaTrack.classList.toggle('is-scroll-driven', scrollDriven);
  villaControls.hidden = !ready;
  if (!ready) return;
  villaStart.hidden = true;
  villaStatus.hidden = true;
  villaInstruction.firstChild.nodeValue = scrollDriven ? 'Scroll to explore ' : 'Choose a scene';
  villaInstruction.querySelector('span').hidden = !scrollDriven;
  syncWithScroll();
  requestRender();
}

function goToChapter(button) {
  const progress = Number(button.dataset.time);
  if (scrollDriven) {
    const trackTop = window.scrollY + villaTrack.getBoundingClientRect().top;
    window.scrollTo(0, Math.round(trackTop + progress * scrollDistance()));
    syncWithScroll();
    return;
  }
  targetProgress = progress;
  requestRender();
}

async function startVilla() {
  try {
    await villaVideo.play();
    villaVideo.pause();
    updateMotionMode();
  } catch (error) {
    villaStatus.textContent = error.name === 'NotAllowedError' ? 'Select Start villa walkthrough to allow playback.' : 'The villa walkthrough couldn’t load.';
    villaStatus.hidden = false;
  }
}

async function loadVilla() {
  const phoneLayout = window.matchMedia('(max-width: 640px)').matches;
  const source = phoneLayout ? villaVideo.dataset.mobileSrc : villaVideo.dataset.src;
  if (window.location.protocol !== 'file:') {
    try {
      const response = await fetch(source, { headers: { Range: 'bytes=0-0' } });
      // Servers that ignore Range return the entire file. Reuse it as a seekable local source.
      if (response.status === 200) {
        villaVideo.src = URL.createObjectURL(await response.blob());
        return;
      }
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
      // The media element can attempt a direct load and report a playback error.
    }
  }
  villaVideo.src = source;
}

for (const button of chapterButtons) button.addEventListener('click', () => goToChapter(button));
villaStart.addEventListener('click', startVilla);
villaVideo.addEventListener('loadeddata', updateMotionMode);
villaVideo.addEventListener('seeked', seekToCurrentFrame);
villaVideo.addEventListener('error', () => {
  updateMotionMode();
  villaStart.hidden = true;
  villaStatus.textContent = 'The villa walkthrough couldn’t load.';
  villaStatus.hidden = false;
});
window.addEventListener('scroll', syncWithScroll, { passive: true });
window.addEventListener('resize', syncWithScroll);
motionPreference.addEventListener('change', updateMotionMode);
loadVilla().then(() => {
  window.setTimeout(() => {
    if (villaControls.hidden && !villaVideo.error) villaStart.hidden = false;
  }, 1800);
});
