import { createClient, type User } from '@supabase/supabase-js';
import type { Gender, GoogleGenderResult } from '../types/event';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. See .env.example.');
}

export const supabase = createClient(
  supabaseUrl || 'https://invalid.supabase.co',
  supabaseAnonKey || 'missing-anon-key',
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
);

export const ADMIN_EMAIL = (import.meta.env.VITE_ADMIN_EMAIL as string | undefined)?.toLowerCase() || '';

export interface AppUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  getIdToken: () => Promise<string>;
}

export function toAppUser(user: User, accessToken?: string): AppUser {
  return {
    uid: user.id,
    email: user.email ?? null,
    emailVerified: Boolean(user.email_confirmed_at || user.confirmed_at),
    getIdToken: async () => {
      if (accessToken) return accessToken;
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session?.access_token) throw new Error('Your session expired. Please sign in again.');
      return data.session.access_token;
    },
  };
}

export async function signInWithGoogleAndCheckGender(): Promise<never | void> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin + window.location.pathname },
  });
  if (error) throw error;
}

export async function signOutUser(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export function selfDeclaredGenderResult(displayName: string | null): GoogleGenderResult {
  return {
    detectedGender: null as Gender | null,
    rawGoogleGender: null,
    displayName,
    verifiedByGoogle: false,
    note: 'Google verifies your email account, not your gender. Select Boy or Girl to continue.',
  };
}
