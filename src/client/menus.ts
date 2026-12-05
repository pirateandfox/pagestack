// Small drop-down menus in the top bar (the gear, the person's own menu): click to open, click
// anywhere else or press Escape to close.
const menus = [...document.querySelectorAll<HTMLElement>('[data-menu]')];

function close(except?: HTMLElement) {
  for (const m of menus) {
    if (m === except) continue;
    m.querySelector<HTMLElement>('.ps-menu__panel')!.hidden = true;
    m.querySelector('button')!.setAttribute('aria-expanded', 'false');
  }
}

for (const m of menus) {
  const button = m.querySelector('button')!;
  const panel = m.querySelector<HTMLElement>('.ps-menu__panel')!;
  button.addEventListener('click', () => {
    close(m);
    panel.hidden = !panel.hidden;
    button.setAttribute('aria-expanded', String(!panel.hidden));
  });
}
document.addEventListener('click', (e) => { if (!menus.some((m) => m.contains(e.target as Node))) close(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

export {};
