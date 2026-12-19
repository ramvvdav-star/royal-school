import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { SupabaseClient, User as SupabaseUser } from '@supabase/supabase-js';
import {
  isSupabaseConfigured,
  SENSITIVE_ROLES,
  SESSION_IDLE_TIMEOUT_SENSITIVE_MS,
  SESSION_IDLE_TIMEOUT_STANDARD_MS,
  supabase,
} from '../lib/supabase';
import type { UserRole } from '../types/school';

export interface PortalUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  mode: 'supabase' | 'sandbox' | 'session_passphrase';
  linkedEntityId: string; // Resolved primary key from teachers/parents/students/employees or profile id
  linkedRecordVerified: boolean;
  aal: 'aal1' | 'aal2' | 'demo';
  sessionStartedAt: string;
  lastActivityAt: string;
}

export interface MfaFactorSummary {
  id: string;
  friendlyName: string;
  factorType: string;
  status: string;
  createdAt: string;
}

export interface MfaEnrollmentResult {
  factorId: string;
  qrCode: string;
  secret: string;
  uri: string;
}

export interface MfaChallengeState {
  factorId: string;
  email: string;
  role: UserRole;
}

interface AuthContextValue {
  user: PortalUser | null;
  loading: boolean;
  isSupabaseMode: boolean;
  sessionExpiredReason: string | null;
  passwordRecoveryMode: boolean;
  mfaChallenge: MfaChallengeState | null;
  claimedCredentials: Partial<Record<UserRole, { email: string; digest: string }>>;
  isSensitiveRole: (role: UserRole) => boolean;
  clearSessionExpiredReason: () => void;
  clearPasswordRecoveryMode: () => void;
  signInWithSupabase: (
    email: string,
    password: string,
    expectedRole?: UserRole
  ) => Promise<{ user: PortalUser | null; mfaRequired: boolean }>;
  verifyMfaLogin: (factorId: string, code: string) => Promise<PortalUser>;
  cancelMfaChallenge: () => Promise<void>;
  listMfaFactors: () => Promise<MfaFactorSummary[]>;
  enrollMfa: (friendlyName?: string) => Promise<MfaEnrollmentResult>;
  verifyMfaEnrollment: (factorId: string, code: string) => Promise<void>;
  unenrollMfa: (factorId: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  claimSessionCredentials: (role: UserRole, email: string, passphrase: string) => Promise<PortalUser>;
  signInSessionPassphrase: (role: UserRole, email: string, passphrase: string) => Promise<PortalUser>;
  enterSamplePortal: (role: UserRole) => PortalUser;
  signOut: () => Promise<void>;
  signOutGlobal: () => Promise<void>;
  getIdleTimeoutMs: (role: UserRole) => number;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const LAST_ACTIVITY_STORAGE_KEY = 'ris_session_last_activity_v1';

async function digestCredentials(email: string, passphrase: string): Promise<string> {
  const normalized = `${email.trim().toLowerCase()}::${passphrase}`;
  const encoded = new TextEncoder().encode(normalized);
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function isSensitiveRole(role: UserRole): boolean {
  return (SENSITIVE_ROLES as readonly string[]).includes(role);
}

export function getIdleTimeoutMsForRole(role: UserRole): number {
  return isSensitiveRole(role)
    ? SESSION_IDLE_TIMEOUT_SENSITIVE_MS
    : SESSION_IDLE_TIMEOUT_STANDARD_MS;
}

/**
 * Shared authentication & school-record resolver used by BOTH initial session restoration
 * and interactive sign-in so linkedEntityId is ALWAYS verified against live database records.
 */
export async function resolveAuthenticatedPortalUser(
  client: SupabaseClient,
  sessionUser: SupabaseUser,
  expectedRole?: UserRole
): Promise<PortalUser> {
  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select('full_name, role, is_active')
    .eq('id', sessionUser.id)
    .maybeSingle();

  if (profileError) {
    throw new Error(`Unable to verify user profile: ${profileError.message}`);
  }
  if (!profile) {
    throw new Error('User profile not found in school directory. Contact school administration.');
  }
  if (!profile.is_active) {
    throw new Error('This account has been deactivated by school administration.');
  }

  const role = profile.role as UserRole;
  if (expectedRole && role !== expectedRole) {
    throw new Error(`This account belongs to the ${role} portal, not the ${expectedRole} portal.`);
  }

  let linkedEntityId = sessionUser.id;
  let linkedRecordVerified = true;

  const lookupEntity = async (
    table: 'teachers' | 'parents' | 'students' | 'employees',
    label: string,
    checkActive = false
  ) => {
    const query = checkActive
      ? client.from(table).select('id, status').eq('user_id', sessionUser.id).maybeSingle()
      : client.from(table).select('id').eq('user_id', sessionUser.id).maybeSingle();
    const { data: entity, error: entityError } = await query;
    if (entityError) {
      throw new Error(`Unable to verify ${label} record linkage: ${entityError.message}`);
    }
    if (!entity?.id) {
      linkedRecordVerified = false;
      throw new Error(
        `No active ${label} record is linked to this account. Ask administration to link your user ID before signing in.`
      );
    }
    if (
      checkActive &&
      'status' in entity &&
      entity.status &&
      ['Inactive', 'Left', 'Terminated', 'Withdrawn', 'Alumni', 'Suspended'].includes(
        String(entity.status)
      )
    ) {
      linkedRecordVerified = false;
      throw new Error(`Your linked ${label} record is marked ${String(entity.status)}.`);
    }
    linkedEntityId = String(entity.id);
    linkedRecordVerified = true;
  };

  if (role === 'teacher') {
    await lookupEntity('teachers', 'teacher', true);
  } else if (role === 'parent') {
    await lookupEntity('parents', 'parent', false);
  } else if (role === 'student') {
    await lookupEntity('students', 'student', true);
  } else if (role === 'employee' || role === 'librarian') {
    await lookupEntity('employees', role === 'librarian' ? 'librarian staff' : 'employee', true);
  }

  let aal: 'aal1' | 'aal2' = 'aal1';
  try {
    const { data: aalData } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aalData?.currentLevel === 'aal2') {
      aal = 'aal2';
    }
  } catch {
    aal = 'aal1';
  }

  const nowIso = new Date().toISOString();
  return {
    id: sessionUser.id,
    email: sessionUser.email || '',
    fullName: profile.full_name || 'Portal User',
    role,
    mode: 'supabase',
    linkedEntityId,
    linkedRecordVerified,
    aal,
    sessionStartedAt: nowIso,
    lastActivityAt: nowIso,
  };
}

export const SAMPLE_PERSONAS: Record<UserRole, Omit<PortalUser, 'mode' | 'linkedRecordVerified' | 'aal' | 'sessionStartedAt' | 'lastActivityAt'>> = {
  super_admin: {
    id: 'sample-super-admin-1',
    email: 'superadmin.sample@royalinternationalschooldelhi.in',
    fullName: 'Super Administrator (Demo Session)',
    role: 'super_admin',
    linkedEntityId: 'super-admin-1',
  },
  admin: {
    id: 'sample-admin-1',
    email: 'admin.sample@royalinternationalschooldelhi.in',
    fullName: 'School Administrator (Demo Session)',
    role: 'admin',
    linkedEntityId: 'admin-1',
  },
  accountant: {
    id: 'sample-accountant-1',
    email: 'accounts.sample@royalinternationalschooldelhi.in',
    fullName: 'R. K. Bansal — School Accountant (Demo Session)',
    role: 'accountant',
    linkedEntityId: 'acc-1',
  },
  principal: {
    id: 'sample-principal-1',
    email: 'principal.sample@royalinternationalschooldelhi.in',
    fullName: 'Shalini Chhibber — Principal (Demo Session)',
    role: 'principal',
    linkedEntityId: 'pri-1',
  },
  teacher: {
    id: 'sample-teacher-1',
    email: 'teacher.sample@royalinternationalschooldelhi.in',
    fullName: 'Ananya Sharma (Demo Teacher)',
    role: 'teacher',
    linkedEntityId: 'tch-1',
  },
  parent: {
    id: 'sample-parent-1',
    email: 'parent.sample@royalinternationalschooldelhi.in',
    fullName: 'Sunita & Rajesh Kapoor (Demo Parent)',
    role: 'parent',
    linkedEntityId: 'par-1',
  },
  student: {
    id: 'sample-student-1',
    email: 'student.sample@royalinternationalschooldelhi.in',
    fullName: 'Aryan Kapoor (Demo Student)',
    role: 'student',
    linkedEntityId: 'stu-1',
  },
  librarian: {
    id: 'sample-librarian-1',
    email: 'librarian.sample@royalinternationalschooldelhi.in',
    fullName: 'Neha Joshi — School Librarian (Demo Session)',
    role: 'librarian',
    linkedEntityId: 'emp-2',
  },
  employee: {
    id: 'sample-employee-1',
    email: 'employee.sample@royalinternationalschooldelhi.in',
    fullName: 'Ramesh Kulkarni — Office Coordinator (Demo Employee)',
    role: 'employee',
    linkedEntityId: 'emp-1',
  },
};

function buildDemoPortalUser(
  role: UserRole,
  mode: 'sandbox' | 'session_passphrase',
  overrideEmail?: string
): PortalUser {
  const persona = SAMPLE_PERSONAS[role];
  const nowIso = new Date().toISOString();
  return {
    ...persona,
    email: overrideEmail ?? persona.email,
    mode,
    linkedRecordVerified: true,
    aal: 'demo',
    sessionStartedAt: nowIso,
    lastActivityAt: nowIso,
  };
}

export function getPortalPathForRole(role: UserRole): string {
  switch (role) {
    case 'super_admin':
      return '/portal/super-admin';
    case 'admin':
      return '/portal/admin';
    case 'accountant':
      return '/portal/accountant';
    case 'principal':
      return '/portal/principal';
    case 'teacher':
      return '/portal/teacher';
    case 'parent':
      return '/portal/parent';
    case 'student':
      return '/portal/student';
    case 'librarian':
      return '/portal/librarian';
    case 'employee':
      return '/portal/employee';
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<PortalUser | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [sessionExpiredReason, setSessionExpiredReason] = useState<string | null>(null);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState<boolean>(false);
  const [mfaChallenge, setMfaChallenge] = useState<MfaChallengeState | null>(null);
  const [claimedCredentials, setClaimedCredentials] = useState<
    Partial<Record<UserRole, { email: string; digest: string }>>
  >({});
  const lastActivityRef = useRef<number>(Date.now());

  const recordActivity = useCallback(() => {
    const now = Date.now();
    lastActivityRef.current = now;
    try {
      sessionStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now));
    } catch {
      // sessionStorage may be blocked in strict private contexts
    }
  }, []);

  const signOutInternal = useCallback(
    async (scope: 'local' | 'global' = 'local', reason?: string) => {
      if (isSupabaseConfigured && supabase) {
        try {
          await supabase.auth.signOut({ scope });
        } catch {
          // Ensure client state is always cleared even if remote revocation fails offline
        }
      }
      try {
        sessionStorage.removeItem(LAST_ACTIVITY_STORAGE_KEY);
      } catch {
        // ignore
      }
      setMfaChallenge(null);
      setUser(null);
      if (reason) {
        setSessionExpiredReason(reason);
      }
    },
    []
  );

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    const client = supabase;
    let mounted = true;

    const loadSession = async () => {
      try {
        const { data } = await client.auth.getSession();
        const sessionUser = data.session?.user;
        if (!sessionUser) {
          if (mounted) {
            setUser(null);
            setMfaChallenge(null);
          }
          return;
        }

        const resolved = await resolveAuthenticatedPortalUser(client, sessionUser);

        // Enforce idle timeout across browser reloads
        try {
          const saved = Number(sessionStorage.getItem(LAST_ACTIVITY_STORAGE_KEY));
          const idleMs = getIdleTimeoutMsForRole(resolved.role);
          if (saved && Date.now() - saved > idleMs) {
            await signOutInternal(
              'local',
              'Your session expired due to inactivity. Please sign in again.'
            );
            return;
          }
        } catch {
          // ignore
        }

        // Enforce MFA challenge if user has verified TOTP factor and session is only aal1
        const { data: aalData } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aalData?.nextLevel === 'aal2' && aalData?.currentLevel !== 'aal2') {
          const { data: factorsData } = await client.auth.mfa.listFactors();
          const verifiedTotp = factorsData?.totp?.find((f) => f.status === 'verified');
          if (verifiedTotp && mounted) {
            setMfaChallenge({
              factorId: verifiedTotp.id,
              email: resolved.email,
              role: resolved.role,
            });
            setUser(null);
            return;
          }
        }

        recordActivity();
        if (mounted) {
          setMfaChallenge(null);
          setUser(resolved);
        }
      } catch (err) {
        if (mounted) {
          setUser(null);
          setSessionExpiredReason(
            err instanceof Error ? err.message : 'Unable to restore session. Please sign in again.'
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void loadSession();
    const { data: subscription } = client.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryMode(true);
        return;
      }
      if (event === 'SIGNED_OUT') {
        setUser(null);
        setMfaChallenge(null);
        return;
      }
      void loadSession();
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [recordActivity, signOutInternal]);

  // Idle session monitoring & auto-revocation for Supabase sessions
  useEffect(() => {
    if (!user || user.mode !== 'supabase') return;

    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'] as const;
    const handleActivity = () => recordActivity();
    events.forEach((ev) => window.addEventListener(ev, handleActivity, { passive: true }));

    const timer = window.setInterval(() => {
      const idleMs = getIdleTimeoutMsForRole(user.role);
      if (Date.now() - lastActivityRef.current > idleMs) {
        const mins = Math.round(idleMs / 60000);
        void signOutInternal(
          'local',
          `Signed out automatically after ${mins} minutes of inactivity for account security.`
        );
      }
    }, 30_000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, handleActivity));
      window.clearInterval(timer);
    };
  }, [user, recordActivity, signOutInternal]);

  const signInWithSupabase = async (
    email: string,
    password: string,
    expectedRole?: UserRole
  ): Promise<{ user: PortalUser | null; mfaRequired: boolean }> => {
    if (!supabase) throw new Error('Supabase client is not configured.');
    setSessionExpiredReason(null);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error || !data.user) {
      throw new Error(error?.message || 'Invalid email or password.');
    }

    let portalUser: PortalUser;
    try {
      portalUser = await resolveAuthenticatedPortalUser(supabase, data.user, expectedRole);
    } catch (err) {
      await supabase.auth.signOut({ scope: 'local' });
      throw err;
    }

    // Check whether MFA challenge is required for this account
    const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aalData?.nextLevel === 'aal2' && aalData?.currentLevel !== 'aal2') {
      const { data: factorsData } = await supabase.auth.mfa.listFactors();
      const verifiedTotp = factorsData?.totp?.find((f) => f.status === 'verified');
      if (verifiedTotp) {
        setMfaChallenge({
          factorId: verifiedTotp.id,
          email: portalUser.email,
          role: portalUser.role,
        });
        setUser(null);
        return { user: null, mfaRequired: true };
      }
    }

    recordActivity();
    setMfaChallenge(null);
    setUser(portalUser);
    return { user: portalUser, mfaRequired: false };
  };

  const verifyMfaLogin = async (factorId: string, code: string): Promise<PortalUser> => {
    if (!supabase) throw new Error('Supabase client is not configured.');
    const sanitized = code.replace(/\D/g, '');
    if (sanitized.length !== 6) {
      throw new Error('Enter the 6-digit verification code from your authenticator app.');
    }

    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId,
      code: sanitized,
    });
    if (error) {
      throw new Error(error.message || 'Invalid authenticator code. Please try again.');
    }

    const { data: sessionData } = await supabase.auth.getUser();
    if (!sessionData.user) {
      throw new Error('Session lost during MFA verification. Please sign in again.');
    }

    const resolved = await resolveAuthenticatedPortalUser(supabase, sessionData.user);
    recordActivity();
    setMfaChallenge(null);
    setUser(resolved);
    return resolved;
  };

  const cancelMfaChallenge = async () => {
    await signOutInternal('local');
  };

  const listMfaFactors = async (): Promise<MfaFactorSummary[]> => {
    if (!isSupabaseConfigured || !supabase) return [];
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) throw new Error(error.message);
    return (data?.totp ?? []).map((f) => ({
      id: f.id,
      friendlyName: f.friendly_name || 'Authenticator App',
      factorType: f.factor_type,
      status: f.status,
      createdAt: f.created_at,
    }));
  };

  const enrollMfa = async (friendlyName = 'RIS Portal Authenticator'): Promise<MfaEnrollmentResult> => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('MFA enrollment requires Production Mode (Supabase Auth).');
    }
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName,
    });
    if (error || !data) {
      throw new Error(error?.message || 'Unable to enroll authenticator factor.');
    }
    return {
      factorId: data.id,
      qrCode: data.totp.qr_code,
      secret: data.totp.secret,
      uri: data.totp.uri,
    };
  };

  const verifyMfaEnrollment = async (factorId: string, code: string): Promise<void> => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('MFA verification requires Production Mode (Supabase Auth).');
    }
    const sanitized = code.replace(/\D/g, '');
    if (sanitized.length !== 6) {
      throw new Error('Enter the 6-digit code shown in your authenticator app.');
    }
    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId,
      code: sanitized,
    });
    if (error) throw new Error(error.message);
    setUser((prev) => (prev ? { ...prev, aal: 'aal2' } : prev));
  };

  const unenrollMfa = async (factorId: string): Promise<void> => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('MFA management requires Production Mode (Supabase Auth).');
    }
    const { error } = await supabase.auth.mfa.unenroll({ factorId });
    if (error) throw new Error(error.message);
    setUser((prev) => (prev ? { ...prev, aal: 'aal1' } : prev));
  };

  const requestPasswordReset = async (email: string) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error(
        'Password reset emails are dispatched through Supabase Auth once VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are configured.'
      );
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/login`,
    });
    if (error) throw new Error(error.message);
  };

  const updatePassword = async (newPassword: string) => {
    if (newPassword.length < 10) {
      throw new Error('New password must be at least 10 characters long.');
    }
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Password updates require Production Mode (Supabase Auth).');
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw new Error(error.message);
    setPasswordRecoveryMode(false);
  };

  const claimSessionCredentials = async (
    role: UserRole,
    email: string,
    passphrase: string
  ): Promise<PortalUser> => {
    if (isSupabaseConfigured) {
      throw new Error('Demo session credentials are disabled in Production Mode.');
    }
    if (claimedCredentials[role]) {
      throw new Error(`A session passphrase is already claimed for ${role}.`);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      throw new Error('Please enter a valid email address.');
    }
    if (passphrase.length < 8) {
      throw new Error('Passphrase must be at least 8 characters long.');
    }
    const digest = await digestCredentials(email, passphrase);
    setClaimedCredentials((prev) => ({
      ...prev,
      [role]: { email: email.trim().toLowerCase(), digest },
    }));
    const loggedIn = buildDemoPortalUser(role, 'session_passphrase', email.trim().toLowerCase());
    setUser(loggedIn);
    return loggedIn;
  };

  const signInSessionPassphrase = async (
    role: UserRole,
    email: string,
    passphrase: string
  ): Promise<PortalUser> => {
    if (isSupabaseConfigured) {
      throw new Error('Demo passphrase sign-in is disabled in Production Mode.');
    }
    const claimed = claimedCredentials[role];
    if (!claimed) {
      throw new Error('No session credentials claimed for this role yet.');
    }
    const attempt = await digestCredentials(email, passphrase);
    if (attempt !== claimed.digest) {
      throw new Error('Incorrect email or passphrase.');
    }
    const loggedIn = buildDemoPortalUser(role, 'session_passphrase', claimed.email);
    setUser(loggedIn);
    return loggedIn;
  };

  const enterSamplePortal = (role: UserRole): PortalUser => {
    if (isSupabaseConfigured) {
      throw new Error('Demo accounts cannot be used when Production Mode (Supabase) is active.');
    }
    const sampleUser = buildDemoPortalUser(role, 'sandbox');
    setUser(sampleUser);
    return sampleUser;
  };

  const signOut = async () => {
    await signOutInternal('local');
  };

  const signOutGlobal = async () => {
    await signOutInternal(
      'global',
      'All active sessions across devices have been revoked. Please sign in again.'
    );
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isSupabaseMode: isSupabaseConfigured,
        sessionExpiredReason,
        passwordRecoveryMode,
        mfaChallenge,
        claimedCredentials,
        isSensitiveRole,
        clearSessionExpiredReason: () => setSessionExpiredReason(null),
        clearPasswordRecoveryMode: () => setPasswordRecoveryMode(false),
        signInWithSupabase,
        verifyMfaLogin,
        cancelMfaChallenge,
        listMfaFactors,
        enrollMfa,
        verifyMfaEnrollment,
        unenrollMfa,
        requestPasswordReset,
        updatePassword,
        claimSessionCredentials,
        signInSessionPassphrase,
        enterSamplePortal,
        signOut,
        signOutGlobal,
        getIdleTimeoutMs: getIdleTimeoutMsForRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
