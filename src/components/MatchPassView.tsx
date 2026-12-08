import { useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  HeartHandshake,
  Mail,
  RefreshCw,
} from 'lucide-react';
import type {
  EmailNotificationRecord,
  MatchRecord,
  ParticipantProfile,
} from '../types/event';

interface MatchPassViewProps {
  profile: ParticipantProfile;
  match: MatchRecord | null;
  partner: ParticipantProfile | null;
  notifications: EmailNotificationRecord[];
  email: string;
  onEditPreferences: () => void;
  onRefresh: () => Promise<void>;
}

export function MatchPassView({
  profile,
  match,
  partner,
  notifications,
  email,
  onEditPreferences,
  onRefresh,
}: MatchPassViewProps) {
  const [refreshing, setRefreshing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [cardImgError, setCardImgError] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handleCopyIg = async (handle: string) => {
    try {
      await navigator.clipboard.writeText(handle);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const safeInstagramUrl = (handle: string): string => {
    const clean = handle.replace(/^@+/, '').replace(/[^a-zA-Z0-9._]/g, '');
    return clean ? `https://instagram.com/${clean}` : 'https://instagram.com';
  };

  return (
    <div className="space-y-8">
      {/* Main Pass / Match Reveal */}
      {profile.matchStatus === 'matched' && partner && match ? (
        <section className="bg-[#14141C] border border-[#FF2E63]/40 rounded-2xl overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 relative min-h-[260px] bg-[#0F0F16]">
              {!cardImgError ? (
                <img
                  src="/src/assets/images/match_invitation_card_1796740217469.jpg"
                  alt="Midnight Rose sealed match invitation"
                  referrerPolicy="no-referrer"
                  onError={() => setCardImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-8 bg-gradient-to-br from-[#1A1219] to-[#0B0B10]">
                  <HeartHandshake className="w-12 h-12 text-[#FF2E63]" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B10]/90 via-[#0B0B10]/30 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5">
                <p className="text-xs text-[#E2C799] font-medium mb-1">
                  Match Revealed · Compatibility Score
                </p>
                <div className="text-4xl font-display font-semibold text-white tabular-nums">
                  {match.compatibilityScore}%
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#A5A3B3] mb-2">
                  <span className="text-[#FF2E63] font-semibold">Confirmed Pair</span>
                  <span aria-hidden="true">·</span>
                  <span>{partner.gender === 'boy' ? 'Boy' : 'Girl'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{partner.college}</span>
                </div>

                <h2 className="text-3xl sm:text-4xl font-display font-semibold text-white">
                  Meet {partner.fullName}
                </h2>

                <div className="mt-5 p-4 rounded-xl bg-[#0B0B10] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-xs text-[#9C99AD]">Instagram Handle</div>
                    <div className="text-lg font-mono font-semibold text-white mt-0.5">
                      {partner.instagramId}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyIg(partner.instagramId)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/15 bg-[#14141C] hover:border-white/30 text-xs font-medium text-white transition-colors whitespace-nowrap"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#E2C799]" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy Handle
                        </>
                      )}
                    </button>
                    <a
                      href={safeInstagramUrl(partner.instagramId)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FF2E63] hover:bg-[#FB5680] text-xs font-semibold text-white transition-colors whitespace-nowrap"
                    >
                      Open Instagram
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                <div className="mt-6 space-y-2.5">
                  <h3 className="text-xs font-medium text-[#E2C799]">
                    Why our matching algorithm paired you
                  </h3>
                  <ul className="space-y-1.5 text-sm text-[#D8D5E2]">
                    {match.matchReasons.map((reason) => (
                      <li key={reason} className="flex items-start gap-2">
                        <span className="text-[#FF2E63] mt-0.5">·</span>
                        <span>{reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-[#9C99AD]">
                <span>Partner interests: {partner.interests.join(' · ')}</span>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="bg-[#14141C] border border-white/10 rounded-2xl overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 relative min-h-[240px] bg-[#0F0F16]">
              {!cardImgError ? (
                <img
                  src="/src/assets/images/match_invitation_card_1796740217469.jpg"
                  alt="Sealed Midnight Rose pass awaiting match"
                  referrerPolicy="no-referrer"
                  onError={() => setCardImgError(true)}
                  className="w-full h-full object-cover opacity-80"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-8 bg-[#12121B]" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B10] via-[#0B0B10]/40 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5">
                <p className="text-xs text-[#E2C799] font-medium">Status</p>
                <p className="text-xl font-display font-semibold text-white mt-0.5">
                  In Automated Matching Queue
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#9C99AD] mb-2">
                  <span>{profile.gender === 'boy' ? 'Boy' : 'Girl'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{profile.college}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{profile.instagramId}</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white">
                  Your Midnight Rose Pass is Active
                </h2>
                <p className="text-sm text-[#A5A3B3] mt-3 leading-relaxed">
                  You are checked in as <strong className="text-white">{profile.fullName}</strong>.
                  The organizer runs a compatibility matching wave for waiting Boy &amp; Girl attendees.
                  Your match
                  appears in this pass; email delivery requires a separately configured mail provider.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FF2E63] hover:bg-[#FB5680] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  {refreshing ? 'Checking Match Status...' : 'Check for Match'}
                </button>
                <button
                  type="button"
                  onClick={onEditPreferences}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-white/15 bg-[#0B0B10] hover:border-white/30 text-white text-xs font-medium transition-colors whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Preferences
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Your Registered Profile & Email Notification Receipts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-[#14141C] border border-white/10 rounded-2xl p-6">
          <h3 className="text-lg font-display font-semibold text-white mb-4">
            Your Verified Profile Summary
          </h3>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4 py-2 border-b border-white/10">
              <dt className="text-[#9C99AD]">Attendee</dt>
              <dd className="text-white font-medium text-right">{profile.fullName}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2 border-b border-white/10">
              <dt className="text-[#9C99AD]">Verified Email</dt>
              <dd className="text-white font-mono text-xs text-right">{email}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2 border-b border-white/10">
              <dt className="text-[#9C99AD]">Gender Check</dt>
              <dd className="text-white text-right">
                {profile.gender === 'boy' ? 'Boy' : 'Girl'}{' '}
                <span className="text-xs text-[#E2C799]">
                  ({profile.genderVerifiedByGoogle ? 'Google Verified' : 'Self-Confirmed'})
                </span>
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2 border-b border-white/10">
              <dt className="text-[#9C99AD]">College Preference</dt>
              <dd className="text-white capitalize text-right">
                {profile.collegePreference === 'any'
                  ? 'Open to any college'
                  : profile.collegePreference === 'same'
                    ? 'Same college only'
                    : 'Cross-college only'}
              </dd>
            </div>
            <div className="py-2">
              <dt className="text-[#9C99AD] mb-1.5">Interests</dt>
              <dd className="text-xs text-[#D8D5E2] leading-relaxed">
                {profile.interests.join(' · ')}
              </dd>
            </div>
          </dl>
        </section>

        <section className="bg-[#14141C] border border-white/10 rounded-2xl p-6">
          <div className="flex items-center gap-2.5 mb-4">
            <Mail className="w-4 h-4 text-[#FF2E63]" />
            <h3 className="text-lg font-display font-semibold text-white">
              Match Notifications
            </h3>
          </div>

          {notifications.length === 0 ? (
            <p className="text-sm text-[#9C99AD] leading-relaxed">
              No match notifications yet. New match announcements appear here in the app.
            </p>
          ) : (
            <div className="space-y-3">
              {notifications.map((n) => (
                <div
                  key={n.notifId}
                  className="p-4 rounded-xl bg-[#0B0B10] border border-white/10 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-white truncate">
                      {n.subject}
                    </span>
                    <span className="text-xs font-mono text-[#E2C799] shrink-0">
                      {n.deliveryStatus === 'sent' ? 'Email Sent' : n.deliveryStatus === 'failed' ? 'Email Failed' : 'In-App'}
                    </span>
                  </div>
                  <p className="text-xs text-[#A5A3B3] leading-relaxed">{n.previewText}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
