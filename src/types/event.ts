export type Gender = 'boy' | 'girl';

export type CollegePreference = 'any' | 'same' | 'cross';

export type MatchStatus = 'waiting' | 'matched';

export type DeliveryStatus = 'in_app' | 'sent' | 'queued_no_smtp' | 'failed';

export interface VibeAnswers {
  music: string;
  pace: string;
  icebreaker: string;
  schedule: string;
  talkStyle: string;
}

export interface ParticipantProfile {
  uid: string;
  fullName: string;
  college: string;
  collegeNormalized: string;
  gender: Gender;
  genderVerifiedByGoogle: boolean;
  instagramId: string;
  collegePreference: CollegePreference;
  interests: string[];
  vibeAnswers: VibeAnswers;
  matchStatus: MatchStatus;
  matchedWithUid: string;
  matchId: string;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ParticipantPrivatePII {
  uid: string;
  email: string;
  dob: string;
  ageVerified18Plus: boolean;
  consentAcceptedAt?: unknown;
  ipHash: string;
  createdAt?: unknown;
}

export interface MatchPoolEntry {
  uid: string;
  gender: Gender;
  collegeNormalized: string;
  collegePreference: CollegePreference;
  interests: string[];
  vibeAnswers: VibeAnswers;
  matchStatus: MatchStatus;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MatchRecord {
  matchId: string;
  boyUid: string;
  girlUid: string;
  compatibilityScore: number;
  matchReasons: string[];
  createdByUid: string;
  createdAt?: unknown;
}

export interface EmailNotificationRecord {
  notifId: string;
  matchId: string;
  recipientUid: string;
  subject: string;
  previewText: string;
  deliveryStatus: DeliveryStatus;
  createdByUid: string;
  createdAt?: unknown;
}

export interface EventStats {
  boysCount: number;
  girlsCount: number;
  matchesCount: number;
  updatedAt?: unknown;
}

export interface GoogleGenderResult {
  detectedGender: Gender | null;
  rawGoogleGender: string | null;
  displayName: string | null;
  verifiedByGoogle: boolean;
  note: string;
}
