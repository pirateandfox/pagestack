import { describe, expect, it } from 'vitest';
import { FormError, nextPath, parseForm, readBody, submissionEmail } from '../src/core/forms';

const url = new URL('https://site.example/api/pagestack/form');

describe('form submissions', () => {
  it('takes the visitor\'s fields and leaves the form\'s own out', () => {
    const f = parseForm({ _form: 'Contact', _page: '/contact/', _labels: '{"name":"Your name"}', name: 'Ann', email: 'ann@example.com', message: 'Hi\nthere', 'cf-turnstile-response': 'tok', 'Bad Key': 'x' }, url);
    expect(f).toMatchObject({ bot: false, kind: 'form', name: 'Contact', page: 'https://site.example/contact/', replyTo: 'ann@example.com', turnstile: 'tok' });
    expect(f.fields).toEqual({ name: 'Ann', email: 'ann@example.com', message: 'Hi\nthere' });
    expect(f.labels).toEqual({ name: 'Your name' });
  });

  it('pretends to accept a bot that filled the honeypot, and keeps nothing', () => {
    expect(parseForm({ website_url: 'http://spam', name: 'x' }, url)).toMatchObject({ bot: true, fields: {} });
  });

  it('refuses what a person would get told about', () => {
    expect(() => parseForm({ name: '' }, url)).toThrow(FormError);
    expect(() => parseForm({ email: 'not-an-email' }, url)).toThrow(/valid email/);
    expect(() => parseForm({ _kind: 'newsletter', name: 'Ann' }, url)).toThrow(/email address/);
    expect(() => parseForm({ _t: String(Date.now()), name: 'Ann' }, url)).toThrow(/quick/);
  });

  it('never points the visitor or the page link at another site', () => {
    expect(parseForm({ _page: 'https://evil.example/x', name: 'a' }, url).page).toBe('https://site.example/');
    expect(nextPath('//evil.example')).toBe('/thanks/');
    expect(nextPath('/merci/')).toBe('/merci/');
  });

  it('reads urlencoded, multipart and JSON bodies', async () => {
    const r = (body: BodyInit, type?: string) => new Request(url, { method: 'POST', body, headers: type ? { 'content-type': type } : {} });
    expect(await readBody(r('a=1&b=2&b=3', 'application/x-www-form-urlencoded'))).toEqual({ a: '1', b: '2, 3' });
    expect(await readBody(r(JSON.stringify({ a: 1 }), 'application/json'))).toEqual({ a: '1' });
    const fd = new FormData(); fd.set('a', 'x');
    expect(await readBody(new Request(url, { method: 'POST', body: fd }))).toEqual({ a: 'x' });
  });

  it('writes an email that escapes what visitors typed', () => {
    const m = submissionEmail('Bakery', { name: 'Contact', page: 'https://site.example/', fields: { name: '<b>Ann</b>' }, labels: {} });
    expect(m.subject).toBe('Contact: Bakery website');
    expect(m.html).toContain('&lt;b&gt;Ann&lt;/b&gt;');
    expect(m.text).toContain('<b>Ann</b>');
  });
});
