/**
 * Client-side enquiry controller with inline validation, tactile discipline pills,
 * blur-masked Copy Email feedback, and deterministic enquiry brief confirmation.
 */
export class ContactForm {
  private formEl: HTMLFormElement | null;
  private successEl: HTMLElement | null;
  private refEl: HTMLElement | null;
  private mailtoBackupEl: HTMLAnchorElement | null;
  private resetBtn: HTMLButtonElement | null;
  private copyEmailBtn: HTMLButtonElement | null;
  private copyEmailLabel: HTMLElement | null;
  private errorEl: HTMLElement | null;
  private disciplineInput: HTMLInputElement | null;
  private pillButtons: HTMLButtonElement[];

  private readonly CONTACT_EMAIL = 'innovate@enkho.example.com';

  constructor() {
    this.formEl = document.getElementById('enkho-enquiry-form') as HTMLFormElement | null;
    this.successEl = document.getElementById('enquiry-success-panel');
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
    // 1. Discipline selector pills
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

    // 2. One-click copy email with blur-masked crossfade
    this.copyEmailBtn?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(this.CONTACT_EMAIL);
      } catch {
        // Ignore clipboard errors in restricted contexts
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

    // 3. Form submission
    this.formEl?.addEventListener('submit', (e) => {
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

      // Deterministic reference code
      const code = `ENK-${String(Math.floor(1000 + (Date.now() % 9000)))}`;
      if (this.refEl) this.refEl.textContent = code;

      // Pre-fill mailto backup link so the customer can also dispatch via their mail client
      if (this.mailtoBackupEl) {
        const subject = encodeURIComponent(`[${code}] Enquiry: ${discipline} — ${company || name}`);
        const body = encodeURIComponent(
          `Reference: ${code}\nName: ${name}\nEmail: ${email}\nCompany: ${company || '—'}\nDiscipline: ${discipline}\n\nProject Brief:\n${message}`
        );
        this.mailtoBackupEl.href = `mailto:${this.CONTACT_EMAIL}?subject=${subject}&body=${body}`;
      }

      this.formEl.hidden = true;
      if (this.successEl) {
        this.successEl.hidden = false;
        this.successEl.focus({ preventScroll: true });
      }
    });

    // 4. Send another enquiry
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
