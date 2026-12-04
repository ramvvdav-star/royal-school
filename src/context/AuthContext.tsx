import React, { createContext, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: 'admin' | 'editor';
  mode: 'supabase' | 'preview';
}

interface AuthContextValue {
  user: AdminUser | null;
  loading: boolean;
  isSupabaseMode: boolean;
  hasClaimedPreviewAdmin: boolean;
  signInWithSupabase: (email: string, password: string) => Promise<void>;
  claimPreviewAdmin: (email: string, passphrase: string) => Promise<void>;
  signInPreviewAdmin: (email: string, passphrase: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// In-memory salted digest for preview session only (never hardcoded, never stored in localStorage)
async function digestCredentials(email: string, passphrase: string): Promise<string> {
  const normalized = `${email.trim().toLowerCase()}::${passphrase}`;
  const encoded = new TextEncoder().encode(normalized);
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [previewDigest, setPreviewDigest] = useState<string | null>(null);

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
          .select('full_name, role')
          .eq('id', sessionUser.id)
          .maybeSingle();

        if (mounted && profile && (profile.role === 'admin' || profile.role === 'editor')) {
          setUser({
            id: sessionUser.id,
            email: sessionUser.email || '',
            fullName: profile.full_name || 'School Administrator',
            role: profile.role,
            mode: 'supabase',
          });
        } else if (mounted) {
          setUser(null);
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

  const signInWithSupabase = async (email: string, password: string) => {
    if (!supabase) throw new Error('Supabase client is not configured.');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error || !data.user) {
      throw new Error(error?.message || 'Invalid credentials.');
    }
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('full_name, role')
      .eq('id', data.user.id)
      .maybeSingle();

    if (profileError || !profile || !['admin', 'editor'].includes(profile.role)) {
      await supabase.auth.signOut();
      throw new Error('This account does not have school administrator privileges.');
    }

    setUser({
      id: data.user.id,
      email: data.user.email || email,
      fullName: profile.full_name || 'School Administrator',
      role: profile.role as 'admin' | 'editor',
      mode: 'supabase',
    });
  };

  const claimPreviewAdmin = async (email: string, passphrase: string) => {
    if (previewDigest) {
      throw new Error('Preview administrator is already set for this session.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      throw new Error('Please enter a valid administrator email.');
    }
    if (passphrase.length < 8) {
      throw new Error('Passphrase must be at least 8 characters long.');
    }
    const digest = await digestCredentials(email, passphrase);
    setPreviewDigest(digest);
    setUser({
      id: 'preview-admin',
      email: email.trim().toLowerCase(),
      fullName: 'School Administrator (Preview)',
      role: 'admin',
      mode: 'preview',
    });
  };

  const signInPreviewAdmin = async (email: string, passphrase: string) => {
    if (!previewDigest) {
      throw new Error('No preview administrator claimed yet.');
    }
    const attempt = await digestCredentials(email, passphrase);
    if (attempt !== previewDigest) {
      throw new Error('Incorrect administrator email or passphrase.');
    }
    setUser({
      id: 'preview-admin',
      email: email.trim().toLowerCase(),
      fullName: 'School Administrator (Preview)',
      role: 'admin',
      mode: 'preview',
    });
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
        hasClaimedPreviewAdmin: Boolean(previewDigest),
        signInWithSupabase,
        claimPreviewAdmin,
        signInPreviewAdmin,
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
