// mail.js: what we know about the big four mail providers. Anything else gets no button and a plain inbox card.
// Links and brand colours are inferred, not checked (see spec.md, Pending decisions).
const G = ['Gmail', 'Open Gmail', 'https://mail.google.com/', '#EA4335'];
const O = ['Outlook', 'Open Outlook', 'https://outlook.live.com/mail/', '#0078D4'];
const Y = ['Yahoo Mail', 'Open Yahoo Mail', 'https://mail.yahoo.com/', '#6001D2'];
const I = ['iCloud Mail', 'Open iCloud Mail', 'https://www.icloud.com/mail', '#3693F3'];
const PROVIDERS = { 'gmail.com': G, 'outlook.com': O, 'hotmail.com': O, 'live.com': O, 'yahoo.com': Y, 'yahoo.in': Y, 'icloud.com': I, 'me.com': I };
function lookup(email) {
  const e = String(email || ''), at = e.lastIndexOf('@');
  return at < 0 ? null : PROVIDERS[e.slice(at + 1).toLowerCase()] || null;
}
export const mailLink = email => { const p = lookup(email); return p ? { label: p[1], href: p[2] } : null; };
export const mailProvider = email => { const p = lookup(email); return p ? { name: p[0], color: p[3] } : null; };
