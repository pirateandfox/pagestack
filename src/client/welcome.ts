// The card on /edit after setup: optional PageStack news, then it goes away for good.
const card = document.getElementById('ps-welcome');
if (card) {
  const done = document.getElementById('ps-welcome-done') as HTMLButtonElement;
  const out = document.getElementById('ps-welcome-status')!;
  done.addEventListener('click', async () => {
    done.disabled = true;
    const optIn = (document.getElementById('ps-welcome-optin') as HTMLInputElement).checked;
    const email = (document.getElementById('ps-welcome-email') as HTMLInputElement).value.trim();
    if (optIn) {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { out.textContent = 'Enter an email address, or untick the box.'; done.disabled = false; return; }
      try {
        const res = await fetch(card.dataset.subscribe!, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }) });
        if (!res.ok) throw new Error(String(res.status));
      } catch { out.textContent = 'Could not sign you up just now. You can do it any time at pagestack.dev.'; }
    }
    await fetch('/api/editor/settings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ welcomed: true }) }).catch(() => {});
    card.remove();
  });
}
