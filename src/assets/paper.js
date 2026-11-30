// The readable edition is plain HTML. A temporary copy supplies the moving face.
const stage = document.querySelector('.paper-stage');
const sheet = document.getElementById('gazete');
const plane = stage.querySelector('.paper-plane');
const leaf = stage.querySelector('.paper-leaf');
const inside = leaf.querySelector('.leaf-inside');
const toggle = document.querySelector('[data-fold]');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let position = 0;
let target = 0;
let frame;
let sheetHeight = sheet.offsetHeight;

function draw(progress) {
  position = progress;
  stage.style.height = progress ? `${sheetHeight * (1 - progress * .5)}px` : '';
  plane.style.transform = progress ? `rotate(${-.36 - 2 * progress}deg) scale(${1 - .13 * progress})` : '';
  plane.style.transformOrigin = '50% 0';
  leaf.style.setProperty('--angle', `${180 * progress}deg`);
  leaf.style.setProperty('--shade', Math.sin(progress * Math.PI).toFixed(3));
  stage.toggleAttribute('data-folding', progress > 0);
  stage.toggleAttribute('data-closed', progress === 1);
  leaf.hidden = progress === 0;
  sheet.inert = progress > 0;
  if (progress) sheet.setAttribute('aria-hidden', 'true');
  else sheet.removeAttribute('aria-hidden');
  if (!progress) inside.replaceChildren();
}

function prepare() {
  if (inside.firstChild) return;
  const copy = visualCopy(sheet);
  copy.classList.add('print-copy');
  inside.append(copy);
}

function turn(closed, immediate = false) {
  cancelAnimationFrame(frame);
  target = Number(closed);
  toggle.textContent = closed ? 'Gazeteyi aç' : 'Gazeteyi katla';
  toggle.setAttribute('aria-expanded', String(!closed));
  if (closed || position) prepare();
  if (reduced.matches || immediate || position === target) return draw(target);
  const start = position;
  const since = performance.now();
  const duration = 1120 * Math.abs(target - start);
  function tick(now) {
    const t = Math.min(1, (now - since) / duration);
    const easing = (1 - Math.cos(t * Math.PI)) / 2;
    draw(t === 1 ? target : start + (target - start) * easing);
    if (t < 1) frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
}

toggle.hidden = false;
toggle.addEventListener('click', () => turn(!target));
stage.addEventListener('click', () => { if (target) turn(false); });
reduced.addEventListener('change', () => turn(target, true));
new ResizeObserver(() => {
  sheetHeight = sheet.offsetHeight;
  if (position) draw(position);
}).observe(sheet);

// Open on the first visit in a tab. Returning readers keep their place.
let firstVisit = stage.dataset.folio === '1' && !location.hash;
try {
  firstVisit &&= !sessionStorage.getItem('persona-paper-opened');
  sessionStorage.setItem('persona-paper-opened', '1');
} catch { /* Storage is optional. */ }
if (firstVisit && !reduced.matches) {
  turn(true, true);
  frame = requestAnimationFrame(() => turn(false));
}

// Turn a real printed face over the destination sheet before following its link.
const turnLinks = [...sheet.querySelectorAll('[data-turn]')];
const destination = turnLinks[0]?.href;
let incoming;
let flipping = false;
let flipAnimation;

function fetchFacingPage() {
  incoming ??= fetch(destination, { signal: AbortSignal.timeout(2500) })
    .then(async response => {
      if (!response.ok) return null;
      const page = new DOMParser().parseFromString(await response.text(), 'text/html');
      return page.getElementById('gazete');
    }).catch(() => null);
  return incoming;
}

function visualCopy(source) {
  const copy = source.cloneNode(true);
  copy.removeAttribute('id');
  copy.removeAttribute('aria-hidden');
  copy.inert = true;
  for (const item of copy.querySelectorAll('[id]')) item.removeAttribute('id');
  return copy;
}

async function changePage(event) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || reduced.matches) return;
  event.preventDefault();
  if (flipping) return;
  flipping = true;
  toggle.disabled = true;
  try {
    const next = await fetchFacingPage();
    if (!next || reduced.matches) return;
    turn(false, true);
    if (stage.getBoundingClientRect().top < -80) stage.scrollIntoView({ block: 'start', behavior: 'instant' });
    const forward = stage.dataset.folio === '1';
    const moving = document.createElement('div');
    moving.className = 'turning-leaf';
    moving.inert = true;
    moving.setAttribute('aria-hidden', 'true');
    const face = visualCopy(forward ? sheet : next);
    face.classList.add('turn-face');
    moving.append(face);

    if (forward) {
      const beneath = visualCopy(next);
      beneath.classList.add('turn-under');
      plane.append(beneath);
    }
    plane.append(moving);
    stage.dataset.turning = forward ? 'forward' : 'back';
    stage.setAttribute('aria-busy', 'true');
    const frames = [
      { transform: 'rotateY(0deg) skewY(0deg)', offset: 0 },
      { transform: 'rotateY(-26deg) skewY(-1.2deg)', offset: .25 },
      { transform: 'rotateY(-86deg) skewY(-2deg)', offset: .58 },
      { transform: 'rotateY(-167deg) skewY(0deg)', offset: 1 },
    ];
    const options = { duration: 880, easing: 'cubic-bezier(.42,0,.2,1)', fill: 'both', direction: forward ? 'normal' : 'reverse' };
    flipAnimation = moving.animate(frames, options);
    moving.animate([{ opacity: 0 }, { opacity: .65, offset: .55 }, { opacity: .1 }],
      { ...options, pseudoElement: '::after' });
    await flipAnimation.finished;
  } finally {
    location.assign(destination);
  }
}

for (const link of turnLinks) {
  link.addEventListener('pointerenter', fetchFacingPage, { once: true });
  link.addEventListener('focus', fetchFacingPage, { once: true });
  link.addEventListener('click', changePage);
}
reduced.addEventListener('change', () => { if (reduced.matches) flipAnimation?.finish(); });
window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  flipping = false;
  toggle.disabled = false;
  stage.removeAttribute('data-turning');
  stage.removeAttribute('aria-busy');
  for (const overlay of plane.querySelectorAll('.turning-leaf, .turn-under')) overlay.remove();
});
