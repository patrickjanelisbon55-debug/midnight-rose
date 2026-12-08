import { useEffect, useState } from 'react';
import {
  Mail,
  Play,
  RefreshCw,
  ShieldAlert,
  Users,
} from 'lucide-react';
import {
  clearOrganizerIpClaim,
  fetchAdminDashboardData,
  runOrganizerBatchMatching,
} from '../lib/supabaseEventService';
import type {
  EmailNotificationRecord,
  MatchRecord,
  ParticipantProfile,
} from '../types/event';

interface OrganizerConsoleProps {
  onStatsChanged: () => Promise<void>;
}

export function OrganizerConsole({
  onStatsChanged,
}: OrganizerConsoleProps) {
  const [participants, setParticipants] = useState<ParticipantProfile[]>([]);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [notifications, setNotifications] = useState<EmailNotificationRecord[]>([]);
  const [emailsByUid, setEmailsByUid] = useState<Map<string, string>>(new Map());
  const [ipHashesByUid, setIpHashesByUid] = useState<Map<string, string>>(new Map());

  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [filterGender, setFilterGender] = useState<'all' | 'boy' | 'girl'>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'waiting' | 'matched'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await fetchAdminDashboardData();
      setParticipants(data.participants);
      setMatches(data.matches);
      setNotifications(data.notifications);
      setEmailsByUid(data.emailsByUid);
      setIpHashesByUid(data.ipHashesByUid);
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Failed to load organizer console.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleRunMatching = async () => {
    setActionBusy('match');
    setBanner(null);
    try {
      const res = await runOrganizerBatchMatching();
      await loadData();
      await onStatsChanged();
      setBanner(
        res.pairsCreated > 0
          ? `Automated matching completed: ${res.pairsCreated} new couple(s) paired and notifications triggered.`
          : 'No compatible waiting Boy-Girl pairs found right now.'
      );
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Matching batch failed.');
    } finally {
      setActionBusy(null);
    }
  };

  const handleReleaseIp = async (ipHash: string) => {
    setActionBusy(ipHash);
    try {
      await clearOrganizerIpClaim(ipHash);
      await loadData();
      setBanner('IP claim released for campus NAT exception.');
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Failed to release IP claim.');
    } finally {
      setActionBusy(null);
    }
  };

  const boysWaiting = participants.filter(
    (p) => p.gender === 'boy' && p.matchStatus === 'waiting'
  ).length;
  const girlsWaiting = participants.filter(
    (p) => p.gender === 'girl' && p.matchStatus === 'waiting'
  ).length;

  const filteredParticipants = participants.filter((p) => {
    if (filterGender !== 'all' && p.gender !== filterGender) return false;
    if (filterStatus !== 'all' && p.matchStatus !== filterStatus) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        p.fullName.toLowerCase().includes(q) ||
        p.college.toLowerCase().includes(q) ||
        p.instagramId.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const participantMap = new Map(participants.map((p) => [p.uid, p]));

  return (
    <div className="space-y-8">
      <section className="bg-[#14141C] border border-white/10 rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-white/10">
          <div>
            <p className="text-xs font-medium text-[#E2C799] mb-1">
              Organizer Console · Event Controls
            </p>
            <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white">
              Matching Wave &amp; Notification Center
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleRunMatching}
              disabled={actionBusy !== null}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#FF2E63] hover:bg-[#FB5680] disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              {actionBusy === 'match' ? 'Running Algorithm...' : 'Run Matching Wave'}
            </button>

            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              aria-label="Refresh console data"
              className="p-2.5 rounded-lg border border-white/15 bg-[#0B0B10] hover:border-white/30 text-white transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {banner && (
          <div className="mt-5 p-3.5 rounded-xl bg-[#0B0B10] border border-[#E2C799]/40 text-xs text-[#E2C799]">
            {banner}
          </div>
        )}

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          <div className="p-4 rounded-xl bg-[#0B0B10] border border-white/10">
            <div className="text-xs text-[#9C99AD]">Boys Waiting</div>
            <div className="text-2xl font-mono font-semibold text-white tabular-nums mt-1">
              {boysWaiting}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[#0B0B10] border border-white/10">
            <div className="text-xs text-[#9C99AD]">Girls Waiting</div>
            <div className="text-2xl font-mono font-semibold text-white tabular-nums mt-1">
              {girlsWaiting}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[#0B0B10] border border-white/10">
            <div className="text-xs text-[#9C99AD]">Matched Couples</div>
            <div className="text-2xl font-mono font-semibold text-[#FF2E63] tabular-nums mt-1">
              {matches.length}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[#0B0B10] border border-white/10">
            <div className="text-xs text-[#9C99AD]">Notification Logs</div>
            <div className="text-2xl font-mono font-semibold text-[#E2C799] tabular-nums mt-1">
              {notifications.length}
            </div>
          </div>
        </div>
      </section>

      {/* Participants Table */}
      <section className="bg-[#14141C] border border-white/10 rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#FF2E63]" />
            <h3 className="text-lg font-display font-semibold text-white">
              Registered Attendees ({filteredParticipants.length})
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search name, college, IG..."
              className="bg-[#0B0B10] border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white outline-none focus:border-[#FF2E63]"
            />
            <div className="flex items-center gap-1 p-1 bg-[#0B0B10] rounded-lg border border-white/10">
              {(['all', 'boy', 'girl'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setFilterGender(g)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    filterGender === g
                      ? 'bg-[#FF2E63] text-white'
                      : 'text-[#9C99AD] hover:text-white'
                  }`}
                >
                  {g === 'all' ? 'All' : g === 'boy' ? 'Boys' : 'Girls'}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#0B0B10] rounded-lg border border-white/10">
              {(['all', 'waiting', 'matched'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    filterStatus === st
                      ? 'bg-white/15 text-white'
                      : 'text-[#9C99AD] hover:text-white'
                  }`}
                >
                  {st === 'all' ? 'Any Status' : st === 'waiting' ? 'Waiting' : 'Matched'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-[#9C99AD]">Loading event pool...</div>
        ) : filteredParticipants.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#9C99AD]">
            No attendees match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[#9C99AD]">
                  <th className="py-3 pr-4 font-medium">Name</th>
                  <th className="py-3 pr-4 font-medium">Gender</th>
                  <th className="py-3 pr-4 font-medium">College</th>
                  <th className="py-3 pr-4 font-medium">Instagram</th>
                  <th className="py-3 pr-4 font-medium">Verified Email</th>
                  <th className="py-3 pr-4 font-medium">Status</th>
                  <th className="py-3 font-medium text-right">IP Guard</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredParticipants.map((p) => {
                  const ipHash = ipHashesByUid.get(p.uid);
                  return (
                    <tr key={p.uid} className="hover:bg-white/[0.02]">
                      <td className="py-3 pr-4 font-medium text-white">
                        {p.fullName}
                        {p.isDemo && (
                          <span className="ml-2 text-[11px] text-[#E2C799]">Sample</span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-[#D8D5E2]">
                        {p.gender === 'boy' ? 'Boy' : 'Girl'}
                        {p.genderVerifiedByGoogle ? ' · Google' : ''}
                      </td>
                      <td className="py-3 pr-4 text-[#D8D5E2]">{p.college}</td>
                      <td className="py-3 pr-4 font-mono text-[#D8D5E2]">{p.instagramId}</td>
                      <td className="py-3 pr-4 font-mono text-[#9C99AD]">
                        {emailsByUid.get(p.uid) || '—'}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={
                            p.matchStatus === 'matched' ? 'text-[#FF2E63] font-medium' : 'text-[#E2C799]'
                          }
                        >
                          {p.matchStatus === 'matched' ? 'Matched' : 'Waiting'}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        {ipHash && !p.isDemo ? (
                          <button
                            type="button"
                            onClick={() => handleReleaseIp(ipHash)}
                            disabled={actionBusy === ipHash}
                            className="inline-flex items-center gap-1 text-[11px] text-[#9C99AD] hover:text-white transition-colors"
                            title="Release IP lock for shared campus Wi-Fi exception"
                          >
                            <ShieldAlert className="w-3 h-3" />
                            Release IP
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#6F6C80]">Locked</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Matches & Email Dispatch Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-[#14141C] border border-white/10 rounded-2xl p-6">
          <h3 className="text-lg font-display font-semibold text-white mb-4">
            Confirmed Couple Matches ({matches.length})
          </h3>
          {matches.length === 0 ? (
            <p className="text-sm text-[#9C99AD]">
              No matches generated yet. Click Run Matching Wave above when boys and girls are waiting.
            </p>
          ) : (
            <div className="space-y-3">
              {matches.map((m) => {
                const boy = participantMap.get(m.boyUid);
                const girl = participantMap.get(m.girlUid);
                return (
                  <div
                    key={m.matchId}
                    className="p-4 rounded-xl bg-[#0B0B10] border border-white/10 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white">
                        {boy?.fullName || m.boyUid} &amp; {girl?.fullName || m.girlUid}
                      </span>
                      <span className="text-xs font-mono text-[#FF2E63] tabular-nums">
                        {m.compatibilityScore}% fit
                      </span>
                    </div>
                    <p className="text-xs text-[#9C99AD]">
                      {boy?.instagramId} · {girl?.instagramId}
                    </p>
                    <p className="text-xs text-[#D8D5E2]">{m.matchReasons.join(' · ')}</p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="bg-[#14141C] border border-white/10 rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Mail className="w-4 h-4 text-[#E2C799]" />
            <h3 className="text-lg font-display font-semibold text-white">
              Match Notification Log
            </h3>
          </div>
          {notifications.length === 0 ? (
            <p className="text-sm text-[#9C99AD]">
              In-app match notices will appear here after a matching wave. Email delivery is not configured.
            </p>
          ) : (
            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              {notifications.map((n) => (
                <div
                  key={n.notifId}
                  className="p-3.5 rounded-xl bg-[#0B0B10] border border-white/10 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-white truncate">{n.subject}</span>
                    <span className="text-[11px] font-mono text-[#E2C799] shrink-0">
                      {n.deliveryStatus}
                    </span>
                  </div>
                  <p className="text-xs text-[#9C99AD]">{n.previewText}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
