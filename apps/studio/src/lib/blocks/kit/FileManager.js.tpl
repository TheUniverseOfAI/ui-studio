import { h, uid } from '../lib/dom.js';

const size = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

/** Files in one place: drop them or pick them, watch each upload, and remove what you do not need. The upload is a stand-in; send each file to your storage instead. */
export function FileManager({ heading = 'Files', accept = '.pdf,.png,.jpg,.csv', maxMb = '10' } = {}) {
  const id = uid('files');
  let items = [
    { id: 'f1', name: 'Brand guide.pdf', size: 2400000, progress: 100 },
    { id: 'f2', name: 'Price list.csv', size: 18000, progress: 100 },
  ];
  let timer = 0;
  const status = h('p', { class: 'ui-sr-only', role: 'status' });
  const list = h('ul', { class: 'ui-rows' });
  const input = h('input', { class: 'ui-sr-only', type: 'file', multiple: true, accept, 'aria-label': 'Choose files', 'aria-describedby': `${id}-hint`, tabindex: '-1', onchange: (e) => add(e.target.files) });
  const zone = h('div', { class: 'ui-dropzone' }, h('p', {}, 'Drop files here, or'), h('button', { type: 'button', class: 'ui-btn ui-btn-outline', onclick: () => input.click() }, 'Choose files'), h('p', { class: 'ui-hint', id: `${id}-hint` }, `${accept.replace(/\./g, '').toUpperCase().split(',').join(', ')}, up to ${maxMb} MB each`), input);
  zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('ui-dropzone-over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('ui-dropzone-over'));
  zone.addEventListener('drop', (e) => { e.preventDefault(); zone.classList.remove('ui-dropzone-over'); add(e.dataTransfer.files); });
  function add(files) {
    if (!files) return;
    const limit = (Number(maxMb) || 10) * 1e6;
    const next = [...files].map((f, n) => ({ id: `${Date.now()}-${n}`, name: f.name, size: f.size, progress: 0, error: f.size > limit ? `Larger than ${maxMb} MB` : undefined }));
    items = [...next, ...items];
    status.textContent = `${next.length} ${next.length === 1 ? 'file' : 'files'} added.`;
    render();
    tick();
  }
  function tick() {
    clearInterval(timer);
    timer = setInterval(() => {
      let busy = false;
      items.forEach((i) => { if (i.progress < 100 && !i.error) { i.progress = Math.min(100, i.progress + 25); busy = true; } });
      render();
      if (!busy) clearInterval(timer);
    }, 300);
  }
  function render() {
    list.replaceChildren(...items.map((i) => h('li', { class: 'ui-row' }, h('span', { class: 'ui-file' }, h('strong', {}, i.name), h('span', { class: 'ui-muted' }, `${size(i.size)} · ${i.error ?? (i.progress < 100 ? `Uploading ${i.progress}%` : 'Uploaded')}`), i.progress < 100 && !i.error ? h('progress', { max: 100, value: i.progress, 'aria-label': `Uploading ${i.name}` }) : null), h('button', { type: 'button', class: 'ui-btn ui-btn-outline ui-btn-sm', onclick: () => { items = items.filter((x) => x !== i); status.textContent = `${i.name} removed.`; render(); } }, 'Remove', h('span', { class: 'ui-sr-only' }, ` ${i.name}`)))));
  }
  render();
  return h('section', { class: 'ui-section' }, h('div', { class: 'ui-container ui-narrow' }, h('h2', { class: 'ui-section-title' }, heading), zone, status, list));
}
