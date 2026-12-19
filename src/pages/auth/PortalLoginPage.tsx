import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  Calculator,
  GraduationCap,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { SchoolCrest } from '../../components/SchoolCrest';
import { SeoHead } from '../../components/SeoHead';
import { getPortalPathForRole, useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import type { UserRole } from '../../types/school';

const ROLE_CARDS: Array<{
  role: UserRole;
  title: string;
  subtitle: string;
  samplePersona: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    role: 'super_admin',
    title: 'Super Admin',
    subtitle: 'Full institutional authority, Principal permissions matrix, RFID & system settings',
    samplePersona: 'Super Administrator',
    icon: ShieldAlert,
  },
  {
    role: 'admin',
    title: 'Administrator',
    subtitle: 'Full school ERP, admissions, timetable, RFID, HR, transport & website CMS',
    samplePersona: 'School Administrator',
    icon: ShieldCheck,
  },
  {
    role: 'accountant',
    title: 'Accountant',
    subtitle: 'UPI verification, component fees, offline receipts, reconciliation & reports',
    samplePersona: 'R. K. Bansal (Accounts Officer)',
    icon: Calculator,
  },
  {
    role: 'principal',
    title: 'Principal',
    subtitle: 'Executive oversight, leave/certificate approvals, RFID monitor & analytics',
    samplePersona: 'Shalini Chhibber (Principal)',
    icon: Briefcase,
  },
  {
    role: 'teacher',
    title: 'Teacher',
    subtitle: 'Assigned classes, attendance marking, homework grading, marks & leave requests',
    samplePersona: 'Ananya Sharma (TGT Mathematics)',
    icon: GraduationCap,
  },
  {
    role: 'parent',
    title: 'Parent',
    subtitle: 'Multi-child fee ledger, UPI proof upload, receipts, RFID gate logs & transport',
    samplePersona: 'Sunita & Rajesh Kapoor (2 children)',
    icon: Users,
  },
  {
    role: 'student',
    title: 'Student',
    subtitle: 'Timetable, study materials, homework, results, RFID gate activity & bus route',
    samplePersona: 'Aryan Kapoor (Class X – A)',
    icon: BookOpen,
  },
  {
    role: 'librarian',
    title: 'Librarian',
    subtitle: 'Book catalog, barcode labels, student & staff book circulation & overdue fines',
    samplePersona: 'Neha Joshi (Senior Librarian)',
    icon: BookOpen,
  },
  {
    role: 'employee',
    title: 'Employee / Staff',
    subtitle: 'Staff attendance, leave applications, assigned HR tasks & service certificates',
    samplePersona: 'Vikram Singh (Transport & Admin)',
    icon: UserCog,
  },
];

export const PortalLoginPage: React.FC = () => {
  const { data, logSecurityLoginAttempt } = useSchoolData();
  const {
    user,
    isSupabaseMode,
    sessionExpiredReason,
    passwordRecoveryMode,
    mfaChallenge,
    claimedCredentials,
    clearSessionExpiredReason,
    signInWithSupabase,
    verifyMfaLogin,
    cancelMfaChallenge,
    requestPasswordReset,
    updatePassword,
    claimSessionCredentials,
    signInSessionPassphrase,
    enterSamplePortal,
  } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialRoleParam = searchParams.get('role') as UserRole | null;
  const [selectedRole, setSelectedRole] = useState<UserRole>(
    initialRoleParam &&
      [
        'super_admin',
        'admin',
        'accountant',
        'principal',
        'teacher',
        'parent',
        'student',
        'librarian',
        'employee',
      ].includes(initialRoleParam)
      ? initialRoleParam
      : 'admin'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user && !searchParams.get('switch')) {
      navigate(getPortalPathForRole(user.role), { replace: true });
    }
  }, [user, navigate, searchParams]);

  const activeRoleCard = ROLE_CARDS.find((r) => r.role === selectedRole) ?? ROLE_CARDS[0];
  const hasClaimed = Boolean(claimedCredentials[selectedRole]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setSubmitting(true);

    try {
      if (resetMode) {
        await requestPasswordReset(email);
        setStatusMsg(
          'Password reset link dispatched if an account exists for that email address.'
        );
        setResetMode(false);
        return;
      }

      if (isSupabaseMode) {
        const result = await signInWithSupabase(email, password, selectedRole);
        if (result.mfaRequired) {
          setStatusMsg('Enter the 6-digit code from your authenticator app to complete sign-in.');
          return;
        }
        if (result.user) {
          await logSecurityLoginAttempt({
            id: `sec-${Date.now()}`,
            email,
            attempted_role: selectedRole,
            status: 'Success',
            ip_hint: 'browser-client',
            user_agent_hint: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 60) : 'web',
            reason: 'Authenticated via Supabase session (linkedEntityId verified)',
            created_at: new Date().toISOString(),
          });
          navigate(getPortalPathForRole(result.user.role), { replace: true });
        }
      } else if (hasClaimed) {
        const loggedIn = await signInSessionPassphrase(selectedRole, email, password);
        await logSecurityLoginAttempt({
          id: `sec-${Date.now()}`,
          email,
          attempted_role: selectedRole,
          status: 'Success',
          ip_hint: 'browser-client',
          user_agent_hint: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 60) : 'web',
          reason: 'Demo Mode session passphrase verified',
          created_at: new Date().toISOString(),
        });
        navigate(getPortalPathForRole(loggedIn.role), { replace: true });
      } else {
        const loggedIn = await claimSessionCredentials(selectedRole, email, password);
        await logSecurityLoginAttempt({
          id: `sec-${Date.now()}`,
          email,
          attempted_role: selectedRole,
          status: 'Success',
          ip_hint: 'browser-client',
          user_agent_hint: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 60) : 'web',
          reason: 'Demo Mode session passphrase claimed',
          created_at: new Date().toISOString(),
        });
        navigate(getPortalPathForRole(loggedIn.role), { replace: true });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in.';
      await logSecurityLoginAttempt({
        id: `sec-${Date.now()}`,
        email: email || 'unknown',
        attempted_role: selectedRole,
        status: 'Failed',
        ip_hint: 'browser-client',
        user_agent_hint: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 60) : 'web',
        reason: msg,
        created_at: new Date().toISOString(),
      });
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaChallenge) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const verified = await verifyMfaLogin(mfaChallenge.factorId, totpCode);
      setTotpCode('');
      await logSecurityLoginAttempt({
        id: `sec-${Date.now()}`,
        email: verified.email,
        attempted_role: verified.role,
        status: 'Success',
        ip_hint: 'browser-client',
        user_agent_hint: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 60) : 'web',
        reason: 'Authenticated via Supabase session + TOTP MFA (aal2)',
        created_at: new Date().toISOString(),
      });
      navigate(getPortalPathForRole(verified.role), { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'MFA verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecoveryPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (newPassword !== confirmPassword) {
      setErrorMsg('New passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await updatePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setStatusMsg('Password updated successfully. You may now continue signing in.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEnterSampleWorkspace = () => {
    clearSessionExpiredReason();
    const loggedIn = enterSamplePortal(selectedRole);
    void logSecurityLoginAttempt({
      id: `sec-${Date.now()}`,
      email: loggedIn.email,
      attempted_role: loggedIn.role,
      status: 'Success',
      ip_hint: 'browser-client',
      user_agent_hint: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 60) : 'web',
      reason: 'Entered Sample Demo Workspace',
      created_at: new Date().toISOString(),
    });
    navigate(getPortalPathForRole(loggedIn.role), { replace: true });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#091B33] via-[#0F294A] to-[#1B4170] flex flex-col justify-between py-10 px-4 sm:px-6 lg:px-8">
      <SeoHead
        title={`Portal Login | ${data.settings.school_name}`}
        description={`Sign in to the Administrator, Teacher, Parent, or Student portal for ${data.settings.school_name}.`}
      />

      <div className="max-w-5xl w-full mx-auto space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 text-white">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D4AD60] hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Return to School Website</span>
          </Link>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <Link
              to="/demo-accounts"
              className="text-[#F7F6F1]/90 hover:text-[#D4AD60] font-semibold transition-colors"
            >
              Demo Accounts (9 Roles)
            </Link>
            <span aria-hidden="true" className="text-[#F7F6F1]/40">
              ·
            </span>
            <Link
              to="/config"
              className="text-[#F7F6F1]/90 hover:text-[#D4AD60] font-semibold transition-colors"
            >
              System Config
            </Link>
            <span aria-hidden="true" className="text-[#F7F6F1]/40 hidden sm:inline">
              ·
            </span>
            <span className="font-mono text-[#F7F6F1]/75 hidden sm:inline">
              CBSE Aff. No. {data.settings.affiliation_number} · DOE ID {data.settings.doe_school_id}
            </span>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="bg-white rounded-3xl shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 border border-[#D4AD60]/30"
        >
          {/* Left Panel: Role Selection */}
          <div className="lg:col-span-5 bg-[#F7F6F1] p-6 sm:p-8 border-b lg:border-b-0 lg:border-r border-[#0F294A]/10 space-y-6">
            <div className="flex items-center gap-3">
              <SchoolCrest className="w-11 h-11 shrink-0" />
              <div>
                <p className="font-serif text-lg font-semibold text-[#0F294A]">
                  {data.settings.school_name}
                </p>
                <p className="text-xs text-[#525B66]">Unified School ERP &amp; Finance Platform</p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#B68F43] mb-3">
                1. Select Portal Role
              </p>
              <div className="space-y-2.5">
                {ROLE_CARDS.map((card) => {
                  const active = selectedRole === card.role;
                  return (
                    <button
                      key={card.role}
                      type="button"
                      onClick={() => {
                        setSelectedRole(card.role);
                        setErrorMsg(null);
                        setStatusMsg(null);
                      }}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                        active
                          ? 'bg-[#0F294A] text-white border-[#0F294A] shadow-md'
                          : 'bg-white text-[#1E242B] border-[#0F294A]/12 hover:border-[#D4AD60]'
                      }`}
                    >
                      <card.icon
                        className={`w-5 h-5 shrink-0 mt-0.5 ${
                          active ? 'text-[#D4AD60]' : 'text-[#0F294A]'
                        }`}
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-serif text-base font-semibold">{card.title} Portal</p>
                        <p
                          className={`text-xs mt-0.5 leading-snug ${
                            active ? 'text-[#F7F6F1]/80' : 'text-[#525B66]'
                          }`}
                        >
                          {card.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Panel: Sign-in & Preview Workspace */}
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between space-y-6">
            <div className="space-y-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#B68F43]">
                  {isSupabaseMode ? 'Supabase Authentication' : 'Preview & Session Authentication'}
                </p>
                <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F294A] mt-1">
                  {resetMode
                    ? 'Reset Portal Password'
                    : `Sign In to ${activeRoleCard.title} Portal`}
                </h1>
                <p className="mt-1.5 text-sm text-[#525B66]">
                  {isSupabaseMode
                    ? 'Enter the email and password issued by Royal International School administration.'
                    : 'Supabase environment variables are not configured yet. Launch the interactive sample workspace immediately or set an in-memory session passphrase below.'}
                </p>
              </div>

              {!isSupabaseMode && !resetMode && (
                <div className="rounded-2xl bg-[#0F294A]/[0.04] border border-[#0F294A]/15 p-5 space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#B68F43]">
                        Sample Data — Preview Mode
                      </p>
                      <p className="text-sm font-medium text-[#0F294A] mt-0.5">
                        Persona: {activeRoleCard.samplePersona}
                      </p>
                      <p className="text-xs text-[#525B66] mt-1">
                        Explore and test live synchronization across all portals with sample data.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleEnterSampleWorkspace}
                    className="w-full py-3 px-5 rounded-xl text-xs font-semibold uppercase tracking-wider bg-[#D4AD60] text-[#091B33] hover:bg-[#e1bd74] transition-colors cursor-pointer"
                  >
                    Launch Sample {activeRoleCard.title} Workspace
                  </button>
                </div>
              )}

              {sessionExpiredReason && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start justify-between gap-3"
                >
                  <span>{sessionExpiredReason}</span>
                  <button
                    type="button"
                    onClick={clearSessionExpiredReason}
                    className="font-semibold underline shrink-0 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800"
                >
                  {errorMsg}
                </div>
              )}

              {statusMsg && (
                <div
                  role="status"
                  className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900"
                >
                  {statusMsg}
                </div>
              )}

              {passwordRecoveryMode ? (
                <form onSubmit={handleRecoveryPasswordSubmit} className="space-y-4">
                  <p className="text-xs text-[#525B66]">
                    Set a strong new password (at least 10 characters) to complete account recovery.
                  </p>
                  <input
                    type="password"
                    required
                    minLength={10}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password"
                    className="w-full px-4 py-2.5 rounded-xl text-sm border border-[#0F294A]/20 bg-white focus:border-[#0F294A] focus:outline-none"
                  />
                  <input
                    type="password"
                    required
                    minLength={10}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    className="w-full px-4 py-2.5 rounded-xl text-sm border border-[#0F294A]/20 bg-white focus:border-[#0F294A] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 px-6 rounded-xl text-xs font-semibold uppercase tracking-wider bg-[#0F294A] text-white hover:bg-[#1B4170] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Updating...' : 'Save New Password'}
                  </button>
                </form>
              ) : mfaChallenge ? (
                <form onSubmit={handleMfaSubmit} className="space-y-4">
                  <div className="p-4 rounded-xl bg-[#F7F6F1] border border-[#0F294A]/15 text-xs space-y-1">
                    <p className="font-semibold text-[#0F294A]">Two-Factor Verification Required</p>
                    <p className="text-[#525B66]">
                      Account <span className="font-mono">{mfaChallenge.email}</span> ({mfaChallenge.role}) requires a 6-digit TOTP code.
                    </p>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    maxLength={6}
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    className="w-full px-4 py-3 rounded-xl text-center text-xl font-mono tracking-[0.4em] border border-[#0F294A]/20 bg-white focus:border-[#0F294A] focus:outline-none"
                  />
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => void cancelMfaChallenge()}
                      className="px-4 py-3 rounded-xl text-xs font-semibold border border-[#0F294A]/20 text-[#0F294A] hover:bg-[#F7F6F1] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || totpCode.length !== 6}
                      className="flex-1 py-3 px-6 rounded-xl text-xs font-semibold uppercase tracking-wider bg-[#0F294A] text-white hover:bg-[#1B4170] disabled:opacity-60 cursor-pointer"
                    >
                      {submitting ? 'Verifying...' : 'Verify & Enter Portal'}
                    </button>
                  </div>
                </form>
              ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="portal-email"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#525B66] mb-1.5"
                  >
                    School Email Address
                  </label>
                  <input
                    id="portal-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@royalinternationalschooldelhi.in"
                    className="w-full px-4 py-2.5 rounded-xl text-sm border border-[#0F294A]/20 bg-white focus:border-[#0F294A] focus:outline-none"
                  />
                </div>

                {!resetMode && (
                  <div>
                    <label
                      htmlFor="portal-password"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#525B66] mb-1.5"
                    >
                      {isSupabaseMode
                        ? 'Password'
                        : hasClaimed
                        ? 'Session Passphrase'
                        : 'Set Session Passphrase (min. 8 characters)'}
                    </label>
                    <input
                      id="portal-password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-4 py-2.5 rounded-xl text-sm border border-[#0F294A]/20 bg-white focus:border-[#0F294A] focus:outline-none"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between gap-4 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setResetMode((prev) => !prev);
                      setErrorMsg(null);
                      setStatusMsg(null);
                    }}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#1B4170] hover:underline cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{resetMode ? 'Back to Sign In' : 'Forgot / Reset Password?'}</span>
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 px-6 rounded-xl text-xs font-semibold uppercase tracking-wider bg-[#0F294A] text-white hover:bg-[#1B4170] disabled:opacity-60 transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <Lock className="w-4 h-4 text-[#D4AD60]" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Please wait...'
                      : resetMode
                      ? 'Send Password Reset Email'
                      : isSupabaseMode
                      ? `Sign In as ${activeRoleCard.title}`
                      : hasClaimed
                      ? 'Unlock Session Workspace'
                      : 'Claim Session Passphrase & Sign In'}
                  </span>
                </button>
              </form>
              )}
            </div>

            <p className="text-[11px] text-[#525B66] pt-4 border-t border-[#0F294A]/10">
              Role-based access control is enforced across routes and Supabase Row Level Security
              (RLS). Need account setup assistance? Contact {data.settings.email}.
            </p>
          </div>
        </motion.div>
      </div>

      <p className="text-center text-xs text-[#F7F6F1]/60 mt-8">
        © {new Date().getFullYear()} {data.settings.school_name} · Kotla Vihar Phase II, New Delhi
      </p>
    </div>
  );
};
