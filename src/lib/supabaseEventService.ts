import type { CollegePreference, EmailNotificationRecord, EventStats, Gender, MatchRecord, ParticipantPrivatePII, ParticipantProfile, VibeAnswers } from '../types/event';
import { supabase } from './supabase';

function profile(row: any): ParticipantProfile {
  return {
    uid: row.user_id, fullName: row.full_name, college: row.college,
    collegeNormalized: row.college_normalized, gender: row.gender,
    genderVerifiedByGoogle: false, instagramId: row.instagram_id,
    collegePreference: row.college_preference, interests: row.interests,
    vibeAnswers: row.vibe_answers, matchStatus: row.match_status,
    matchedWithUid: row.matched_with ?? '', matchId: row.match_id ?? '',
    isDemo: false, createdAt: row.created_at, updatedAt: row.updated_at,
  };
}

function match(row: any): MatchRecord {
  return { matchId: row.id, boyUid: row.boy_uid, girlUid: row.girl_uid,
    compatibilityScore: row.compatibility_score, matchReasons: row.match_reasons,
    createdByUid: row.created_by, createdAt: row.created_at };
}

function notification(row: any): EmailNotificationRecord {
  return { notifId: row.id, matchId: row.match_id, recipientUid: row.recipient_uid,
    subject: row.subject, previewText: row.preview_text,
    deliveryStatus: row.delivery_status === 'sent' ? 'sent' : row.delivery_status === 'failed' ? 'failed' : 'in_app',
    createdByUid: row.recipient_uid, createdAt: row.created_at };
}

async function loadAllRows(fetchPage: (from: number, to: number) => PromiseLike<{ data: any[] | null; error: any }>) {
  const rows: any[] = [];
  const pageSize = 1000;
  for (let from = 0; from < 10000; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) throw error;
    const page = data ?? [];
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return rows;
}

export async function fetchPublicEventStats(): Promise<EventStats> {
  const { data, error } = await supabase.rpc('get_event_stats');
  if (error) throw error;
  return data as EventStats;
}

export async function fetchParticipantPass(uid: string) {
  const { data: row, error } = await supabase.from('participants').select('*').eq('user_id', uid).maybeSingle();
  if (error) throw error;
  if (!row) return { profile: null, privatePii: null, match: null, partner: null, notifications: [] };
  const own = profile(row);
  const [{ data: pii, error: piiError }, { data: ns, error: nError }] = await Promise.all([
    supabase.from('participant_private').select('user_id,email,dob,age_verified_18_plus,consent_accepted_at,created_at').eq('user_id', uid).maybeSingle(),
    supabase.from('notifications').select('*').eq('recipient_uid', uid).order('created_at', { ascending: false }).limit(20),
  ]);
  if (piiError) throw piiError;
  if (nError) throw nError;
  let matched: MatchRecord | null = null;
  let partner: ParticipantProfile | null = null;
  if (row.match_id && row.matched_with) {
    const [{ data: m, error: mError }, { data: p, error: pError }] = await Promise.all([
      supabase.from('matches').select('*').eq('id', row.match_id).maybeSingle(),
      supabase.from('participants').select('*').eq('user_id', row.matched_with).maybeSingle(),
    ]);
    if (mError) throw mError;
    if (pError) throw pError;
    if (m) matched = match(m);
    if (p) partner = profile(p);
  }
  const privatePii: ParticipantPrivatePII | null = pii ? {
    uid: pii.user_id, email: pii.email, dob: pii.dob,
    ageVerified18Plus: pii.age_verified_18_plus,
    consentAcceptedAt: pii.consent_accepted_at, createdAt: pii.created_at,
    ipHash: '',
  } : null;
  return { profile: own, privatePii: privatePii as ParticipantPrivatePII | null, match: matched,
    partner, notifications: (ns ?? []).map(notification) };
}

export async function registerParticipantAndTryMatch(params: {
  uid: string; idToken: string; email: string; dob: string; ipHash: string;
  fullName: string; college: string; gender: Gender; genderVerifiedByGoogle: boolean;
  instagramId: string; collegePreference: CollegePreference; interests: string[];
  vibeAnswers: VibeAnswers;
}) {
  const { data, error } = await supabase.functions.invoke('register-participant', {
    body: { dob: params.dob, consentAccepted: true, email: params.email.trim(), fullName: params.fullName.trim(),
      college: params.college.trim(), gender: params.gender, instagramId: params.instagramId,
      collegePreference: params.collegePreference, interests: params.interests.slice(0, 8),
      vibeAnswers: params.vibeAnswers },
  });
  if (error) throw new Error(error.message || 'Registration failed. Check the Supabase Edge Function deployment.');
  return { matchedImmediately: false, matchId: data?.matchId };
}

export async function updateWaitingPreferences(params: {
  uid: string; fullName: string; college: string; instagramId: string;
  collegePreference: CollegePreference; interests: string[]; vibeAnswers: VibeAnswers;
}) {
  const normalized = params.college.trim().toLowerCase().replace(/\s+/g, ' ');
  const { error } = await supabase.from('participants').update({
    full_name: params.fullName.trim(), college: params.college.trim(), college_normalized: normalized,
    instagram_id: params.instagramId, college_preference: params.collegePreference,
    interests: params.interests.slice(0, 8), vibe_answers: params.vibeAnswers, updated_at: new Date().toISOString(),
  }).eq('user_id', params.uid).eq('match_status', 'waiting');
  if (error) throw error;
}

export async function fetchAdminDashboardData() {
  const [participants, matches, notifications, privateRows, ipRows] = await Promise.all([
    loadAllRows((from, to) => supabase.from('participants').select('*').order('created_at').range(from, to)),
    loadAllRows((from, to) => supabase.from('matches').select('*').order('created_at', { ascending: false }).range(from, to)),
    loadAllRows((from, to) => supabase.from('notifications').select('*').order('created_at', { ascending: false }).range(from, to)),
    loadAllRows((from, to) => supabase.from('participant_private').select('user_id,email').range(from, to)),
    loadAllRows((from, to) => supabase.from('ip_claims').select('user_id,ip_hash').range(from, to)),
  ]);
  return {
    participants: participants.map(profile), matches: matches.map(match),
    notifications: notifications.map(notification),
    emailsByUid: new Map(privateRows.map((item) => [item.user_id, item.email])),
    ipHashesByUid: new Map(ipRows.map((item) => [item.user_id, item.ip_hash])),
  };
}

export async function runOrganizerBatchMatching() {
  const { data, error } = await supabase.rpc('run_organizer_matching');
  if (error) throw error;
  return { pairsCreated: Number(data ?? 0) };
}

export async function clearOrganizerIpClaim(ipHash: string) {
  const { error } = await supabase.rpc('clear_organizer_ip_claim', { p_ip_hash: ipHash });
  if (error) throw error;
}
