import { useState } from 'react';
import { ShieldCheck, Calendar, CheckSquare, Square, AlertCircle } from 'lucide-react';
import { calculateAgeYears } from '../lib/matching';

interface AgeConsentGateProps {
  initialDob: string;
  onVerified: (dob: string, age: number) => void;
}

export function AgeConsentGate({ initialDob, onVerified }: AgeConsentGateProps) {
  const [dob, setDob] = useState(initialDob);
  const [consentAge, setConsentAge] = useState(false);
  const [consentShareIg, setConsentShareIg] = useState(false);
  const [consentConduct, setConsentConduct] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const computedAge = dob ? calculateAgeYears(dob) : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const age = calculateAgeYears(dob);
    if (age === null || age > 99) {
      setErrorMessage('Please enter a valid date of birth.');
      return;
    }
    if (age < 18) {
      setErrorMessage(
        'Entry restricted: You must be at least 18 years old to register for Midnight Rose.'
      );
      return;
    }
    if (!consentAge || !consentShareIg || !consentConduct) {
      setErrorMessage('Please accept all three mandatory 18+ and event consent declarations.');
      return;
    }

    onVerified(dob, age);
  };

  return (
    <section className="bg-[#14141C] border border-white/10 rounded-2xl p-6 sm:p-8 max-w-2xl mx-auto">
      <div className="flex items-start gap-4 mb-6">
        <div className="w-11 h-11 rounded-xl bg-[#FF2E63]/15 border border-[#FF2E63]/30 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5 text-[#FF2E63]" />
        </div>
        <div>
          <p className="text-xs font-medium text-[#E2C799] tracking-wide mb-1">
            Mandatory Gate · 18+ Verification
          </p>
          <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white">
            Confirm your age &amp; event consent
          </h2>
          <p className="text-sm text-[#A5A3B3] mt-2 leading-relaxed">
            Midnight Rose is strictly an 18+ campus event. Verify your date of birth and accept the
            privacy &amp; conduct terms before accessing Google sign-in and the registration dashboard.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label
            htmlFor="dob-input"
            className="block text-sm font-medium text-[#E5E3EC] mb-2"
          >
            Date of Birth
          </label>
          <div className="relative">
            <Calendar className="w-4 h-4 text-[#8C899C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="dob-input"
              type="date"
              required
              value={dob}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(e) => {
                setDob(e.target.value);
                setErrorMessage(null);
              }}
              className="w-full bg-[#0B0B10] border border-white/15 focus:border-[#FF2E63] rounded-lg pl-10 pr-4 py-3 text-sm text-white font-mono tabular-nums outline-none transition-colors"
            />
          </div>
          {computedAge !== null && (
            <p
              className={`mt-2 text-xs font-mono tabular-nums ${
                computedAge >= 18 ? 'text-[#E2C799]' : 'text-[#FF4D6D]'
              }`}
            >
              Verified age today: {computedAge} years old{' '}
              {computedAge >= 18 ? '(Eligible 18+)' : '(Under 18 — ineligible)'}
            </p>
          )}
        </div>

        <div className="space-y-3 pt-2 border-t border-white/10">
          <p className="text-xs font-medium text-[#A5A3B3]">
            Required Consent Declarations
          </p>

          <button
            type="button"
            onClick={() => setConsentAge((prev) => !prev)}
            aria-pressed={consentAge}
            className="w-full text-left flex items-start gap-3 p-3.5 rounded-xl bg-[#0B0B10] border border-white/10 hover:border-white/20 transition-colors"
          >
            {consentAge ? (
              <CheckSquare className="w-5 h-5 text-[#FF2E63] shrink-0 mt-0.5" />
            ) : (
              <Square className="w-5 h-5 text-[#6F6C80] shrink-0 mt-0.5" />
            )}
            <span className="text-sm text-[#D8D5E2] leading-relaxed">
              I confirm I am at least 18 years of age and eligible to participate as a Boy or Girl
              college event attendee.
            </span>
          </button>

          <button
            type="button"
            onClick={() => setConsentShareIg((prev) => !prev)}
            aria-pressed={consentShareIg}
            className="w-full text-left flex items-start gap-3 p-3.5 rounded-xl bg-[#0B0B10] border border-white/10 hover:border-white/20 transition-colors"
          >
            {consentShareIg ? (
              <CheckSquare className="w-5 h-5 text-[#FF2E63] shrink-0 mt-0.5" />
            ) : (
              <Square className="w-5 h-5 text-[#6F6C80] shrink-0 mt-0.5" />
            )}
            <span className="text-sm text-[#D8D5E2] leading-relaxed">
              I consent to sharing my Name, College, and Instagram ID exclusively with my automated
              match partner and receiving a match notification email.
            </span>
          </button>

          <button
            type="button"
            onClick={() => setConsentConduct((prev) => !prev)}
            aria-pressed={consentConduct}
            className="w-full text-left flex items-start gap-3 p-3.5 rounded-xl bg-[#0B0B10] border border-white/10 hover:border-white/20 transition-colors"
          >
            {consentConduct ? (
              <CheckSquare className="w-5 h-5 text-[#FF2E63] shrink-0 mt-0.5" />
            ) : (
              <Square className="w-5 h-5 text-[#6F6C80] shrink-0 mt-0.5" />
            )}
            <span className="text-sm text-[#D8D5E2] leading-relaxed">
              I agree to the one-account-per-IP rule and the campus anti-harassment code of conduct.
            </span>
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#FF2E63]/10 border border-[#FF2E63]/40 text-sm text-[#FF9EB5]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#FF2E63]" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-4 pt-2">
          <span className="text-xs text-[#8C899C]">
            Checked on client &amp; server
          </span>
          <button
            type="submit"
            className="px-6 py-3 rounded-lg bg-[#FF2E63] hover:bg-[#FB5680] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            Continue to Verification
          </button>
        </div>
      </form>
    </section>
  );
}
