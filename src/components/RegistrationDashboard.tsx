import { useState } from 'react';
import { AlertCircle, Check, Sparkles } from 'lucide-react';
import {
  EVENT_INTERESTS,
  isValidInstagramHandle,
  normalizeInstagramHandle,
  VIBE_QUESTIONS,
} from '../lib/matching';
import { registerParticipantAndTryMatch, updateWaitingPreferences } from '../lib/supabaseEventService';
import type {
  CollegePreference,
  Gender,
  GoogleGenderResult,
  ParticipantProfile,
  VibeAnswers,
} from '../types/event';

interface RegistrationDashboardProps {
  uid: string;
  email: string;
  idToken: string;
  dob: string;
  genderResult: GoogleGenderResult | null;
  existingProfile?: ParticipantProfile | null;
  onComplete: (outcome: { matchedImmediately: boolean; score?: number }) => Promise<void>;
}

export function RegistrationDashboard({
  uid,
  email,
  idToken,
  dob,
  genderResult,
  existingProfile,
  onComplete,
}: RegistrationDashboardProps) {
  const isEditing = Boolean(existingProfile);
  const [contactEmail, setContactEmail] = useState(email);

  const [fullName, setFullName] = useState(
    existingProfile?.fullName || genderResult?.displayName || ''
  );
  const [college, setCollege] = useState(existingProfile?.college || '');
  const [gender, setGender] = useState<Gender | ''>(
    existingProfile?.gender || genderResult?.detectedGender || ''
  );
  const [instagramId, setInstagramId] = useState(existingProfile?.instagramId || '@');
  const [collegePreference, setCollegePreference] = useState<CollegePreference>(
    existingProfile?.collegePreference || 'any'
  );
  const [interests, setInterests] = useState<string[]>(
    existingProfile?.interests || ['Indie Concerts', 'Late-Night Chai']
  );
  const [vibeAnswers, setVibeAnswers] = useState<VibeAnswers>(
    existingProfile?.vibeAnswers || {
      music: 'synth_indie',
      pace: 'balcony_talks',
      icebreaker: 'polaroid',
      schedule: 'night_owl',
      talkStyle: 'deep_stories',
    }
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleInterest = (tag: string) => {
    setInterests((prev) => {
      if (prev.includes(tag)) {
        return prev.length > 1 ? prev.filter((item) => item !== tag) : prev;
      }
      if (prev.length >= 6) return prev;
      return [...prev, tag];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2 || fullName.trim().length > 80) {
      setError('Please enter your full name (2 to 80 characters).');
      return;
    }
    if (college.trim().length < 2 || college.trim().length > 120) {
      setError('Please enter your college or campus name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (gender !== 'boy' && gender !== 'girl') {
      setError('Only Boy and Girl participants can register for this event.');
      return;
    }
    const normalizedIg = normalizeInstagramHandle(instagramId);
    if (!isValidInstagramHandle(normalizedIg)) {
      setError('Enter a valid Instagram ID (e.g. @alex.campus).');
      return;
    }
    if (interests.length < 1) {
      setError('Select at least 1 interest tag for compatibility matching.');
      return;
    }

    setSubmitting(true);
    try {
      if (isEditing && existingProfile) {
        await updateWaitingPreferences({
          uid,
          fullName,
          college,
          instagramId: normalizedIg,
          collegePreference,
          interests,
          vibeAnswers,
        });
        await onComplete({ matchedImmediately: false });
        return;
      }

      // The guest session is authenticated in the background. The Edge Function validates it,
      // the date of birth, contact email, per-network attempt limit, and capacity before database writes.
      const outcome = await registerParticipantAndTryMatch({
        uid,
        idToken,
        email: contactEmail.trim(),
        dob,
        ipHash: '',
        fullName,
        college,
        gender,
        genderVerifiedByGoogle: Boolean(genderResult?.verifiedByGoogle),
        instagramId: normalizedIg,
        collegePreference,
        interests,
        vibeAnswers,
      });

      await onComplete(outcome);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not save registration. Please verify your details and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="bg-[#14141C] border border-white/10 rounded-2xl p-6 sm:p-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/10 mb-8">
        <div>
          <p className="text-xs font-medium text-[#E2C799] mb-1">
            {isEditing ? 'Update Waiting Pass' : 'Step 2 · Event Registration & Vibe Quiz'}
          </p>
          <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white">
            {isEditing ? 'Refine your matching preferences' : 'Complete your Freshers Night profile'}
          </h2>
          <p className="text-xs text-[#9C99AD] mt-1.5 font-mono">
            Guest pass · {contactEmail || 'Add a contact email'} · 18+ Eligibility Declared
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Identity & Contact Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label htmlFor="contact-email" className="block text-sm font-medium text-[#E5E3EC] mb-2">
              Contact Email
            </label>
            <input
              id="contact-email"
              type="email"
              required
              maxLength={160}
              autoComplete="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full bg-[#0B0B10] border border-white/15 focus:border-[#FF2E63] rounded-lg px-4 py-3 text-sm text-white outline-none transition-colors"
            />
            <p className="mt-1.5 text-xs text-[#9C99AD]">Email is collected for your event record; it is not used to sign in.</p>
          </div>

          <div>
            <label htmlFor="full-name" className="block text-sm font-medium text-[#E5E3EC] mb-2">
              Full Name
            </label>
            <input
              id="full-name"
              type="text"
              required
              maxLength={80}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Aarav Sharma"
              className="w-full bg-[#0B0B10] border border-white/15 focus:border-[#FF2E63] rounded-lg px-4 py-3 text-sm text-white outline-none transition-colors"
            />
          </div>

          <div>
            <label htmlFor="college-name" className="block text-sm font-medium text-[#E5E3EC] mb-2">
              College / University
            </label>
            <input
              id="college-name"
              type="text"
              required
              maxLength={120}
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              placeholder="e.g. St. Xavier Institute"
              className="w-full bg-[#0B0B10] border border-white/15 focus:border-[#FF2E63] rounded-lg px-4 py-3 text-sm text-white outline-none transition-colors"
            />
          </div>

          <div>
            <label htmlFor="instagram-id" className="block text-sm font-medium text-[#E5E3EC] mb-2">
              Instagram ID (revealed only to your match)
            </label>
            <input
              id="instagram-id"
              type="text"
              required
              maxLength={32}
              value={instagramId}
              onChange={(e) => setInstagramId(e.target.value)}
              onBlur={() => setInstagramId((prev) => normalizeInstagramHandle(prev) || '@')}
              placeholder="@username"
              className="w-full bg-[#0B0B10] border border-white/15 focus:border-[#FF2E63] rounded-lg px-4 py-3 text-sm text-white font-mono outline-none transition-colors"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-[#E5E3EC]">
                Gender (Boys &amp; Girls Only)
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {(['boy', 'girl'] as const).map((g) => {
                const active = gender === g;
                const disabled = isEditing;
                return (
                  <button
                    key={g}
                    type="button"
                    disabled={disabled}
                    aria-pressed={active}
                    onClick={() => setGender(g)}
                    className={`py-3 px-4 rounded-lg border text-sm font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#FF2E63]/15 border-[#FF2E63] text-white'
                        : 'bg-[#0B0B10] border-white/15 text-[#A5A3B3] hover:border-white/30'
                    } ${disabled ? 'opacity-70 cursor-not-allowed' : ''}`}
                  >
                    {g === 'boy' ? 'Boy' : 'Girl'}
                  </button>
                );
              })}
            </div>
            {genderResult && !isEditing && (
              <p className="text-xs text-[#9C99AD] mt-2">{genderResult.note}</p>
            )}
          </div>
        </div>

        {/* College Pairing Preference */}
        <div className="pt-6 border-t border-white/10">
          <h3 className="text-base font-display font-semibold text-white mb-1">
            College Pairing Preference
          </h3>
          <p className="text-xs text-[#9C99AD] mb-4">
            Choose whether our matching engine should pair you within your campus or across partner colleges.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { value: 'any' as const, label: 'Open to Any College', desc: 'Maximum match compatibility' },
              { value: 'same' as const, label: 'Same College Only', desc: 'Pair within your campus' },
              { value: 'cross' as const, label: 'Cross-College Only', desc: 'Meet someone from another campus' },
            ].map((opt) => {
              const active = collegePreference === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCollegePreference(opt.value)}
                  className={`text-left p-4 rounded-xl border transition-colors ${
                    active
                      ? 'bg-[#FF2E63]/12 border-[#FF2E63] text-white'
                      : 'bg-[#0B0B10] border-white/10 text-[#B8B5C4] hover:border-white/25'
                  }`}
                >
                  <div className="text-sm font-semibold">{opt.label}</div>
                  <div className="text-xs text-[#8C899C] mt-1">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interest Tags (up to 6) */}
        <div className="pt-6 border-t border-white/10">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-base font-display font-semibold text-white">
                Interests &amp; Nightlife Vibe
              </h3>
              <p className="text-xs text-[#9C99AD] mt-0.5">
                Pick 1 to 6 interests ({interests.length}/6 selected)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {EVENT_INTERESTS.map((tag) => {
              const selected = interests.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleInterest(tag)}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                    selected
                      ? 'bg-[#FF2E63]/15 border-[#FF2E63] text-white'
                      : 'bg-[#0B0B10] border-white/10 text-[#A5A3B3] hover:border-white/25'
                  }`}
                >
                  <span className="truncate">{tag}</span>
                  {selected && <Check className="w-3.5 h-3.5 text-[#FF2E63] shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* 5-Question Vibe Quiz */}
        <div className="pt-6 border-t border-white/10 space-y-5">
          <div>
            <h3 className="text-base font-display font-semibold text-white">
              Quick Prom Vibe Quiz
            </h3>
            <p className="text-xs text-[#9C99AD] mt-0.5">
              Used by our automated matching algorithm to score compatibility.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {VIBE_QUESTIONS.map((q) => (
              <div key={q.key} className="bg-[#0B0B10] border border-white/10 rounded-xl p-4">
                <p className="text-sm font-medium text-white mb-3">{q.prompt}</p>
                <div className="space-y-2">
                  {q.options.map((opt) => {
                    const active = vibeAnswers[q.key] === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setVibeAnswers((prev) => ({ ...prev, [q.key]: opt.value }))
                        }
                        className={`w-full text-left px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[#FF2E63]/15 border-[#FF2E63] text-white'
                            : 'bg-[#14141C] border-white/10 text-[#A5A3B3] hover:border-white/25'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-4 rounded-xl bg-[#FF2E63]/10 border border-[#FF2E63]/40 text-sm text-[#FF9EB5]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#FF2E63]" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-white/10">
          <span className="text-xs text-[#8C899C]">
            One registration per guest pass · Auto-matches immediately when a fit is ready
          </span>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#FF2E63] hover:bg-[#FB5680] disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            {submitting
              ? 'Verifying & Finding Match...'
              : isEditing
                ? 'Save Updated Preferences'
                : 'Submit & Enter Matching Pool'}
          </button>
        </div>
      </form>
    </section>
  );
}
