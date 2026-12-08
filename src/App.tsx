import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AgeConsentGate } from './components/AgeConsentGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MatchPassView } from './components/MatchPassView';
import { OrganizerConsole } from './components/OrganizerConsole';
import { RegistrationDashboard } from './components/RegistrationDashboard';
import {
  fetchParticipantPass,
  fetchPublicEventStats,
} from './lib/supabaseEventService';
import {
  ADMIN_EMAIL,
  selfDeclaredGenderResult,
  supabase,
  toAppUser,
  type AppUser,
} from './lib/supabase';
import type {
  EmailNotificationRecord,
  EventStats,
  GoogleGenderResult,
  MatchRecord,
  ParticipantPrivatePII,
  ParticipantProfile,
} from './types/event';

type ActiveSection = 'home' | 'checkin' | 'pass' | 'organizer';

function AppShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AppUser | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);

  const [section, setSection] = useState<ActiveSection>('home');
  const [verifiedDob, setVerifiedDob] = useState<string>('');
  const [ageVerified, setAgeVerified] = useState(false);

  const [genderResult, setGenderResult] = useState<GoogleGenderResult | null>(null);
  const [guestStarting, setGuestStarting] = useState(false);
  const [entryError, setEntryError] = useState<string | null>(null);

  const [stats, setStats] = useState<EventStats>({
    boysCount: 0,
    girlsCount: 0,
    matchesCount: 0,
  });

  const [passLoading, setPassLoading] = useState(false);
  const [profile, setProfile] = useState<ParticipantProfile | null>(null);
  const [privatePii, setPrivatePii] = useState<ParticipantPrivatePII | null>(null);
  const [match, setMatch] = useState<MatchRecord | null>(null);
  const [partner, setPartner] = useState<ParticipantProfile | null>(null);
  const [notifications, setNotifications] = useState<EmailNotificationRecord[]>([]);
  const [editingWaitingProfile, setEditingWaitingProfile] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);
  const [emblemImgError, setEmblemImgError] = useState(false);

  const isOrganizer = Boolean(
    user?.email && user.emailVerified && ADMIN_EMAIL && user.email.toLowerCase() === ADMIN_EMAIL
  );

  const loadStats = useCallback(async () => {
    try {
      const s = await fetchPublicEventStats();
      setStats(s);
    } catch {
      // Non-blocking public counter fallback
    }
  }, []);

  const loadUserPass = useCallback(async (uid: string) => {
    setPassLoading(true);
    try {
      const data = await fetchParticipantPass(uid);
      setProfile(data.profile);
      setPrivatePii(data.privatePii);
      setMatch(data.match);
      setPartner(data.partner);
      setNotifications(data.notifications);
      if (data.profile) {
        setAgeVerified(true);
        if (data.privatePii?.dob) setVerifiedDob(data.privatePii.dob);
      }
    } finally {
      setPassLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
    const refreshVisibleStats = () => {
      if (document.visibilityState === 'visible') void loadStats();
    };
    const statsInterval = window.setInterval(refreshVisibleStats, 30_000);
    document.addEventListener('visibilitychange', refreshVisibleStats);
    window.addEventListener('focus', refreshVisibleStats);
    return () => {
      window.clearInterval(statsInterval);
      document.removeEventListener('visibilitychange', refreshVisibleStats);
      window.removeEventListener('focus', refreshVisibleStats);
    };
  }, [loadStats]);

  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ? toAppUser(session.user, session.access_token) : null;
      setUser(nextUser);
      if (!nextUser) {
        setIdToken(null); setProfile(null); setPrivatePii(null); setMatch(null); setPartner(null); setNotifications([]);
        setAuthReady(true);
        return;
      }
      window.setTimeout(async () => {
        try {
          setIdToken(await nextUser.getIdToken());
          await loadUserPass(nextUser.uid);
        } catch { setIdToken(null); }
        setGenderResult(selfDeclaredGenderResult(session?.user.user_metadata?.full_name ?? null));
        setAuthReady(true);
      }, 0);
    });
    return () => authListener.subscription.unsubscribe();
  }, [loadUserPass]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  };

  const handleStartRegistration = async () => {
    setEntryError(null);
    setSection('checkin');
    if (user) return;

    setGuestStarting(true);
    setAuthReady(false);
    try {
      const { error } = await supabase.auth.signInAnonymously();
      if (error) throw error;
    } catch {
      setEntryError('Could not start registration. Please try again shortly.');
      setSection('home');
      setAuthReady(true);
    } finally {
      setGuestStarting(false);
    }
  };

  const handleRegistrationComplete = async (outcome: {
    matchedImmediately: boolean;
    score?: number;
  }) => {
    if (user) {
      await loadUserPass(user.uid);
    }
    await loadStats();
    setEditingWaitingProfile(false);
    setSection('pass');
    if (outcome.matchedImmediately) {
      showToast(`Match found (${outcome.score}% compatibility)! Open your pass for the announcement.`);
    } else {
      showToast('Registration saved. You are waiting for the next organizer matching wave.');
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0B10] text-[#F5F3F7] flex flex-col">
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#0B0B10]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="text-xl font-display font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
            Freshers Night
          </span>

          <button
            type="button"
            onClick={handleStartRegistration}
            disabled={guestStarting}
            className="px-4 py-2 rounded-lg bg-[#FF2E63] hover:bg-[#FB5680] disabled:opacity-60 text-xs font-semibold text-white transition-colors whitespace-nowrap"
          >
            {guestStarting ? 'Starting…' : 'Enter'}
          </button>
        </div>
      </header>

      {/* Non-blocking feedback toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-40 max-w-sm bg-[#14141C] border border-[#FF2E63]/50 rounded-xl px-4 py-3 shadow-2xl flex items-center gap-3 text-sm text-white">
          <CheckCircle2 className="w-4 h-4 text-[#FF2E63] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <main className="flex-1">
        {section === 'home' && (
          <>
            {/* Editorial Hero Section */}
            <section className="max-w-6xl mx-auto px-6 pt-10 pb-14">
              <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#14141C]">
                <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                  <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-between gap-8 relative z-10">
                    <div>
                      <div className="flex items-center gap-3 mb-5">
                        {!emblemImgError && (
                          <img
                            src={`${import.meta.env.BASE_URL}src/assets/images/freshers_night_emblem.jpg`}
                            alt="Freshers Night emblem"
                            referrerPolicy="no-referrer"
                            onError={() => setEmblemImgError(true)}
                            className="w-10 h-10 rounded-lg object-cover border border-white/15"
                          />
                        )}
                        <span className="text-xs font-medium text-[#E2C799] tracking-wide">
                          Campus Gala · 18+ Eligibility
                        </span>
                      </div>

                      <h1 className="text-4xl sm:text-5xl font-display font-semibold text-white leading-[1.1] tracking-tight text-balance max-w-xl">
                        Find your midnight prom match across campus.
                      </h1>

                      <p className="text-base text-[#B8B5C4] mt-5 leading-relaxed max-w-xl">
                        Meet your campus match at Freshers Night. Enter as a guest, confirm your age,
                        and fill in your matching details. Keep this browser to return to your pass.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={handleStartRegistration}
                        disabled={guestStarting}
                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#FF2E63] hover:bg-[#FB5680] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
                      >
                        <Sparkles className="w-4 h-4" />
                        {guestStarting ? 'Starting…' : 'Enter and Fill Details'}
                      </button>
                      <span className="text-xs text-[#9C99AD]">Guest pass stays in this browser.</span>
                    </div>
                    {entryError && <p role="alert" className="text-sm text-[#FF9EB5]">{entryError}</p>}
                  </div>

                  <div className="lg:col-span-5 relative min-h-[280px] lg:min-h-[440px]">
                    {!heroImgError ? (
                      <img
                        src={`${import.meta.env.BASE_URL}src/assets/images/hero_neon_prom_1796740218030.jpg`}
                        alt="Students celebrating at Freshers Night under electric rose spotlights"
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgError(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#23101B] via-[#14141C] to-[#0B0B10]" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-r from-[#14141C] via-[#14141C]/20 to-transparent lg:block hidden" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B10]/80 via-transparent to-transparent" />
                  </div>
                </div>
              </div>

              {/* Full-width Live Event Counters Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
                <div className="p-5 rounded-xl bg-[#14141C] border border-white/10 flex items-center justify-between">
                  <span className="text-sm text-[#9C99AD]">Registered Boys</span>
                  <span className="text-2xl font-mono font-semibold text-white tabular-nums">
                    {stats.boysCount}
                  </span>
                </div>
                <div className="p-5 rounded-xl bg-[#14141C] border border-white/10 flex items-center justify-between">
                  <span className="text-sm text-[#9C99AD]">Registered Girls</span>
                  <span className="text-2xl font-mono font-semibold text-white tabular-nums">
                    {stats.girlsCount}
                  </span>
                </div>
                <div className="p-5 rounded-xl bg-[#14141C] border border-white/10 flex items-center justify-between">
                  <span className="text-sm text-[#9C99AD]">Matched Couples</span>
                  <span className="text-2xl font-mono font-semibold text-[#FF2E63] tabular-nums">
                    {stats.matchesCount}
                  </span>
                </div>
              </div>
            </section>

            {/* Editorial Process Section */}
            <section id="how-it-works" className="max-w-6xl mx-auto px-6 py-12 border-t border-white/10">
              <div className="max-w-xl mb-10">
                <p className="text-xs font-medium text-[#E2C799] mb-2">
                  Age-Gated, Account-Scoped &amp; Private
                </p>
                <h2 className="text-3xl font-display font-semibold text-white text-balance">
                  Built to protect campus attendees from spam and fake accounts.
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="space-y-2.5">
                  <div className="text-xs font-mono text-[#FF2E63]">01.</div>
                  <h3 className="text-lg font-display font-semibold text-white">
                    18+ Eligibility &amp; Consent Gate
                  </h3>
                  <p className="text-sm text-[#A5A3B3] leading-relaxed">
                    Every participant must declare a date of birth showing they are 18 or older and
                    explicitly consent. The browser and server both check the submitted date.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="text-xs font-mono text-[#FF2E63]">02.</div>
                  <h3 className="text-lg font-display font-semibold text-white">
                    Account &amp; IP Guard
                  </h3>
                  <p className="text-sm text-[#A5A3B3] leading-relaxed">
                    Entering creates a temporary guest pass without a login screen. Gender and contact
                    email are self-declared; server-side checks limit duplicate registrations.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="text-xs font-mono text-[#FF2E63]">03.</div>
                  <h3 className="text-lg font-display font-semibold text-white">
                    Compatibility Match &amp; In-App Notice
                  </h3>
                  <p className="text-sm text-[#A5A3B3] leading-relaxed">
                    Our pairing engine weighs shared interests, 5 vibe quiz answers, and campus
                    preferences, then posts match notices in both passes and unlocks Instagram handles.
                  </p>
                </div>
              </div>
            </section>
          </>
        )}

        {section === 'checkin' && (
          <div className="max-w-4xl mx-auto px-6 py-10 space-y-8">
            {!authReady ? (
              <div className="p-10 rounded-2xl bg-[#14141C] border border-white/10 text-center text-sm text-[#A5A3B3]">
                Initializing secure session...
              </div>
            ) : !user || !idToken ? (
              <div className="p-10 rounded-2xl bg-[#14141C] border border-white/10 text-center text-sm text-[#A5A3B3]">
                Starting your guest pass…
              </div>
            ) : !ageVerified ? (
              <AgeConsentGate
                initialDob={verifiedDob}
                onVerified={(dob) => {
                  setVerifiedDob(dob);
                  setAgeVerified(true);
                }}
              />
            ) : passLoading ? (
              <div className="p-10 rounded-2xl bg-[#14141C] border border-white/10 text-center text-sm text-[#A5A3B3]">
                Checking existing registration...
              </div>
            ) : profile && !editingWaitingProfile ? (
              <MatchPassView
                profile={profile}
                match={match}
                partner={partner}
                notifications={notifications}
                email={privatePii?.email || user.email || ''}
                onEditPreferences={() => setEditingWaitingProfile(true)}
                onRefresh={() => loadUserPass(user.uid)}
              />
            ) : (
              <RegistrationDashboard
                uid={user.uid}
                email={user.email || ''}
                idToken={idToken}
                dob={verifiedDob}
                genderResult={genderResult}
                existingProfile={editingWaitingProfile ? profile : null}
                onComplete={handleRegistrationComplete}
              />
            )}
          </div>
        )}

        {section === 'pass' && (
          <div className="max-w-5xl mx-auto px-6 py-10">
            {!user ? (
              <div className="p-8 rounded-2xl bg-[#14141C] border border-white/10 text-center space-y-4 max-w-lg mx-auto">
                <h2 className="text-2xl font-display font-semibold text-white">
                  Sign in to view your pass
                </h2>
                <p className="text-sm text-[#A5A3B3]">
                  Start as a guest to create a Freshers Night pass in this browser.
                </p>
                <button
                  type="button"
                  onClick={() => setSection('checkin')}
                  className="px-5 py-2.5 rounded-lg bg-[#FF2E63] hover:bg-[#FB5680] text-sm font-semibold text-white transition-colors"
                >
                  Go to Check-In
                </button>
              </div>
            ) : passLoading ? (
              <div className="p-10 rounded-2xl bg-[#14141C] border border-white/10 text-center text-sm text-[#A5A3B3]">
                Loading your Freshers Night pass...
              </div>
            ) : !profile ? (
              <div className="p-8 rounded-2xl bg-[#14141C] border border-white/10 text-center space-y-4 max-w-lg mx-auto">
                <h2 className="text-2xl font-display font-semibold text-white">
                  No active pass found
                </h2>
                <p className="text-sm text-[#A5A3B3]">
                  You have signed in as {user.email}, but have not completed event registration yet.
                </p>
                <button
                  type="button"
                  onClick={() => setSection('checkin')}
                  className="px-5 py-2.5 rounded-lg bg-[#FF2E63] hover:bg-[#FB5680] text-sm font-semibold text-white transition-colors"
                >
                  Complete Registration
                </button>
              </div>
            ) : editingWaitingProfile && idToken ? (
              <RegistrationDashboard
                uid={user.uid}
                email={privatePii?.email || user.email || ''}
                idToken={idToken}
                dob={verifiedDob || privatePii?.dob || '2000-01-01'}
                genderResult={genderResult}
                existingProfile={profile}
                onComplete={handleRegistrationComplete}
              />
            ) : (
              <MatchPassView
                profile={profile}
                match={match}
                partner={partner}
                notifications={notifications}
                email={privatePii?.email || user.email || ''}
                onEditPreferences={() => setEditingWaitingProfile(true)}
                onRefresh={() => loadUserPass(user.uid)}
              />
            )}
          </div>
        )}

        {section === 'organizer' && (
          <div className="max-w-6xl mx-auto px-6 py-10">
            {isOrganizer && user && idToken ? (
              <OrganizerConsole
                onStatsChanged={loadStats}
              />
            ) : (
              <div className="p-8 rounded-2xl bg-[#14141C] border border-white/10 text-center max-w-lg mx-auto space-y-3">
                <h2 className="text-xl font-display font-semibold text-white">
                  Organizer Access Required
                </h2>
                <p className="text-sm text-[#A5A3B3]">
                  Only the verified event organizer account can open the matching console.
                </p>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="border-t border-white/10 py-8 mt-12">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#8C899C]">
          <span>Freshers Night · 18+ College Couple Matching Event</span>
          <span>Private Match Pass · 2,000 Participant Limit · No Email Provider</span>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
