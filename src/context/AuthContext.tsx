import React, { createContext, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { UserRole } from '../types/school';

export interface PortalUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  mode: 'supabase' | 'sandbox' | 'session_passphrase';
  linkedEntityId: string; // e.g. 'tch-1', 'par-1', 'stu-1', or 'admin-1'
}

interface AuthContextValue {
  user: PortalUser | null;
  loading: boolean;
  isSupabaseMode: boolean;
  claimedCredentials: Partial<Record<UserRole, { email: string; digest: string }>>;
  signInWithSupabase: (email: string, password: string, expectedRole?: UserRole) => Promise<PortalUser>;
  requestPasswordReset: (email: string) => Promise<void>;
  claimSessionCredentials: (role: UserRole, email: string, passphrase: string) => Promise<PortalUser>;
  signInSessionPassphrase: (role: UserRole, email: string, passphrase: string) => Promise<PortalUser>;
  enterSamplePortal: (role: UserRole) => PortalUser;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function digestCredentials(email: string, passphrase: string): Promise<string> {
  const normalized = `${email.trim().toLowerCase()}::${passphrase}`;
  const encoded = new TextEncoder().encode(normalized);
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const SAMPLE_PERSONAS: Record<UserRole, Omit<PortalUser, 'mode'>> = {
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
  const [claimedCredentials, setClaimedCredentials] = useState<
    Partial<Record<UserRole, { email: string; digest: string }>>
  >({});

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
          if (mounted) setUser(null);
          return;
        }

        const { data: profile } = await client
          .from('profiles')
          .select('full_name, role, is_active')
          .eq('id', sessionUser.id)
          .maybeSingle();

        if (!mounted || !profile || !profile.is_active) {
          if (mounted) setUser(null);
          return;
        }

        const role = profile.role as UserRole;
        let linkedEntityId = sessionUser.id;

        if (role === 'teacher') {
          const { data: tch } = await client
            .from('teachers')
            .select('id')
            .eq('user_id', sessionUser.id)
            .maybeSingle();
          if (tch?.id) linkedEntityId = tch.id;
        } else if (role === 'parent') {
          const { data: par } = await client
            .from('parents')
            .select('id')
            .eq('user_id', sessionUser.id)
            .maybeSingle();
          if (par?.id) linkedEntityId = par.id;
        } else if (role === 'student') {
          const { data: stu } = await client
            .from('students')
            .select('id')
            .eq('user_id', sessionUser.id)
            .maybeSingle();
          if (stu?.id) linkedEntityId = stu.id;
        } else if (role === 'employee' || role === 'librarian') {
          const { data: emp } = await client
            .from('employees')
            .select('id')
            .eq('user_id', sessionUser.id)
            .maybeSingle();
          if (emp?.id) linkedEntityId = emp.id;
        }

        if (mounted) {
          setUser({
            id: sessionUser.id,
            email: sessionUser.email || '',
            fullName: profile.full_name || 'Portal User',
            role,
            mode: 'supabase',
            linkedEntityId,
          });
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void loadSession();
    const { data: subscription } = client.auth.onAuthStateChange(() => {
      void loadSession();
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const signInWithSupabase = async (
    email: string,
    password: string,
    expectedRole?: UserRole
  ): Promise<PortalUser> => {
    if (!supabase) throw new Error('Supabase client is not configured.');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error || !data.user) {
      throw new Error(error?.message || 'Invalid email or password.');
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('full_name, role, is_active')
      .eq('id', data.user.id)
      .maybeSingle();

    if (profileError || !profile) {
      await supabase.auth.signOut();
      throw new Error('User profile not found. Contact school administration.');
    }
    if (!profile.is_active) {
      await supabase.auth.signOut();
      throw new Error('This account has been deactivated by school administration.');
    }

    const role = profile.role as UserRole;
    if (expectedRole && role !== expectedRole) {
      await supabase.auth.signOut();
      throw new Error(`This account belongs to the ${role} portal, not the ${expectedRole} portal.`);
    }

    const portalUser: PortalUser = {
      id: data.user.id,
      email: data.user.email || email,
      fullName: profile.full_name || 'Portal User',
      role,
      mode: 'supabase',
      linkedEntityId: data.user.id,
    };
    setUser(portalUser);
    return portalUser;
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
    const persona = SAMPLE_PERSONAS[role];
    const loggedIn: PortalUser = {
      ...persona,
      email: email.trim().toLowerCase(),
      mode: 'session_passphrase',
    };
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
    const persona = SAMPLE_PERSONAS[role];
    const loggedIn: PortalUser = {
      ...persona,
      email: claimed.email,
      mode: 'session_passphrase',
    };
    setUser(loggedIn);
    return loggedIn;
  };

  const enterSamplePortal = (role: UserRole): PortalUser => {
    if (isSupabaseConfigured) {
      throw new Error('Demo accounts cannot be used when Production Mode (Supabase) is active.');
    }
    const persona = SAMPLE_PERSONAS[role];
    const sampleUser: PortalUser = {
      ...persona,
      mode: 'sandbox',
    };
    setUser(sampleUser);
    return sampleUser;
  };

  const signOut = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isSupabaseMode: isSupabaseConfigured,
        claimedCredentials,
        signInWithSupabase,
        requestPasswordReset,
        claimSessionCredentials,
        signInSessionPassphrase,
        enterSamplePortal,
        signOut,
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
