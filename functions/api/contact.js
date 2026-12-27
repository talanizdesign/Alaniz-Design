// Cloudflare Pages Function: receives the contact form and emails it to Teresa through Resend.
// Set these in Cloudflare (Pages project → Settings → Variables and secrets):
//   RESEND_API_KEY  (secret)  API key from resend.com
//   CONTACT_FROM              "Alaniz Design <form@alanizdesign.com>"  (domain verified in Resend)
//   CONTACT_TO                "hello@alanizdesign.com"  (forwarded to Gmail by Cloudflare Email Routing)
const TOPICS = { startups: 'AI-native startup', product: 'Product project', emotion: 'Emotion' };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export async function onRequestPost({ request, env }) {
  let d;
  try { d = await request.json(); } catch { return json({ ok: false, error: 'bad_request' }, 400); }
  if (d.website) return json({ ok: true });                       // honeypot: quietly ignore bots
  const name = String(d.name || '').trim().slice(0, 120);
  const email = String(d.email || '').trim().slice(0, 200);
  const message = String(d.message || '').trim().slice(0, 5000);
  if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, error: 'invalid' }, 422);
  if (!env.RESEND_API_KEY || !env.CONTACT_FROM || !env.CONTACT_TO) return json({ ok: false, error: 'not_configured' }, 500);

  const topic = TOPICS[d.topic] || 'General';
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.CONTACT_FROM,
      to: [env.CONTACT_TO],
      reply_to: email,
      subject: `${topic} · ${name}`,
      text: `${message}\n\n${name}\n${email}\nTopic: ${topic}`,
      html: `<p style="font-size:16px;line-height:1.5;white-space:pre-wrap">${esc(message)}</p><p>${esc(name)}<br><a href="mailto:${esc(email)}">${esc(email)}</a><br>Topic: ${esc(topic)}</p>`,
    }),
  });
  return r.ok ? json({ ok: true }) : json({ ok: false, error: 'send_failed' }, 502);
}
