import { CheckCircle2, X } from 'lucide-react';
import React, { useState } from 'react';
import { submitRemovalRequest } from '../services/validationService';

interface PrivacyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PrivacyModal({ isOpen, onClose }: PrivacyModalProps) {
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError('Enter the email address you want removed.');
      return;
    }
    setSubmitting(true);
    try {
      await submitRemovalRequest(email, note);
      setSubmitted(true);
      setEmail('');
      setNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[86vh] overflow-y-auto bg-[#111114] border border-white/10 rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-white/[0.08]">
          <div>
            <p className="text-xs font-mono text-[#FB923C] mb-1">Privacy &amp; Data Control</p>
            <h2 id="privacy-modal-title" className="text-xl font-semibold text-white">
              How PulsePlay Handles Demo Data
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy dialog"
            className="p-2 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5 text-sm text-[#D4D4D8] leading-relaxed">
          <div className="space-y-2.5 text-xs text-[#A1A1AA]">
            <p>
              <strong className="text-white">No biometric data collected.</strong> All heart-rate
              readings and wearable connections in this demo are simulated in your browser.
            </p>
            <p>
              <strong className="text-white">Anonymous validation metrics.</strong> We record
              anonymous interaction events (demo starts, playback starts, completions, referral host)
              using a temporary session identifier. No names, IP addresses, or Spotify accounts are collected.
            </p>
            <p>
              <strong className="text-white">Feedback &amp; waitlist isolation.</strong> Feedback
              submissions are anonymous unless you separately opt into the beta waitlist. Waitlist
              emails are private to the founder and never sold or shared with third parties.
            </p>
          </div>

          <div className="pt-4 border-t border-white/[0.08]">
            <h3 className="text-sm font-semibold text-white mb-1">
              Request waitlist removal
            </h3>
            <p className="text-xs text-[#A1A1AA] mb-4">
              Submit the email address you used to join the beta waitlist and we will remove it from our records.
            </p>

            {submitted ? (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-200">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                <span>
                  Your removal request has been logged for review by the founder. Thank you.
                </span>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label htmlFor="removal-email" className="block text-xs text-[#D4D4D8] mb-1">
                    Email address
                  </label>
                  <input
                    id="removal-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2 text-sm bg-[#09090B] border border-white/10 rounded-lg text-white placeholder-[#71717A] focus:border-[#F97316] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="removal-note" className="block text-xs text-[#D4D4D8] mb-1">
                    Optional note
                  </label>
                  <textarea
                    id="removal-note"
                    rows={2}
                    maxLength={500}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Any additional details"
                    className="w-full px-3.5 py-2 text-sm bg-[#09090B] border border-white/10 rounded-lg text-white placeholder-[#71717A] focus:border-[#F97316] focus:outline-none"
                  />
                </div>
                {error && <p className="text-xs text-red-400">{error}</p>}
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-white text-[#09090B] hover:bg-[#E4E4E7] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Submit Removal Request'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
