import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { SchoolCrest } from '../../components/SchoolCrest';
import { SeoHead } from '../../components/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';

export const AdminLoginPage: React.FC = () => {
  const { data } = useSchoolData();
  const {
    isSupabaseMode,
    hasClaimedPreviewAdmin,
    signInWithSupabase,
    claimPreviewAdmin,
    signInPreviewAdmin,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isFirstRunPreview = !isSupabaseMode && !hasClaimedPreviewAdmin;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (isSupabaseMode) {
        await signInWithSupabase(email, password);
      } else if (isFirstRunPreview) {
        await claimPreviewAdmin(email, password);
      } else {
        await signInPreviewAdmin(email, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <SeoHead
        title={`Administration Sign In | ${data.settings.school_name}`}
        description="Authorised staff and school management portal."
      />
      <div className="min-h-screen bg-[#F6F4EC] flex flex-col justify-center py-12 px-4 sm:px-6">
        <div className="max-w-md w-full mx-auto bg-white border border-[#252A29]/15 p-8 space-y-6">
          <div className="text-center space-y-2">
            <SchoolCrest className="w-12 h-12 mx-auto" />
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#183F35]">
              {data.settings.school_name}
            </p>
            <h1 className="font-serif text-2xl font-semibold text-[#192B43]">
              {isFirstRunPreview ? 'Claim Preview Admin Session' : 'Administration Portal'}
            </h1>
            <p className="text-xs text-[#525957] leading-relaxed">
              {isSupabaseMode
                ? 'Sign in with an authorised school administrator account verified in Supabase Auth.'
                : isFirstRunPreview
                  ? 'Supabase environment variables are not configured yet. Set a temporary in-memory administrator email and passphrase (min. 8 characters) to manage content and test enquiries in this session.'
                  : 'Enter your session administrator email and passphrase to unlock the dashboard.'}
            </p>
          </div>

          {error && (
            <div role="alert" className="p-3 bg-red-50 border border-red-200 text-xs text-red-900">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-semibold text-[#252A29] mb-1.5">
                Administrator Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@royalinternationalschooldelhi.in"
                className="w-full px-3.5 py-2.5 text-sm border border-[#252A29]/25 focus:border-[#183F35] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-pass" className="block text-xs font-semibold text-[#252A29] mb-1.5">
                {isFirstRunPreview ? 'Create Session Passphrase (min. 8 chars)' : 'Password'}
              </label>
              <input
                id="admin-pass"
                type="password"
                required
                minLength={isFirstRunPreview ? 8 : 6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#252A29]/25 focus:border-[#183F35] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-5 bg-[#183F35] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#112D26] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {submitting
                  ? 'Verifying...'
                  : isFirstRunPreview
                    ? 'Claim Session & Open Dashboard'
                    : 'Sign In to Dashboard'}
              </span>
            </button>
          </form>

          <div className="pt-4 border-t border-[#252A29]/10 text-center">
            <Link to="/" className="text-xs font-semibold text-[#183F35] hover:underline">
              Return to Public School Website
            </Link>
          </div>
        </div>
      </div>
    </>
  );
};
