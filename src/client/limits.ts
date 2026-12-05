// Watches the editor's own requests for Cloudflare's free-plan limits (see core/limits.ts) and
// shows one plain banner instead of a bare error.
import { FREE_PLAN_HELP, FREE_PLAN_MESSAGE, hitFreePlanLimit } from '../core/limits';

const w = window as unknown as { __psLimits?: boolean };
if (!w.__psLimits) {
  w.__psLimits = true;
  const original = window.fetch.bind(window);
  let shown = false;
  const banner = () => {
    if (shown) return;
    shown = true;
    const bar = document.createElement('div');
    bar.className = 'ps-limit';
    bar.setAttribute('role', 'alert');
    const text = document.createElement('span'); text.textContent = FREE_PLAN_MESSAGE + ' ';
    const link = document.createElement('a'); link.href = FREE_PLAN_HELP; link.target = '_blank'; link.rel = 'noopener'; link.textContent = 'What to do';
    const close = document.createElement('button'); close.type = 'button'; close.textContent = '×'; close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => { bar.remove(); shown = false; });
    bar.append(text, link, close);
    document.body.prepend(bar);
  };
  window.fetch = async (input, init) => {
    const res = await original(input, init);
    if (res.status >= 500) {
      const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.href);
      if (url.origin === location.origin) {
        try { if (hitFreePlanLimit(await res.clone().text())) banner(); } catch { /* ignore */ }
      }
    }
    return res;
  };
}
export {};
