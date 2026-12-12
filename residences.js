'use strict';
(() => {
  const $ = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const clamp = n => Math.max(0, Math.min(1, n));
  let video = $('.walk');
  const tour = $('.tour');
  const stage = $('.stage-view');
  const scenes = all('.scene');
  const chapters = all('.chapters button');
  const play = $('.play');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let progress = 0, target = 0, animation = 0, playing = false;
  const distance = () => Math.max(1, tour.offsetHeight - stage.offsetHeight);
  const duration = () => Math.max(0, (video.duration || 0) - .012);
  const scrollFraction = () => clamp(-tour.getBoundingClientRect().top / distance());
  function seek() {
    if (!video.seeking && !playing && duration() && Math.abs(video.currentTime - progress * duration()) > .012)
      video.currentTime = progress * duration();
  }
  function update() {
    const first = +chapters[1].dataset.position;
    const second = +chapters[2].dataset.position;
    const weights = [
      1 - clamp((progress - .16) / .10),
      Math.min(clamp((progress - .26) / .08), 1 - clamp((progress - .44) / .10)),
      Math.min(clamp((progress - .54) / .09), 1 - clamp((progress - .72) / .08))
    ];
    stage.style.setProperty('--progress',progress);
    const ease = t => t * t * (3 - 2 * t);
    const focus = 86 - 25 * ease(clamp((progress - .36) / .30)) - 46 * ease(clamp((progress - .72) / .21));
    stage.style.setProperty('--focus',focus + '%');
    const current = progress < first * .73 ? 0 : progress < (first + second) / 2 ? 1 : progress < .8 ? 2 : 3;
    stage.classList.toggle('showcase', current === 3 || playing);
    chapters.forEach((chapter,i) => {
      if (current === i) chapter.setAttribute('aria-current','true');
      else chapter.removeAttribute('aria-current');
    });
    scenes.forEach((el,i) => {
      const opacity = reduced.matches ? Number(i === current) : weights[i];
      el.style.opacity = opacity;
      el.style.visibility = opacity > 0 ? 'visible' : 'hidden';
      el.style.translate = '0 ' + ((1-opacity) * (i > current ? 15 : -15)) + 'px';
      el.inert = opacity < .4 || playing;
      el.classList.toggle('active', !el.inert);
    });
    seek();
  }
  function request() { if (!animation) animation = requestAnimationFrame(draw); }
  function draw() {
    animation = 0;
    if (playing) {
      progress = target = clamp(video.currentTime / duration());
      if (!reduced.matches) window.scrollTo(0, Math.round(progress * distance()));
      update();
      request();
      return;
    }
    progress = Math.abs(target - progress) < .002 || reduced.matches ? target : progress + (target - progress) * .30;
    update();
    if (target !== progress) request();
  }
  function sync() {
    if (reduced.matches || playing || video.error) return;
    const value = scrollFraction();
    if (value !== target) { target = value; request(); }
  }
  function stop() {
    if (!playing) return;
    playing = false;
    video.pause();
    play.classList.remove('playing');
    play.setAttribute('aria-label','Play villa tour');
    sync();
    request();
  }
  function jump(fraction) {
    stop();
    target = fraction;
    if (!reduced.matches) window.scrollTo(0, Math.round(fraction * distance()));
    request();
  }
  function fallback() {
    stop();
    tour.classList.add('static');
    $('.remote').hidden = true;
    video.hidden = true;
  }
  play.addEventListener('click',async () => {
    if (playing) { stop(); return; }
    if (!duration()) return;
    if (progress > .985) { video.currentTime = progress = target = 0; }
    playing = true;
    play.classList.add('playing');
    play.setAttribute('aria-label','Pause villa tour');
    try { await video.play(); request(); }
    catch { stop(); }
  });
  for (const chapter of chapters) chapter.addEventListener('click',() => jump(+chapter.dataset.position));
  const lighting = all('[data-light]');
  let theme = 'blue', pending;
  const films = { blue:video };
  function connect(clip) {
    clip.addEventListener('ended', () => { if (clip === video) stop(); });
    clip.addEventListener('seeked', () => { if (clip === video) seek(); });
    clip.addEventListener('loadedmetadata',request);
  }
  function goldenHour() {
    const clip = document.createElement('video');
    clip.muted = clip.playsInline = true;
    clip.hidden = true;
    clip.setAttribute('aria-hidden','true');
    clip.preload = 'auto';
    const mobile = films.blue.currentSrc.includes('-mobile.mp4') ||
      (!films.blue.currentSrc && matchMedia('(max-width: 640px)').matches);
    clip.src = 'assets/villa-garden' + (mobile ? '-mobile' : '') + '.mp4?v=gold13';
    stage.prepend(clip);
    connect(clip);
    clip.addEventListener('error',() => {
      pending = null;
      play.disabled = false;
      if (video === clip) lightMode('blue');
      $('.lighting').hidden = true;
    });
    return clip;
  }
  function lightMode(next) {
    if (next === pending) return;
    pending = null;
    play.disabled = false;
    lighting.forEach(el => el.removeAttribute('aria-busy'));
    if (next === theme) return;
    stop();
    pending = next;
    play.disabled = true;
    const clip = films[next] ??= goldenHour();
    lighting.find(el => el.dataset.light === next).setAttribute('aria-busy','true');
    function reveal() {
      if (pending !== next) return;
      if (clip.readyState < 2) { clip.addEventListener('canplay',reveal,{once:true}); return; }
      const time = Math.max(0,clip.duration - .012) * progress;
      if (Math.abs(clip.currentTime - time) > .001) {
        clip.addEventListener('seeked',reveal,{once:true});
        clip.currentTime = time;
        return;
      }
      video.hidden = true;
      video.classList.remove('walk');
      video = clip;
      video.classList.add('walk');
      video.hidden = false;
      theme = next;
      pending = null;
      play.disabled = false;
      lighting.forEach(el => {
        el.removeAttribute('aria-busy');
        el.setAttribute('aria-pressed',String(el.dataset.light === theme));
      });
      request();
    }
    reveal();
  }
  lighting.forEach(el => el.addEventListener('click',() => lightMode(el.dataset.light)));
  window.addEventListener('scroll',sync,{passive:true});
  window.addEventListener('resize',sync);
  for (const event of ['wheel','touchmove','keydown']) window.addEventListener(event,stop,{passive:true});
  document.addEventListener('click',e => { if (e.target.closest('a')) stop(); });
  document.addEventListener('visibilitychange',() => { if (document.hidden) stop(); });
  reduced.addEventListener('change',() => { stop(); sync(); request(); });
  connect(video);
  video.addEventListener('error',fallback);
  if (video.error) fallback();
  else { sync(); request(); }
  if (location.hash === '#golden-hour') lightMode('day');
  window.addEventListener('hashchange', () => {
    if (location.hash === '#blue-hour') { jump(0); lightMode('blue'); }
    if (location.hash === '#golden-hour') { jump(0); lightMode('day'); }
  });

  const light = $('.compare input');
  function split() {
    light.parentElement.style.setProperty('--split',light.value+'%');
    light.setAttribute('aria-valuetext', light.value+'% afternoon, '+(100-light.value)+'% evening');
  }
  light.addEventListener('input',split);
  split();

  const viewer = $('#viewer');
  const company = $('#company-film');
  function screen(key) {
    stop();
    const player = key === 'company' ? company : $('[data-player="'+key+'"]');
    const film = player === company ? company : player.querySelector('video');
    viewer.classList.toggle('landscape',key === 'podcast');
    player.hidden = false;
    viewer.showModal();
    film.play().catch(() => { /* Native controls stay available if playback is blocked. */ });
  }
  all('[data-film]').forEach(button => button.addEventListener('click',() => screen(button.dataset.film)));
  $('#company').addEventListener('click',() => screen('company'));
  viewer.addEventListener('close',() => {
    all('#viewer video').forEach(film => { film.pause(); });
    all('#viewer article, #company-film').forEach(player => { player.hidden = true; });
    all('.stage.maximized').forEach(el => el.classList.remove('maximized'));
  });
  all('dialog').forEach(box => box.addEventListener('click',e => {
    if (e.target !== box) return;
    const r = box.getBoundingClientRect();
    if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) box.close();
  }));

  const note = $('#note');
  const message = $('#message');
  const status = $('#note [role=status]');
  function preview(text) {
    message.textContent = text;
    status.textContent = '';
    note.showModal();
  }
  $('#owner').addEventListener('submit',e => {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    preview('I’m considering selling my '+values.get('kind').toLowerCase()+' in '+values.get('community').trim()+'. Could we discuss recent sales of similar homes and a realistic asking price?');
  });
  all('[data-view]').forEach(button => button.addEventListener('click',() => {
    preview('I’m interested in '+button.dataset.view+'. Could you confirm availability and the current asking price, and suggest a time for a viewing?');
  }));
  $('#copy').addEventListener('click',async () => {
    try { await navigator.clipboard.writeText(message.textContent); status.textContent='Message copied.'; }
    catch {
      const selection = getSelection();
      selection.selectAllChildren(message);
      status.textContent='The message is selected. Use Copy to save it.';
    }
  });
  const table = $('#homes table');
  const homes = all('.property');
  ['Home','Location','Asking price','Bedrooms','Bathrooms','Built-up area'].forEach((label,i) => {
    const row = table.insertRow();
    const cell = document.createElement('th');
    cell.scope = 'row';
    cell.textContent = label;
    row.append(cell);
    homes.forEach(home => {
      const item = i === 0 ? document.createElement('th') : document.createElement('td');
      if (!i) item.scope = 'col';
      const value = i<3 ? home.querySelector(['h3','.kicker','.price'][i]) : home.querySelectorAll('dd')[i-3];
      item.textContent = value.textContent.split(' · ')[0];
      row.append(item);
    });
  });
  $('#compare-homes').addEventListener('click',() => $('#homes').showModal());
})();
