/**
 * Client-side enquiry controller with inline validation, tactile discipline pills,
 * blur-masked Copy Email feedback, and live POST /api/enquiry dispatch (Resend + Supabase)
 * with graceful mailto fallback in local Vite/Astro dev.
 */
export class ContactForm {
  private formEl: HTMLFormElement | null;
  private submitBtn: HTMLButtonElement | null;
  private submitLabel: HTMLElement | null;
  private successEl: HTMLElement | null;
  private successTitleEl: HTMLElement | null;
  private successCopyEl: HTMLElement | null;
  private refEl: HTMLElement | null;
  private mailtoBackupEl: HTMLAnchorElement | null;
  private resetBtn: HTMLButtonElement | null;
  private copyEmailBtn: HTMLButtonElement | null;
  private copyEmailLabel: HTMLElement | null;
  private errorEl: HTMLElement | null;
  private disciplineInput: HTMLInputElement | null;
  private pillButtons: HTMLButtonElement[];

  private readonly CONTACT_EMAIL = 'lwazizvenyika@gmail.com';

  constructor() {
    this.formEl = document.getElementById('enkho-enquiry-form') as HTMLFormElement | null;
    this.submitBtn = this.formEl?.querySelector<HTMLButtonElement>('button[type="submit"]') ?? null;
    this.submitLabel = this.submitBtn?.querySelector('span') ?? null;
    this.successEl = document.getElementById('enquiry-success-panel');
    this.successTitleEl = document.getElementById('enquiry-success-title');
    this.successCopyEl = document.getElementById('enquiry-success-copy');
    this.refEl = document.getElementById('enquiry-ref-code');
    this.mailtoBackupEl = document.getElementById('enquiry-mailto-link') as HTMLAnchorElement | null;
    this.resetBtn = document.getElementById('enquiry-reset-btn') as HTMLButtonElement | null;
    this.copyEmailBtn = document.getElementById('copy-email-btn') as HTMLButtonElement | null;
    this.copyEmailLabel = document.getElementById('copy-email-label');
    this.errorEl = document.getElementById('enquiry-error-msg');
    this.disciplineInput = document.getElementById('enquiry-discipline') as HTMLInputElement | null;
    this.pillButtons = Array.from(
      document.querySelectorAll<HTMLButtonElement>('[data-enquiry-pill]')
    );

    if (!this.formEl) return;
    this.bindEvents();
  }

  private bindEvents(): void {
    this.pillButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const value = btn.dataset.enquiryPill || '';
        if (this.disciplineInput) this.disciplineInput.value = value;
        this.pillButtons.forEach((b) => {
          const active = b === btn;
          b.dataset.active = String(active);
          b.setAttribute('aria-pressed', String(active));
        });
      });
    });

    this.copyEmailBtn?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(this.CONTACT_EMAIL);
      } catch {
        // Ignore clipboard restrictions
      }
      if (this.copyEmailLabel) {
        this.copyEmailLabel.classList.add('is-transitioning');
        setTimeout(() => {
          if (this.copyEmailLabel) {
            this.copyEmailLabel.textContent = 'Copied';
            this.copyEmailLabel.classList.remove('is-transitioning');
          }
        }, 90);
        setTimeout(() => {
          if (this.copyEmailLabel) {
            this.copyEmailLabel.classList.add('is-transitioning');
            setTimeout(() => {
              if (this.copyEmailLabel) {
                this.copyEmailLabel.textContent = 'Copy';
                this.copyEmailLabel.classList.remove('is-transitioning');
              }
            }, 90);
          }
        }, 2200);
      }
    });

    this.formEl?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!this.formEl) return;

      const data = new FormData(this.formEl);
      const name = String(data.get('name') || '').trim();
      const email = String(data.get('email') || '').trim();
      const company = String(data.get('company') || '').trim();
      const discipline = String(data.get('discipline') || 'Edge-Native Websites & Web Apps').trim();
      const message = String(data.get('message') || '').trim();

      if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 10) {
        if (this.errorEl) {
          this.errorEl.textContent =
            'Please enter your name, a valid email address, and a brief project summary (10+ characters).';
          this.errorEl.hidden = false;
        }
        return;
      }

      if (this.errorEl) this.errorEl.hidden = true;
      if (this.submitBtn) this.submitBtn.disabled = true;
      if (this.submitLabel) this.submitLabel.textContent = 'Sending…';

      let reference = `ENK-${String(Math.floor(1000 + (Date.now() % 9000)))}`;
      let deliveredLive = false;

      try {
        const res = await fetch('/api/enquiry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, company, discipline, message }),
        });

        if (res.ok) {
          const json = (await res.json()) as { ok?: boolean; reference?: string };
          if (json.ok && json.reference) {
            reference = json.reference;
            deliveredLive = true;
          }
        }
      } catch {
        deliveredLive = false;
      } finally {
        if (this.submitBtn) this.submitBtn.disabled = false;
        if (this.submitLabel) this.submitLabel.textContent = 'Send Enquiry';
      }

      if (this.refEl) this.refEl.textContent = reference;

      if (this.mailtoBackupEl) {
        const subject = encodeURIComponent(`[${reference}] Enquiry: ${discipline} — ${company || name}`);
        const body = encodeURIComponent(
          `Reference: ${reference}\nName: ${name}\nEmail: ${email}\nCompany: ${company || '—'}\nDiscipline: ${discipline}\n\nProject Brief:\n${message}`
        );
        this.mailtoBackupEl.href = `mailto:${this.CONTACT_EMAIL}?subject=${subject}&body=${body}`;
      }

      if (this.successTitleEl) {
        this.successTitleEl.textContent = deliveredLive
          ? 'Enquiry received.'
          : 'Your enquiry is ready to dispatch.';
      }
      if (this.successCopyEl) {
        this.successCopyEl.textContent = deliveredLive
          ? 'We have logged your project brief and notified our engineering desk. Expect a reply within one business day.'
          : 'Click below to send your structured brief directly from your email client, or reset to edit your details.';
      }

      this.formEl.hidden = true;
      if (this.successEl) {
        this.successEl.hidden = false;
        this.successEl.focus({ preventScroll: true });
      }
    });

    this.resetBtn?.addEventListener('click', () => {
      if (!this.formEl || !this.successEl) return;
      this.formEl.reset();
      this.successEl.hidden = true;
      this.formEl.hidden = false;
      const firstInput = this.formEl.querySelector<HTMLInputElement>('input[name="name"]');
      firstInput?.focus();
    });
  }
}
