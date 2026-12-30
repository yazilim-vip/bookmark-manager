// Managed by the skill dev-docs-site. Do not edit.
//
// A click on a picture opens it over the whole window. The wheel, two fingers, or the buttons change
// its size, and a drag moves it. The picture gets a new width and no CSS scale, so an SVG stays sharp.
const PICTURES = '.markdown img';
const TEXTS = {
  en: {picture: 'Picture', smaller: 'Smaller', larger: 'Larger', fit: 'Fit', fitLabel: 'Fit to the window', close: 'Close', enlarge: 'Click to enlarge'},
  tr: {picture: 'Görsel', smaller: 'Küçült', larger: 'Büyüt', fit: 'Sığdır', fitLabel: 'Pencereye sığdır', close: 'Kapat', enlarge: 'Büyütmek için tıkla'},
};
const texts = () => TEXTS[document.documentElement.lang.slice(0, 2)] ?? TEXTS.en;

function open(source) {
  const dialog = document.createElement('dialog');
  dialog.className = 'zoom';
  dialog.setAttribute('aria-label', source.alt || texts().picture);
  const picture = new Image();
  picture.src = source.currentSrc || source.src;
  picture.alt = source.alt;
  picture.draggable = false;
  const bar = document.createElement('div');
  bar.className = 'zoom__bar';
  dialog.append(picture, bar);

  const ratio = source.naturalHeight / source.naturalWidth || 1;
  const view = {x: 0, y: 0, width: 0};
  let fitted = 0;
  const draw = () => {
    picture.style.width = `${view.width}px`;
    picture.style.transform = `translate(${view.x}px, ${view.y}px)`;
  };
  const fit = () => {
    const {clientWidth: w, clientHeight: h} = dialog;
    fitted = Math.min(w - 32, (h - 32) / ratio);
    Object.assign(view, {width: fitted, x: (w - fitted) / 2, y: (h - fitted * ratio) / 2});
    draw();
  };
  // The point (x, y) of the window stays on the same place of the picture.
  const zoom = (factor, x = dialog.clientWidth / 2, y = dialog.clientHeight / 2) => {
    const width = Math.min(Math.max(view.width * factor, fitted / 2), fitted * 12);
    const f = width / view.width;
    Object.assign(view, {width, x: x - (x - view.x) * f, y: y - (y - view.y) * f});
    draw();
  };

  const button = (text, label, action) => {
    const b = document.createElement('button');
    Object.assign(b, {type: 'button', textContent: text, title: label, onclick: action});
    b.setAttribute('aria-label', label);
    bar.append(b);
  };
  button('−', texts().smaller, () => zoom(1 / 1.4));
  button('+', texts().larger, () => zoom(1.4));
  button(texts().fit, texts().fitLabel, fit);
  button('✕', texts().close, () => dialog.close());

  const fingers = new Map();
  let moved = false;
  dialog.addEventListener('pointerdown', (e) => {
    if (bar.contains(e.target)) return;
    if (!fingers.size) moved = false;
    fingers.set(e.pointerId, {x: e.clientX, y: e.clientY});
    dialog.setPointerCapture(e.pointerId);
  });
  dialog.addEventListener('pointermove', (e) => {
    const before = fingers.get(e.pointerId);
    if (!before) return;
    const now = {x: e.clientX, y: e.clientY};
    if (fingers.size === 1 && !moved && Math.hypot(now.x - before.x, now.y - before.y) < 4) return;
    moved = true;
    const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
    fingers.set(e.pointerId, now);
    if (other) {
      const far = (p) => Math.max(Math.hypot(p.x - other.x, p.y - other.y), 1);
      zoom(far(now) / far(before), other.x, other.y);
    } else {
      view.x += now.x - before.x;
      view.y += now.y - before.y;
      draw();
    }
  });
  const lift = (e) => fingers.delete(e.pointerId);
  dialog.addEventListener('pointercancel', lift);
  dialog.addEventListener('pointerup', (e) => {
    if (!lift(e) || moved || fingers.size) return;
    // A click beside the picture closes it.
    const r = picture.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
  dialog.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? 0.01 : 0.003)), e.clientX, e.clientY);
  }, {passive: false});
  dialog.addEventListener('keydown', (e) => {
    if (e.key === '+' || e.key === '=') zoom(1.4);
    if (e.key === '-') zoom(1 / 1.4);
    if (e.key === '0') fit();
  });
  window.addEventListener('resize', fit);
  dialog.addEventListener('close', () => {
    window.removeEventListener('resize', fit);
    dialog.remove();
    source.focus({preventScroll: true});
  });

  document.body.append(dialog);
  dialog.showModal();
  fit();
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const picture = e.target.closest?.(PICTURES);
    // A picture inside a link stays a link.
    if (picture && !picture.closest('a')) open(picture);
  });
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.(PICTURES) && !e.target.closest('a')) {
      e.preventDefault();
      open(e.target);
    }
  });
}

// The keyboard reaches a picture too. The button "back" of the browser closes an open picture.
export function onRouteDidUpdate() {
  document.querySelector('dialog.zoom')?.close();
  for (const picture of document.querySelectorAll(PICTURES)) {
    if (picture.closest('a')) continue;
    picture.tabIndex = 0;
    picture.title = texts().enlarge;
  }
}
