import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import {
  type MfaEnrollmentResult,
  type MfaFactorSummary,
  useAuth,
} from '../../context/AuthContext';

interface AccountSecurityPanelProps {
  open: boolean;
  onClose: () => void;
}

export const AccountSecurityPanel: React.FC<AccountSecurityPanelProps> = ({ open, onClose }) => {
  const {
    user,
    isSupabaseMode,
    isSensitiveRole,
    listMfaFactors,
    enrollMfa,
    verifyMfaEnrollment,
    unenrollMfa,
    updatePassword,
    signOutGlobal,
    getIdleTimeoutMs,
  } = useAuth();

  const [factors, setFactors] = useState<MfaFactorSummary[]>([]);
  const [enrollment, setEnrollment] = useState<MfaEnrollmentResult | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadFactors = useCallback(async () => {
    if (!isSupabaseMode) {
      setFactors([]);
      return;
    }
    try {
      const list = await listMfaFactors();
      setFactors(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load MFA factors.');
    }
  }, [isSupabaseMode, listMfaFactors]);

  useEffect(() => {
    if (open) {
      setErrorMsg(null);
      setStatusMsg(null);
      void loadFactors();
    }
  }, [open, loadFactors]);

  if (!open || !user) return null;

  const sensitive = isSensitiveRole(user.role);
  const idleMinutes = Math.round(getIdleTimeoutMs(user.role) / 60000);
  const hasVerifiedMfa = factors.some((f) => f.status === 'verified');

  const handleStartEnroll = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const result = await enrollMfa(`RIS ${user.role} Authenticator`);
      setEnrollment(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start MFA enrollment.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollment) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await verifyMfaEnrollment(enrollment.factorId, totpCode);
      setEnrollment(null);
      setTotpCode('');
      setStatusMsg('Two-factor authentication (TOTP) is now active on this account.');
      await loadFactors();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnenroll = async (factorId: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await unenrollMfa(factorId);
      setStatusMsg('Authenticator factor removed.');
      await loadFactors();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove MFA factor.');
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await updatePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setStatusMsg('Account password updated securely.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Account Security & Sessions"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-[#0F294A]/15"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-[#091B33] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#D4AD60]" aria-hidden="true" />
            <div>
              <h2 className="font-serif text-lg font-semibold">Account Security &amp; MFA</h2>
              <p className="text-[11px] text-[#F7F6F1]/75 font-mono">
                {user.email} · {user.role.toUpperCase()}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close security panel"
            className="p-1.5 rounded-lg text-white/75 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
              {statusMsg}
            </div>
          )}

          {/* Session Verification Summary */}
          <section className="rounded-xl bg-[#F7F6F1] border border-[#0F294A]/10 p-4 space-y-2 text-xs">
            <p className="font-semibold uppercase tracking-wider text-[#0F294A]">
              Active Session Verification
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[#525B66]">
              <div>
                Auth Mode:{' '}
                <strong className="text-[#0F294A]">
                  {isSupabaseMode ? 'Supabase Auth (PKCE)' : 'Demo Mode (Local)'}
                </strong>
              </div>
              <div>
                Assurance Level:{' '}
                <strong className="text-[#0F294A] uppercase">{user.aal}</strong>
              </div>
              <div>
                Linked Record:{' '}
                <strong className="font-mono text-[#0F294A]">{user.linkedEntityId}</strong>
              </div>
              <div>
                Idle Timeout:{' '}
                <strong className="text-[#0F294A]">{idleMinutes} minutes</strong>
              </div>
            </div>
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#0F294A]/10">
              <span className="inline-flex items-center gap-1.5 text-emerald-800 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                {user.linkedRecordVerified
                  ? 'Directory record linkage verified'
                  : 'Pending directory linkage'}
              </span>
              <button
                type="button"
                onClick={() => void signOutGlobal()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Revoke All Sessions</span>
              </button>
            </div>
          </section>

          {/* MFA Section */}
          <section className="rounded-xl border border-[#0F294A]/12 p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#0F294A]" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-semibold text-[#0F294A]">
                    Two-Factor Authentication (TOTP)
                  </h3>
                  <p className="text-xs text-[#525B66]">
                    {sensitive
                      ? 'Recommended & enforced for Super Admin, Admin, Principal, and Accountant roles.'
                      : 'Optional extra protection via Google Authenticator, Authy, or 1Password.'}
                  </p>
                </div>
              </div>
              {sensitive && !hasVerifiedMfa && isSupabaseMode && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold uppercase shrink-0">
                  <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                  Action Needed
                </span>
              )}
            </div>

            {!isSupabaseMode ? (
              <div className="p-3 rounded-lg bg-[#ECE9DF] text-xs text-[#0F294A]">
                Demo Mode notice: Real TOTP MFA enrollment activates automatically when Supabase
                credentials (`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`) are configured in
                Production Mode.
              </div>
            ) : (
              <>
                {factors.length > 0 && (
                  <ul className="space-y-2">
                    {factors.map((f) => (
                      <li
                        key={f.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#F7F6F1] text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#0F294A]">{f.friendlyName}</p>
                          <p className="text-[#525B66] font-mono">
                            Status: {f.status} · Added {new Date(f.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleUnenroll(f.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {enrollment ? (
                  <form onSubmit={handleVerifyEnroll} className="space-y-3 pt-2">
                    <div className="flex flex-col sm:flex-row items-center gap-4 bg-[#F7F6F1] p-3 rounded-xl">
                      <img
                        src={enrollment.qrCode}
                        alt="TOTP Authenticator QR Code"
                        className="w-32 h-32 rounded-lg border border-[#0F294A]/15 bg-white p-1"
                      />
                      <div className="text-xs space-y-1.5 min-w-0">
                        <p className="font-semibold text-[#0F294A]">
                          Scan this QR code in your authenticator app
                        </p>
                        <p className="text-[#525B66]">
                          Manual setup key:{' '}
                          <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-[#0F294A]/10 break-all">
                            {enrollment.secret}
                          </code>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={totpCode}
                        onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="6-digit code"
                        className="flex-1 px-3 py-2 rounded-lg border border-[#0F294A]/20 text-sm font-mono tracking-widest focus:border-[#0F294A] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={busy || totpCode.length !== 6}
                        className="px-4 py-2 rounded-lg bg-[#0F294A] text-white text-xs font-semibold hover:bg-[#1B4170] disabled:opacity-60 cursor-pointer"
                      >
                        Verify &amp; Activate
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleStartEnroll()}
                    className="px-4 py-2 rounded-lg bg-[#0F294A] text-white text-xs font-semibold hover:bg-[#1B4170] disabled:opacity-60 cursor-pointer"
                  >
                    + Enroll Authenticator App (TOTP)
                  </button>
                )}
              </>
            )}
          </section>

          {/* Password Update */}
          <section className="rounded-xl border border-[#0F294A]/12 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#0F294A]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#0F294A]">Change Password</h3>
            </div>
            {!isSupabaseMode ? (
              <p className="text-xs text-[#525B66]">
                Password rotation is managed through Supabase Auth in Production Mode.
              </p>
            ) : (
              <form onSubmit={handlePasswordUpdate} className="space-y-2.5">
                <input
                  type="password"
                  required
                  minLength={10}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min. 10 characters)"
                  className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 text-xs focus:border-[#0F294A] focus:outline-none"
                />
                <input
                  type="password"
                  required
                  minLength={10}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 text-xs focus:border-[#0F294A] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg border border-[#0F294A] text-[#0F294A] text-xs font-semibold hover:bg-[#0F294A] hover:text-white transition-colors cursor-pointer"
                >
                  Update Password
                </button>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
