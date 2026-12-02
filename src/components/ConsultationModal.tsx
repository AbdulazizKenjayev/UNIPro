import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, X } from 'lucide-react';

interface ConsultationModalProps {
  open: boolean;
  onClose: () => void;
}

interface FormState {
  name: string;
  email: string;
  organization: string;
  practice:
    | 'CRM, ERP, SaaS & AI Agents'
    | 'E-Commerce, Landing & Marketplace'
    | 'SEO, Meta Ads & Google Ads'
    | 'Full-Cycle Custom IT Services';
  notes: string;
}

export function ConsultationModal({ open, onClose }: ConsultationModalProps) {
  const [form, setForm] = useState<FormState>({
    name: '',
    email: '',
    organization: '',
    practice: 'CRM, ERP, SaaS & AI Agents',
    notes: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError('Please enter a valid work email address.');
      return;
    }
    if (!form.organization.trim()) {
      setError('Please enter your company or project name.');
      return;
    }
    setError(null);
    setSubmitted(true);
  };

  const handleResetAndClose = () => {
    setSubmitted(false);
    setError(null);
    setForm({
      name: '',
      email: '',
      organization: '',
      practice: 'CRM, ERP, SaaS & AI Agents',
      notes: '',
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="consultation-dialog-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-blue-200/20 bg-[#071a3e] p-6 text-slate-100 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-blue-200/15 pb-4">
          <div>
            <h2 id="consultation-dialog-title" className="font-display text-xl font-bold text-white">
              Start an IT Project Consultation
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Connect with our 40+ specialist IT team across CRM, ERP, SaaS, AI agents, E-Commerce, SEO, and Ads.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="Close consultation dialog"
            className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-blue-900/60 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {submitted ? (
          <div className="py-8 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-sky-400" aria-hidden="true" />
            <h3 className="mt-4 font-display text-lg font-semibold text-white">
              Project Inquiry Recorded
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Thank you, {form.name}. Our {form.practice} leads will reach out regarding{' '}
              <span className="font-medium text-white">{form.organization}</span> at{' '}
              <span className="font-medium text-sky-300">{form.email}</span>.
            </p>
            <button
              type="button"
              onClick={handleResetAndClose}
              className="mt-6 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-rose-400/40 bg-rose-950/60 px-3.5 py-2.5 text-xs font-medium text-rose-200"
              >
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="consult-name" className="block text-xs font-medium text-slate-300">
                  Full Name
                </label>
                <input
                  id="consult-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Alex Morgan"
                  className="mt-1.5 w-full rounded-lg border border-blue-200/20 bg-[#041028] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="consult-email" className="block text-xs font-medium text-slate-300">
                  Work Email
                </label>
                <input
                  id="consult-email"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="alex@company.com"
                  className="mt-1.5 w-full rounded-lg border border-blue-200/20 bg-[#041028] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="consult-org" className="block text-xs font-medium text-slate-300">
                  Company
                </label>
                <input
                  id="consult-org"
                  type="text"
                  required
                  value={form.organization}
                  onChange={(e) => setForm((f) => ({ ...f, organization: e.target.value }))}
                  placeholder="Venture Commerce LLC"
                  className="mt-1.5 w-full rounded-lg border border-blue-200/20 bg-[#041028] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="consult-practice" className="block text-xs font-medium text-slate-300">
                  IT Service Area
                </label>
                <select
                  id="consult-practice"
                  value={form.practice}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      practice: e.target.value as FormState['practice'],
                    }))
                  }
                  className="mt-1.5 w-full rounded-lg border border-blue-200/20 bg-[#041028] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                >
                  <option value="CRM, ERP, SaaS & AI Agents">CRM, ERP, SaaS &amp; AI Agents</option>
                  <option value="E-Commerce, Landing & Marketplace">E-Commerce, Landing &amp; Marketplace</option>
                  <option value="SEO, Meta Ads & Google Ads">SEO, Meta Ads &amp; Google Ads</option>
                  <option value="Full-Cycle Custom IT Services">Full-Cycle Custom IT Services</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="consult-notes" className="block text-xs font-medium text-slate-300">
                Project Scope (Optional)
              </label>
              <textarea
                id="consult-notes"
                rows={3}
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Tell us about your CRM/ERP, SaaS, AI agent, Marketplace, SEO, or Ads goals..."
                className="mt-1.5 w-full rounded-lg border border-blue-200/20 bg-[#041028] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={handleResetAndClose}
                className="rounded-lg border border-blue-200/20 px-4 py-2 text-xs font-medium text-slate-300 transition-colors hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
              >
                Submit Request
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
