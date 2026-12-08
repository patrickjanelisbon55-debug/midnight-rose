import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  LogOut,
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
  signInWithGoogleAndCheckGender,
  signOutUser,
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
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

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

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      setGenderResult(selfDeclaredGenderResult(null));
      await signInWithGoogleAndCheckGender();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Google sign-in failed. Please try again.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setGenderResult(null);
    setEditingWaitingProfile(false);
    setSection('home');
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

  const handlePrimaryCta = () => {
    if (profile) {
      setSection('pass');
    } else {
      setSection('checkin');
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0B10] text-[#F5F3F7] flex flex-col">
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#0B0B10]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setSection('home')}
            className="text-xl font-display font-semibold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-[#FF2E63] transition-colors"
          >
            Midnight Rose
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#B8B5C4]">
            <button
              type="button"
              onClick={() => setSection('home')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                section === 'home' ? 'text-white' : ''
              }`}
            >
              Overview
            </button>
            <a
              href="#how-it-works"
              onClick={() => setSection('home')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <button
              type="button"
              onClick={() => setSection(profile ? 'pass' : 'checkin')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                section === 'checkin' || section === 'pass' ? 'text-white' : ''
              }`}
            >
              {profile ? 'My Pass' : 'Registration'}
            </button>
            {isOrganizer && (
              <button
                type="button"
                onClick={() => setSection('organizer')}
                className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                  section === 'organizer' ? 'text-[#E2C799]' : ''
                }`}
              >
                Organizer
              </button>
            )}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/15 bg-[#14141C] hover:border-white/30 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePrimaryCta}
                className="px-4 py-2 rounded-lg bg-[#FF2E63] hover:bg-[#FB5680] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                Enter Check-In
              </button>
            )}
          </div>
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
                            src={`${import.meta.env.BASE_URL}src/assets/images/midnight_rose_emblem_1796740218185.jpg`}
                            alt="Midnight Rose emblem"
                            referrerPolicy="no-referrer"
                            onError={() => setEmblemImgError(true)}
                            className="w-10 h-10 rounded-lg object-cover border border-white/15"
                          />
                        )}
                        <span className="text-xs font-medium text-[#E2C799] tracking-wide">
                          Campus Gala · 18+ Verified Event
                        </span>
                      </div>

                      <h1 className="text-4xl sm:text-5xl font-display font-semibold text-white leading-[1.1] tracking-tight text-balance max-w-xl">
                        Find your midnight prom match across campus.
                      </h1>

                      <p className="text-base text-[#B8B5C4] mt-5 leading-relaxed max-w-xl">
                        Confirm your 18+ eligibility, sign in with Google, share your vibe quiz,
                        and check your pass for an organizer-run Boy–Girl match announcement.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={handlePrimaryCta}
                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#FF2E63] hover:bg-[#FB5680] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                      >
                        <Sparkles className="w-4 h-4" />
                        {profile ? 'View My Match Pass' : 'Start 18+ Check-In'}
                      </button>

                      {isOrganizer && (
                        <button
                          type="button"
                          onClick={() => setSection('organizer')}
                          className="px-5 py-3.5 rounded-lg border border-white/15 bg-[#0B0B10] hover:border-white/30 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
                        >
                          Open Organizer Console
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="lg:col-span-5 relative min-h-[280px] lg:min-h-[440px]">
                    {!heroImgError ? (
                      <img
                        src={`${import.meta.env.BASE_URL}src/assets/images/hero_neon_prom_1796740218030.jpg`}
                        alt="Students celebrating under electric rose spotlights at Midnight Rose prom"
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
                  Fair, Verified &amp; Private
                </p>
                <h2 className="text-3xl font-display font-semibold text-white text-balance">
                  Built to protect campus attendees from spam and fake accounts.
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="space-y-2.5">
                  <div className="text-xs font-mono text-[#FF2E63]">01.</div>
                  <h3 className="text-lg font-display font-semibold text-white">
                    18+ Age &amp; Consent Gate
                  </h3>
                  <p className="text-sm text-[#A5A3B3] leading-relaxed">
                    Every participant must verify their date of birth is 18 or older and explicitly
                    consent before accessing registration, enforced on both browser and server.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="text-xs font-mono text-[#FF2E63]">02.</div>
                  <h3 className="text-lg font-display font-semibold text-white">
                    Google Gender &amp; IP Guard
                  </h3>
                  <p className="text-sm text-[#A5A3B3] leading-relaxed">
                    Google Sign-In confirms the email account, while gender is self-declared and
                    a server-side rate limiter helps prevent duplicate registrations.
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
            ) : !ageVerified ? (
              <AgeConsentGate
                initialDob={verifiedDob}
                onVerified={(dob) => {
                  setVerifiedDob(dob);
                  setAgeVerified(true);
                }}
              />
            ) : !user || !idToken ? (
              <section className="bg-[#14141C] border border-white/10 rounded-2xl p-8 max-w-xl mx-auto space-y-6">
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-xl bg-[#E2C799]/15 border border-[#E2C799]/30 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5 text-[#E2C799]" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[#E2C799] mb-1">
                      Step 1 Complete · 18+ Verified
                    </p>
                    <h2 className="text-2xl font-display font-semibold text-white">
                        Sign in with Google
                    </h2>
                    <p className="text-sm text-[#A5A3B3] mt-2 leading-relaxed">
                      Google confirms access to your email account. It does not verify gender; you
                      will select Boy or Girl on the next screen.
                    </p>
                  </div>
                </div>

                {authError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#FF2E63]/10 border border-[#FF2E63]/40 text-sm text-[#FF9EB5]"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#FF2E63]" />
                    <span>{authError}</span>
                  </div>
                )}

                <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={handleGoogleSignIn}
                    className="gsi-material-button w-full sm:w-auto"
                  >
                    <div className="gsi-material-button-content-wrapper">
                      <div className="gsi-material-button-icon">
                        <svg viewBox="0 0 48 48" style={{ display: 'block' }}>
                          <path
                            fill="#EA4335"
                            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                          />
                          <path
                            fill="#4285F4"
                            d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                          />
                          <path
                            fill="#34A853"
                            d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                          />
                        </svg>
                      </div>
                      <span>{authBusy ? 'Signing in...' : 'Sign in with Google'}</span>
                    </div>
                  </button>

                  <span className="inline-flex items-center gap-1.5 text-xs text-[#8C899C]">
                    <Lock className="w-3.5 h-3.5" />
                    One account per IP enforced
                  </span>
                </div>
              </section>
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
                  Complete the 18+ gate and sign in with Google to access your match pass.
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
                Loading your Midnight Rose pass...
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
          <span>Midnight Rose · 18+ College Couple Matching Event</span>
          <span>Google Verified · One Registration Per IP · Zero Hidden Costs</span>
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
