import type {
  CollegePreference,
  MatchPoolEntry,
  VibeAnswers,
} from '../types/event';

export const EVENT_INTERESTS = [
  'Indie Concerts',
  'Late-Night Chai',
  'Film & Cinema',
  'Dance Floor',
  'Photography',
  'Tech & Hackathons',
  'Books & Poetry',
  'Campus Sports',
  'Vinyl & Lo-Fi',
  'Street Food',
  'Theatre & Improv',
  'Gaming',
] as const;

export interface VibeQuestion {
  key: keyof VibeAnswers;
  prompt: string;
  options: { value: string; label: string }[];
}

export const VIBE_QUESTIONS: VibeQuestion[] = [
  {
    key: 'music',
    prompt: 'Prom floor soundtrack?',
    options: [
      { value: 'synth_indie', label: 'Indie & Synth-Pop' },
      { value: 'bolly_throwbacks', label: 'Bollywood & Throwbacks' },
      { value: 'rnb_slow', label: 'R&B & Slow Jams' },
      { value: 'house_edm', label: 'House & High-Energy EDM' },
    ],
  },
  {
    key: 'pace',
    prompt: 'Ideal night pacing?',
    options: [
      { value: 'front_row', label: 'Non-stop dance floor' },
      { value: 'balcony_talks', label: 'Half dancing, half balcony talks' },
      { value: 'chill_lounge', label: 'Photo booth & cozy corner chats' },
    ],
  },
  {
    key: 'icebreaker',
    prompt: 'Best first-meet icebreaker?',
    options: [
      { value: 'coffee_walk', label: 'Midnight coffee & campus walk' },
      { value: 'song_dedication', label: 'Swap our top 3 songs' },
      { value: 'polaroid', label: 'Instant Polaroid challenge' },
    ],
  },
  {
    key: 'schedule',
    prompt: 'Campus clock rhythm?',
    options: [
      { value: 'night_owl', label: '2 AM library & late-night snack owl' },
      { value: 'balanced', label: 'Balanced day & evening' },
      { value: 'early_bird', label: '8 AM lecture survivor' },
    ],
  },
  {
    key: 'talkStyle',
    prompt: 'Conversation sweet spot?',
    options: [
      { value: 'deep_stories', label: 'Deep life & dream stories' },
      { value: 'banter_memes', label: 'Quick wit, jokes & memes' },
      { value: 'shared_projects', label: 'Creative ideas & adventures' },
    ],
  },
];

export function normalizeCollegeName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeInstagramHandle(raw: string): string {
  const cleaned = raw.trim().replace(/^@+/, '').replace(/[^a-zA-Z0-9._]/g, '');
  return cleaned ? `@${cleaned.slice(0, 30)}` : '';
}

export function isValidInstagramHandle(handle: string): boolean {
  return /^@[a-zA-Z0-9._]{1,30}$/.test(handle);
}

export function calculateAgeYears(dobIso: string, referenceDate = new Date()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dobIso)) return null;
  const [y, m, d] = dobIso.split('-').map(Number);
  const birth = new Date(Date.UTC(y, m - 1, d));
  if (
    birth.getUTCFullYear() !== y ||
    birth.getUTCMonth() !== m - 1 ||
    birth.getUTCDate() !== d
  ) {
    return null;
  }

  let age = referenceDate.getUTCFullYear() - y;
  const monthDiff = referenceDate.getUTCMonth() - (m - 1);
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getUTCDate() < d)) {
    age -= 1;
  }
  return age;
}

export interface ScoredCandidate {
  boy: MatchPoolEntry;
  girl: MatchPoolEntry;
  score: number;
  reasons: string[];
}

function satisfiesCollegeConstraint(
  prefA: CollegePreference,
  collegeA: string,
  prefB: CollegePreference,
  collegeB: string
): boolean {
  const sameCollege = collegeA === collegeB;
  if (prefA === 'same' && !sameCollege) return false;
  if (prefB === 'same' && !sameCollege) return false;
  if (prefA === 'cross' && sameCollege) return false;
  if (prefB === 'cross' && sameCollege) return false;
  return true;
}

export function scoreBoyGirlPair(
  boy: MatchPoolEntry,
  girl: MatchPoolEntry
): ScoredCandidate | null {
  if (boy.gender !== 'boy' || girl.gender !== 'girl') return null;
  if (boy.uid === girl.uid) return null;

  const sameCollege = boy.collegeNormalized === girl.collegeNormalized;
  if (
    !satisfiesCollegeConstraint(
      boy.collegePreference,
      boy.collegeNormalized,
      girl.collegePreference,
      girl.collegeNormalized
    )
  ) {
    return null;
  }

  // 1. Shared Interests (40 pts)
  const setB = new Set(boy.interests);
  const sharedInterests = girl.interests.filter((item) => setB.has(item));
  const unionSize = new Set([...boy.interests, ...girl.interests]).size || 1;
  const jaccard = sharedInterests.length / unionSize;
  const sharedBonus = Math.min(1, sharedInterests.length / 3);
  const interestScore = Math.round(40 * (0.55 * jaccard + 0.45 * sharedBonus));

  // 2. Vibe Quiz Alignment (40 pts, 8 pts per question)
  const vibeKeys: (keyof VibeAnswers)[] = [
    'music',
    'pace',
    'icebreaker',
    'schedule',
    'talkStyle',
  ];
  let matchedVibes = 0;
  const matchedVibeLabels: string[] = [];
  for (const key of vibeKeys) {
    if (boy.vibeAnswers[key] && boy.vibeAnswers[key] === girl.vibeAnswers[key]) {
      matchedVibes += 1;
      const q = VIBE_QUESTIONS.find((item) => item.key === key);
      const opt = q?.options.find((o) => o.value === boy.vibeAnswers[key]);
      if (opt) matchedVibeLabels.push(opt.label);
    }
  }
  const vibeScore = matchedVibes * 8;

  // 3. College Preference Harmony (20 pts)
  let collegeScore = 12;
  if (boy.collegePreference === 'same' && girl.collegePreference === 'same' && sameCollege) {
    collegeScore = 20;
  } else if (
    boy.collegePreference === 'cross' &&
    girl.collegePreference === 'cross' &&
    !sameCollege
  ) {
    collegeScore = 20;
  } else if (
    (boy.collegePreference === 'same' && sameCollege) ||
    (girl.collegePreference === 'same' && sameCollege) ||
    (boy.collegePreference === 'cross' && !sameCollege) ||
    (girl.collegePreference === 'cross' && !sameCollege)
  ) {
    collegeScore = 17;
  }

  const totalScore = Math.min(99, Math.max(40, interestScore + vibeScore + collegeScore));

  const reasons: string[] = [];
  if (sharedInterests.length > 0) {
    reasons.push(`Shared interests: ${sharedInterests.slice(0, 3).join(', ')}`);
  }
  if (matchedVibeLabels.length > 0) {
    reasons.push(`Aligned prom vibe: ${matchedVibeLabels.slice(0, 2).join(' · ')}`);
  }
  reasons.push(
    sameCollege
      ? 'Same campus match — easy pre-event meetup'
      : 'Cross-college pairing — fresh campus energy'
  );

  return {
    boy,
    girl,
    score: totalScore,
    reasons: reasons.slice(0, 4),
  };
}

/**
 * Finds the best single waiting match for a newly registered participant.
 */
export function findBestPartnerForUser(
  subject: MatchPoolEntry,
  candidates: MatchPoolEntry[],
  minimumScore = 45
): ScoredCandidate | null {
  let best: ScoredCandidate | null = null;
  for (const candidate of candidates) {
    if (candidate.matchStatus !== 'waiting' || candidate.uid === subject.uid) continue;
    const scored =
      subject.gender === 'boy'
        ? scoreBoyGirlPair(subject, candidate)
        : scoreBoyGirlPair(candidate, subject);
    if (!scored || scored.score < minimumScore) continue;
    if (!best || scored.score > best.score) {
      best = scored;
    }
  }
  return best;
}

/**
 * Computes an optimal batch pairing across all waiting boys and girls.
 * Sorts all valid candidate edges by compatibility score descending and pairs greedily
 * for high global compatibility across the event pool.
 */
export function computeOptimalBatchPairs(pool: MatchPoolEntry[]): ScoredCandidate[] {
  const waitingBoys = pool.filter((p) => p.gender === 'boy' && p.matchStatus === 'waiting');
  const waitingGirls = pool.filter((p) => p.gender === 'girl' && p.matchStatus === 'waiting');

  const allEdges: ScoredCandidate[] = [];
  for (const boy of waitingBoys) {
    for (const girl of waitingGirls) {
      const scored = scoreBoyGirlPair(boy, girl);
      if (scored) allEdges.push(scored);
    }
  }

  allEdges.sort((a, b) => b.score - a.score);

  const matchedBoys = new Set<string>();
  const matchedGirls = new Set<string>();
  const chosenPairs: ScoredCandidate[] = [];

  for (const edge of allEdges) {
    if (matchedBoys.has(edge.boy.uid) || matchedGirls.has(edge.girl.uid)) continue;
    matchedBoys.add(edge.boy.uid);
    matchedGirls.add(edge.girl.uid);
    chosenPairs.push(edge);
  }

  return chosenPairs;
}
