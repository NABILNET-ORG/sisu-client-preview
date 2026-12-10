'use strict';
for (const card of document.querySelectorAll('[data-player]')) {
  const get = selector => card.querySelector(selector);
  const v = get('video'), quality = get('.quality'), lang = get('.lang');
  const caption = get('.caption'), film = window.SisuFilms[card.dataset.player];
  const stage = get('.stage'), expand = get('.controls button'), notice = get('[role=status]');
  const cover = get('.cover');
  if (cover) {
    const image = new Image();
    image.src = v.poster;
    image.alt = '';
    cover.append(image);
    // The landscape podcast poster already includes its play symbol and duration.
    if (cover.querySelector('.cover-copy')) {
      const time = document.createElement('span');
      time.className = 'duration';
      time.textContent = '0:30';
      const play = document.createElement('span');
      play.className = 'play-disc';
      cover.append(time,play);
    }
    function showCover(visible) {
      const focused = document.activeElement === (visible ? v : cover);
      cover.hidden = !visible;
      v.inert = visible;
      if (focused) (visible ? cover : v).focus({preventScroll:true});
    }
    showCover(true);
    cover.onclick = () => {
      notice.textContent = '';
      if (v.ended) v.currentTime = 0;
      v.play().catch(error => {
        if (error.name !== 'AbortError') {
          showCover(true);
          notice.textContent = 'Video unavailable. Try the other resolution.';
        }
      });
    };
    v.addEventListener('play',() => showCover(false));
    v.addEventListener('ended',() => showCover(true));
  }
  let group, animation, resume;
  function fit() {
    if (caption.hidden) return;
    caption.style.fontSize = '';
    const ratio = .93 * get('.frame').clientWidth / caption.offsetWidth;
    if (ratio < 1) caption.style.fontSize = parseFloat(getComputedStyle(caption).fontSize) * ratio + 'px';
  }
  new ResizeObserver(fit).observe(get('.frame'));
  function sync() {
    const time = v.currentTime;
    const cue = !v.ended && film[lang.value]?.find((words,i,list) =>
      time >= words[0][1] && time < Math.min(words.at(-1)[2]+.32, list[i+1]?.[0][1] ?? Infinity));
    if (!cue) { caption.hidden = true; group = null; return; }
    if (cue !== group) {
      group = cue;
      caption.hidden = false;
      caption.lang = lang.value;
      caption.dir = lang.value === 'ar' ? 'rtl' : 'ltr';
      caption.replaceChildren();
      for (const [word] of cue) {
        const span = document.createElement('span');
        span.textContent = word;
        if (caption.childElementCount) caption.append(' ');
        caption.append(span);
      }
      fit();
    }
    cue.forEach(([,start,end],i) => caption.children[i].classList.toggle('spoken',
      time >= start && time < Math.min(end+.08,cue[i+1]?.[1] ?? Infinity)));
  }
  function tick() {
    sync();
    if (!v.paused && !v.ended) animation = requestAnimationFrame(tick);
  }
  v.onplay = () => {
    document.querySelectorAll('[data-player] video').forEach(other => { if (v !== other) other.pause(); });
    cancelAnimationFrame(animation);
    tick();
  };
  for (const e of ['pause','seeking','seeked','timeupdate','ended','loadeddata']) v.addEventListener(e,sync);
  lang.onchange = sync;
  quality.onchange = () => {
    resume ??= {time:v.ended ? 0 : v.currentTime, play:!v.paused && !v.ended, rate:v.playbackRate};
    notice.textContent = '';
    v.preload = 'auto';
    v.src = 'media/' + card.dataset.player + '-' + quality.value + '.mp4';
    v.load();
  };
  v.onloadedmetadata = () => {
    if (!resume) return;
    const {time,play,rate} = resume;
    resume = null;
    v.currentTime = Math.min(time,v.duration);
    v.playbackRate = rate;
    if (play) v.play().catch(err => { if (err.name !== 'AbortError') notice.textContent = 'Press play to resume.'; });
  };
  v.onerror = () => { notice.textContent = 'Video unavailable. Try the other resolution.'; };
  const full = () => document.fullscreenElement === stage || stage.classList.contains('maximized');
  function update() {
    expand.textContent = full() ? 'Exit full screen' : 'Full screen';
    fit();
  }
  expand.onclick = async () => {
    if (document.fullscreenElement === stage) return document.exitFullscreen();
    if (!full() && document.fullscreenEnabled) {
      try { await stage.requestFullscreen(); return; } catch {}
    }
    stage.classList.toggle('maximized');
    update();
  };
  document.addEventListener('fullscreenchange',update);
  document.addEventListener('keydown',e => {
    if (e.key === 'Escape') { stage.classList.remove('maximized'); update(); }
  });
  v.ondblclick = e => { e.preventDefault(); expand.click(); };
}
