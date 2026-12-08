const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let scenePlayback;

function animationScene(type, stage) {
  return `<div class="scene monster-scene" data-monster-scene>${art(type, stage)}</div>`;
}

function loadAtlas(url, signal) {
  return new Promise(resolve => {
    if (signal.aborted) return resolve(null);
    const image = new Image();
    const complete = ready => {
      signal.removeEventListener('abort', cancel);
      image.onload = image.onerror = null;
      resolve(ready);
    };
    const cancel = () => complete(null);
    signal.addEventListener('abort', cancel, { once: true });
    image.onload = () => complete(image);
    image.onerror = () => complete(null);
    image.src = url;
  });
}

async function playClip(host, type, stage, action, signal, onFrame) {
  const clip = monsterMotion[`${type}-${stage}`]?.[action];
  if (!clip || signal.aborted || reducedMotion.matches) return false;

  const [url, columns, rows, times] = clip;
  const frame = await loadAtlas(url, signal);
  if (!frame || signal.aborted) return false;

  frame.className = 'motion-frame';
  frame.alt = types[type][2][stage];
  frame.style.width = `${columns * 100}%`;
  frame.style.height = `${rows * 100}%`;
  host.replaceChildren(frame);
  host.dataset.action = action;

  const duration = times.reduce((sum, time) => sum + time, 0);
  return new Promise(resolve => {
    let timer;
    const stop = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', stop);
      resolve(!signal.aborted);
    };
    signal.addEventListener('abort', stop, { once: true });

    const start = performance.now();
    const draw = () => {
      if (action === 'idle' && reducedMotion.matches) {
        showPoster(host, type, stage);
        return stop();
      }
      const elapsed = performance.now() - start;
      if (action !== 'idle' && elapsed >= duration) return stop();
      let remaining = elapsed % duration;
      let index = 0;
      while (remaining >= times[index]) remaining -= times[index++];
      if (frame.dataset.frame !== String(index)) {
        frame.style.left = `${-100 * (index % columns)}%`;
        frame.style.top = `${-100 * Math.floor(index / columns)}%`;
        frame.dataset.frame = index;
        onFrame?.(index);
      }
      timer = setTimeout(draw, Math.max(1, times[index] - remaining));
    };
    draw();
  });
}

function waitForScene(ms, signal) {
  return new Promise(resolve => {
    if (signal.aborted) return resolve();
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener('abort', done, { once: true });
  });
}

function showPoster(host, type, stage) {
  host.innerHTML = art(type, stage);
  delete host.dataset.action;
}

async function playEvolution(host, type, from, to, signal) {
  for (let stage = from; stage < to && !signal.aborted; stage++) {
    const played = await playClip(host, type, stage, 'evolve', signal);
    if (signal.aborted) return;
    if (!played && !reducedMotion.matches) {
      host.classList.add('flash');
      await waitForScene(340, signal);
      if (signal.aborted) return;
      showPoster(host, type, stage + 1);
      await waitForScene(340, signal);
      host.classList.remove('flash');
    } else {
      showPoster(host, type, stage + 1);
    }
  }
}

async function startScene(page, level) {
  scenePlayback?.abort();
  const host = document.querySelector('[data-monster-scene]');
  if (!host) return;
  scenePlayback = new AbortController();
  const { signal } = scenePlayback;
  const type = d.active;
  const stage = form(level);

  if (page === 'feed') {
    const offered = last;
    const from = prevForm;
    const badge = host.parentElement.querySelector('[data-offered]');
    const action = ['veg', 'fruit', 'cake', 'bad'][offered.cat];
    const receive = () => {
      if (action !== 'bad') badge.classList.add('received');
    };
    // Let the player recognize the selected item before the reaction begins.
    const picture = badge.querySelector('img');
    if (picture?.decode) {
      try {
        await picture.decode();
      } catch {
        picture.hidden = true;
      }
    }
    if (signal.aborted) return;
    await waitForScene(650, signal);
    if (signal.aborted) return;
    const played = await playClip(host, type, from, action, signal, index => {
      if (index >= 2) receive();
    });
    if (signal.aborted) return;
    if (!played) receive();
    await playEvolution(host, type, from, stage, signal);
  }
  if (page === 'result' && missionEvolutionFrom !== null) {
    await playEvolution(host, type, missionEvolutionFrom, stage, signal);
  }
  if (signal.aborted) return;
  if (page !== 'home') showPoster(host, type, stage);
  await playClip(host, type, stage, 'idle', signal);
}
