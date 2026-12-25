// Contents list: open beside the text on wide screens, and mark the section being read.
const toc = document.querySelector('.toc');
if (toc) {
  const narrow = matchMedia('(max-width: 1160px)');
  narrow.addEventListener('change', () => { toc.open = !narrow.matches; });
  toc.addEventListener('click', e => { if (narrow.matches && e.target.closest('a')) toc.open = false; });

  const links = [...toc.querySelectorAll('a')];
  const sections = links.map(a => document.querySelector(a.hash));
  let current = -1, queued = false;
  const mark = () => {
    queued = false;
    const end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    const now = end ? sections.length - 1 : Math.max(0, sections.findLastIndex(s => s.getBoundingClientRect().top < 180));
    if (now === current) return;
    links[current]?.removeAttribute('aria-current');
    links[current = now].setAttribute('aria-current', 'true');
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(mark); } }, { passive: true });
  mark();
}

// Shortcuts: the page is written in the Arrows style. Other styles are worked out from data-keys.
const tools = document.querySelector('.tools');
if (tools) {
  const caps = {
    ctrl: ['⌃', 'Control'], alt: ['⌥', 'Option'], shift: ['⇧', 'Shift'], cmd: ['⌘', 'Command'], space: ['Space', 'Space'],
    left: ['←', 'Left Arrow'], right: ['→', 'Right Arrow'], up: ['↑', 'Up Arrow'], down: ['↓', 'Down Arrow'],
    '[': ['[', 'Left Bracket'], ']': [']', 'Right Bracket'], "'": ["'", 'Apostrophe'], '1-9': ['1–9', '1 to 9'],
  };
  const styles = {
    arrows: [['ctrl', 'alt'], 'Control and Option, with the arrow keys.'],
    vim: [['ctrl', 'alt'], 'Control and Option, with H J K L.'],
    option: [['alt'], 'Option alone. It takes over word jumps and special characters.'],
    'command-option': [['alt', 'cmd'], 'Option and Command, with the arrow keys.'],
  };
  const order = ['ctrl', 'alt', 'shift', 'cmd'];
  const also = { control: 'ctrl ⌃', option: 'alt opt ⌥', command: 'cmd ⌘', shift: '⇧', tab: '⇥', left: '←', right: '→', up: '↑', down: '↓', bracket: '[ ]', backslash: '\\', apostrophe: "' quote" };
  const query = document.querySelector('#q'), hint = document.querySelector('.hint'), none = document.querySelector('.none');
  const groups = [...document.querySelectorAll('.group')], rows = [...document.querySelectorAll('.rows > div')];
  let style = 'arrows';

  const draw = () => {
    for (const el of document.querySelectorAll('[data-keys]')) {
      const [key, ...mods] = el.dataset.keys.split(' ').reverse();
      const chord = [...styles[style][0], ...mods].sort((a, b) => order.indexOf(a) - order.indexOf(b));
      chord.push(style === 'vim' && el.dataset.vim || key);
      const names = chord.map(k => caps[k] || [k.toUpperCase(), k.toUpperCase()]);
      el.setAttribute('aria-label', names.map(n => n[1]).join(' '));
      el.replaceChildren(...names.map(n => Object.assign(document.createElement('kbd'), { textContent: n[0] })));
    }
  };

  // A single character has to be a whole key or word. Anything longer matches the start of a word.
  const terms = row => {
    const text = [row.closest('.group').querySelector('h2'), ...row.children].map(n => n.textContent).join(' ').toLowerCase();
    const keys = [...row.querySelectorAll('.keys')].flatMap(k => k.getAttribute('aria-label').toLowerCase().split(' '));
    return [...text.split(/[^a-z0-9]+/), ...keys.flatMap(k => [k, ...(also[k] || '').split(' ')]), ...(keys.includes('to') ? '2345678' : '')];
  };
  const filter = () => {
    const words = query.value.toLowerCase().replace(/[⌃⌥⇧⌘⇥←→↑↓]/g, ' $& ').split(/[\s+,]+/).filter(Boolean);
    let found = 0;
    for (const row of rows) {
      const list = terms(row);
      const hit = words.every(w => list.some(t => w.length > 1 ? t.startsWith(w) : t === w));
      row.hidden = !hit;
      if (hit) found++;
    }
    for (const g of groups) g.hidden = !g.querySelector('.rows > div:not([hidden])');
    none.hidden = found > 0;
    hint.textContent = !words.length ? styles[style][1] : found === 1 ? '1 match' : `${found} matches`;
  };

  const pick = () => { style = tools.elements.style.value; draw(); filter(); };
  tools.addEventListener('change', e => { if (e.target.name === 'style') pick(); });
  tools.addEventListener('submit', e => e.preventDefault());
  query.addEventListener('input', filter);
  none.querySelector('button').addEventListener('click', () => { query.value = ''; filter(); query.focus(); });
  tools.hidden = false;
  pick();   // the browser may have kept an earlier choice
}
