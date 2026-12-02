export interface Env {
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  RESEND_API_KEY: string;
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  ENQUIRY_TO_EMAIL?: string;
}

interface EnquiryPayload {
  name?: string;
  email?: string;
  company?: string;
  discipline?: string;
  message?: string;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/enquiry' && request.method === 'POST') {
      let body: EnquiryPayload;
      try {
        body = (await request.json()) as EnquiryPayload;
      } catch {
        return json({ ok: false, error: 'Invalid JSON payload' }, 400);
      }

      const name = String(body.name || '').trim().slice(0, 120);
      const email = String(body.email || '').trim().slice(0, 160);
      const company = String(body.company || '').trim().slice(0, 120);
      const discipline = String(body.discipline || 'General Enquiry').trim().slice(0, 120);
      const message = String(body.message || '').trim().slice(0, 4000);

      if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 10) {
        return json(
          {
            ok: false,
            error: 'Please provide your name, a valid email, and a project summary (10+ characters).',
          },
          400
        );
      }

      const reference = `ENK-${String(Math.floor(1000 + (Date.now() % 9000)))}`;
      let dbSaved = false;
      let emailSent = false;

      // 1. Persist enquiry in Supabase (non-blocking if table isn't created yet)
      if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
        const baseUrl = env.SUPABASE_URL.startsWith('http')
          ? env.SUPABASE_URL
          : `https://${env.SUPABASE_URL}.supabase.co`;
        try {
          const sbRes = await fetch(`${baseUrl}/rest/v1/enquiries`, {
            method: 'POST',
            headers: {
              apikey: env.SUPABASE_SERVICE_ROLE_KEY,
              Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
              'Content-Type': 'application/json',
              Prefer: 'return=minimal',
            },
            body: JSON.stringify({
              reference,
              name,
              email,
              company: company || null,
              discipline,
              message,
            }),
          });
          dbSaved = sbRes.ok;
        } catch {
          dbSaved = false;
        }
      }

      // 2. Dispatch notification email via Resend
      if (env.RESEND_API_KEY) {
        const toEmail = env.ENQUIRY_TO_EMAIL || 'lwazizvenyika@gmail.com';
        try {
          const resendRes = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${env.RESEND_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: 'ENKHO Innovations <onboarding@resend.dev>',
              to: [toEmail],
              reply_to: email,
              subject: `[${reference}] ${discipline} — ${company || name}`,
              html: `
                <div style="font-family:Inter,system-ui,sans-serif;background:#050D1F;color:#F4F7FB;padding:24px;border-radius:12px;">
                  <p style="color:#C6FF2E;font-family:monospace;font-size:12px;margin:0 0 8px;">ENKHO INNOVATIONS // NEW ENQUIRY (${reference})</p>
                  <h2 style="margin:0 0 16px;font-size:20px;">${escapeHtml(discipline)}</h2>
                  <p style="margin:4px 0;"><strong>Name:</strong> ${escapeHtml(name)}</p>
                  <p style="margin:4px 0;"><strong>Email:</strong> ${escapeHtml(email)}</p>
                  <p style="margin:4px 0;"><strong>Company:</strong> ${escapeHtml(company || '—')}</p>
                  <hr style="border:none;border-top:1px solid #1D3253;margin:16px 0;" />
                  <p style="white-space:pre-wrap;line-height:1.6;margin:0;">${escapeHtml(message)}</p>
                </div>
              `,
            }),
          });
          emailSent = resendRes.ok;
        } catch {
          emailSent = false;
        }
      }

      if (!emailSent && !dbSaved) {
        return json(
          { ok: false, error: 'Unable to dispatch enquiry right now. Please email us directly.' },
          502
        );
      }

      return json({ ok: true, reference, emailSent, dbSaved });
    }

    return env.ASSETS.fetch(request);
  },
};
