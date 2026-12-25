import { useEffect, useState } from 'react';
import { ArrowLeft, Ban, Copy, ExternalLink, KeyRound, Link2, LogOut, UserPlus } from 'lucide-react';
import {
  auth,
  authFetch,
  checkRedirectSignInResult,
  isInAppBrowser,
  isTopLevelWindow,
  logOut,
  resetPassword,
  signInWithGoogle,
  signInWithGoogleRedirect,
} from '../lib/firebase';
import { COLLEGE_CREST_URL } from '../lib/exports';

const HERO_IMAGE_URL = '/src/assets/images/campus_architecture_hero_1798174860175.jpg';

function formatGoogleAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  const hostname = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
  switch (code) {
    case 'auth/unauthorized-domain':
      return `Domain "${hostname}" is not authorized for Google Sign-In. Add "${hostname}" in Firebase Console → Authentication → Settings → Authorized domains, or open the app using the authorized preview URL.`;
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing login. On mobile, try "Use redirect sign-in" below.';
    case 'auth/cancelled-popup-request':
      return 'Previous sign-in request was cancelled. Please tap Continue with Google once.';
    case 'auth/popup-blocked':
      return 'Popup blocked by mobile browser. Tap "Use redirect sign-in" below or allow popups.';
    case 'auth/web-storage-unsupported':
      return 'Browser storage is blocked. Turn off Private/Incognito mode or allow cookies and try again.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'Sign-in is not supported inside this browser view. Open this link directly in Chrome or Safari.';
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is disabled in Firebase Authentication settings.';
    case 'auth/network-request-failed':
      return 'Network error contacting Google Sign-In. Check your connection and try again.';
    case 'auth/invalid-api-key':
      return 'Firebase configuration API key is invalid or restricted for this domain.';
    default:
      return code
        ? `Unable to sign in with Google (${code}). Please try again.`
        : 'Unable to sign in with Google. Please try again.';
  }
}

interface PublicDept {
  id: string;
  code: string;
  name: string;
}

interface PublicYear {
  id: string;
  label: string;
  isCurrent: boolean;
}

interface AuthScreenProps {
  collegeName: string;
  collegeSubtitle: string;
  mode: 'login' | 'forgot' | 'unauthorized';
  unauthorizedEmail?: string;
  unauthorizedCode?: 'PERSONAL_EMAIL_BLOCKED' | 'STUDENT_NEEDS_REGISTRATION' | string | null;
  departments?: PublicDept[];
  academicYears?: PublicYear[];
  errorMessage?: string | null;
  onModeChange: (mode: 'login' | 'forgot') => void;
  onAuthSuccess?: () => void;
  onClaimSuccess?: () => void;
}

const YEAR_OPTIONS = ['1st Year', '2nd Year', '3rd Year', '4th Year'];
const SEMESTER_OPTIONS = [
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
  'Semester 5',
  'Semester 6',
  'Semester 7',
  'Semester 8',
];

export function AuthScreen({
  collegeName,
  collegeSubtitle,
  mode,
  unauthorizedEmail,
  unauthorizedCode,
  departments = [],
  academicYears = [],
  errorMessage,
  onModeChange,
  onAuthSuccess,
  onClaimSuccess,
}: AuthScreenProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetStatus, setResetStatus] = useState<string | null>(null);

  const inAppBrowser = isInAppBrowser();
  const canUseRedirect = isTopLevelWindow();

  // Institutional @amritasai.org.in onboarding state
  const [studentTab, setStudentTab] = useState<'register' | 'link'>('register');
  const [claimIdentifier, setClaimIdentifier] = useState('');
  const [claimCode, setClaimCode] = useState('');
  const [regForm, setRegForm] = useState({
    fullName: auth.currentUser?.displayName ?? '',
    rollNumber: (unauthorizedEmail ?? '').split('@')[0]?.toUpperCase() || '',
    phone: '',
    departmentId: departments[0]?.id ?? '',
    academicYearId: academicYears.find((y) => y.isCurrent)?.id ?? academicYears[0]?.id ?? '',
    year: '1st Year',
    semester: 'Semester 1',
    section: 'A',
  });
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const isAmritaSaiStudent =
    unauthorizedCode === 'STUDENT_NEEDS_REGISTRATION' ||
    Boolean(unauthorizedEmail && unauthorizedEmail.toLowerCase().endsWith('@amritasai.org.in'));

  useEffect(() => {
    let active = true;
    checkRedirectSignInResult()
      .then((res) => {
        if (active && res?.user) {
          onAuthSuccess?.();
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setLocalError(formatGoogleAuthError(err));
        }
      });
    return () => {
      active = false;
    };
  }, [onAuthSuccess]);

  const handleGoogleLogin = async () => {
    setSigningIn(true);
    setLocalError(null);
    try {
      const result = await signInWithGoogle();
      if (result) {
        onAuthSuccess?.();
      }
    } catch (err: unknown) {
      setLocalError(formatGoogleAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleGoogleRedirectLogin = async () => {
    setSigningIn(true);
    setLocalError(null);
    try {
      await signInWithGoogleRedirect();
    } catch (err: unknown) {
      setLocalError(formatGoogleAuthError(err));
      setSigningIn(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // ignore clipboard errors on restricted views
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) return;
    setSigningIn(true);
    setLocalError(null);
    setResetStatus(null);
    try {
      await resetPassword(resetEmail.trim());
      setResetStatus(
        'If an email/password account exists for this address, a password reset link has been sent.',
      );
    } catch {
      setLocalError(
        'Accounts on this portal use Google Sign-In. Please manage your password through your Google account.',
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleClaimStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!claimIdentifier.trim() || !claimCode.trim()) return;
    setSubmitting(true);
    setActionError(null);
    try {
      const res = await authFetch('/api/auth/claim-student', {
        method: 'POST',
        body: JSON.stringify({
          identifier: claimIdentifier.trim(),
          verificationCode: claimCode.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(json.error || 'Could not link student profile. Check your details.');
        return;
      }
      onClaimSuccess?.();
    } catch {
      setActionError('Network error while linking your student profile. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAmritaSaiRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setActionError(null);
    try {
      const deptId = regForm.departmentId || departments[0]?.id;
      const ayId = regForm.academicYearId || academicYears.find((y) => y.isCurrent)?.id || academicYears[0]?.id;
      const res = await authFetch('/api/auth/register-amritasai-student', {
        method: 'POST',
        body: JSON.stringify({
          ...regForm,
          departmentId: deptId,
          academicYearId: ayId,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(json.error || 'Unable to complete registration. Please check your details.');
        return;
      }
      onClaimSuccess?.();
    } catch {
      setActionError('Network error while registering. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const displayedError = localError || errorMessage;

  return (
    <div className="min-h-[100dvh] bg-[#F8FAFC] grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left Institutional Visual Panel */}
      <div className="hidden lg:block lg:col-span-6 relative overflow-hidden bg-[#0F2342]">
        <img
          src={HERO_IMAGE_URL}
          alt={collegeName}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09162B]/95 via-[#0F2342]/45 to-transparent" />
        <div className="absolute bottom-0 inset-x-0 p-10 text-white space-y-3">
          <p className="text-xs font-medium tracking-wider text-blue-200">
            Smart Campus Attendance System
          </p>
          <h1 className="text-3xl font-bold leading-tight text-balance max-w-lg">
            Automated Code 128 barcode verification and digital attendance registers.
          </h1>
          <p className="text-sm text-blue-100/90 max-w-md leading-relaxed">
            Amrita Sai students sign in exclusively with their official @amritasai.org.in email address.
          </p>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-5">
          {/* Crest & Institution Name */}
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-lg bg-white border border-slate-200 p-1.5 shrink-0 flex items-center justify-center">
              <img
                src={COLLEGE_CREST_URL}
                alt="College crest"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-[#0F2342] leading-tight">
                {collegeName}
              </h2>
              <p className="text-xs text-slate-500 truncate mt-0.5">{collegeSubtitle}</p>
            </div>
          </div>

          {mode === 'unauthorized' && !isAmritaSaiStudent ? (
            /* STRICT BLOCK FOR PERSONAL EMAILS */
            <div className="bg-white border border-red-200 rounded-xl p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-red-50 border border-red-200 flex items-center justify-center text-red-700 shrink-0">
                  <Ban className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Personal Email Not Allowed</h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    You signed in with{' '}
                    <span className="font-mono font-semibold text-slate-900">
                      {unauthorizedEmail || 'a personal email'}
                    </span>
                    . Student accounts are restricted exclusively to official{' '}
                    <span className="font-mono font-semibold text-[#0F2342]">@amritasai.org.in</span>{' '}
                    email addresses.
                  </p>
                  <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
                    Please sign out and sign in with your Amrita Sai college Google account. If you are Staff or Admin, ask an administrator to authorize this email in Staff Management.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void logOut()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F2342] rounded-lg hover:bg-[#17345E] transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sign Out &amp; Use @amritasai.org.in
              </button>
            </div>
          ) : mode === 'unauthorized' && isAmritaSaiStudent ? (
            /* VERIFIED @amritasai.org.in STUDENT ONBOARDING */
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Welcome, Amrita Sai Student</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Verified college email:{' '}
                  <span className="font-mono font-semibold text-[#0F2342]">{unauthorizedEmail}</span>
                </p>
              </div>

              <div className="inline-flex w-full p-1 bg-slate-100 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setStudentTab('register');
                    setActionError(null);
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    studentTab === 'register'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  New Registration
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStudentTab('link');
                    setActionError(null);
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    studentTab === 'link'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Link Existing Roll No
                </button>
              </div>

              {actionError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-2.5">
                  {actionError}
                </p>
              )}

              {studentTab === 'register' ? (
                <form onSubmit={(e) => void handleAmritaSaiRegister(e)} className="space-y-2.5 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                      <input
                        type="text"
                        required
                        value={regForm.fullName}
                        onChange={(e) => setRegForm((p) => ({ ...p, fullName: e.target.value }))}
                        placeholder="Your full name"
                        className="w-full px-3 py-2 border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Roll Number *</label>
                      <input
                        type="text"
                        required
                        value={regForm.rollNumber}
                        onChange={(e) =>
                          setRegForm((p) => ({ ...p, rollNumber: e.target.value.toUpperCase() }))
                        }
                        placeholder="e.g. 24AJ1A4231"
                        className="w-full px-3 py-2 font-mono border border-slate-300 rounded-md"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Phone Number *</label>
                      <input
                        type="tel"
                        required
                        value={regForm.phone}
                        onChange={(e) => setRegForm((p) => ({ ...p, phone: e.target.value }))}
                        placeholder="+91 98765 43210"
                        className="w-full px-3 py-2 font-mono border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Branch *</label>
                      <select
                        required
                        value={regForm.departmentId || departments[0]?.id || ''}
                        onChange={(e) => setRegForm((p) => ({ ...p, departmentId: e.target.value }))}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                      >
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.code} — {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Year</label>
                      <select
                        value={regForm.year}
                        onChange={(e) => setRegForm((p) => ({ ...p, year: e.target.value }))}
                        className="w-full px-2 py-2 bg-white border border-slate-300 rounded-md"
                      >
                        {YEAR_OPTIONS.map((y) => (
                          <option key={y} value={y}>{y}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Semester</label>
                      <select
                        value={regForm.semester}
                        onChange={(e) => setRegForm((p) => ({ ...p, semester: e.target.value }))}
                        className="w-full px-2 py-2 bg-white border border-slate-300 rounded-md"
                      >
                        {SEMESTER_OPTIONS.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Section</label>
                      <input
                        type="text"
                        required
                        value={regForm.section}
                        onChange={(e) =>
                          setRegForm((p) => ({ ...p, section: e.target.value.toUpperCase() }))
                        }
                        placeholder="A"
                        className="w-full px-2 py-2 border border-slate-300 rounded-md"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full mt-1 px-4 py-2.5 text-xs font-semibold text-white bg-[#0F2342] rounded-lg hover:bg-[#17345E] transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Creating Profile & Barcode...' : 'Complete Registration & Generate Barcode'}
                  </button>
                </form>
              ) : (
                <form onSubmit={(e) => void handleClaimStudent(e)} className="space-y-2.5 text-xs">
                  <p className="text-[11px] text-slate-500">
                    If the admin already added your roll number, verify it using your Barcode Code or registered Phone Number.
                  </p>
                  <input
                    type="text"
                    required
                    value={claimIdentifier}
                    onChange={(e) => setClaimIdentifier(e.target.value)}
                    placeholder="Roll Number or Student ID (e.g. 24AJ1A4231)"
                    className="w-full px-3 py-2 font-mono bg-white border border-slate-300 rounded-md"
                  />
                  <input
                    type="text"
                    required
                    value={claimCode}
                    onChange={(e) => setClaimCode(e.target.value)}
                    placeholder="Barcode Code or Registered Phone Number"
                    className="w-full px-3 py-2 font-mono bg-white border border-slate-300 rounded-md"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full px-4 py-2.5 text-xs font-semibold text-white bg-[#0F2342] rounded-lg hover:bg-[#17345E] transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Verifying...' : 'Verify & Link Student Profile'}
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={() => void logOut()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out and Switch Account
              </button>
            </div>
          ) : mode === 'forgot' ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <button
                type="button"
                onClick={() => onModeChange('login')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to sign in
              </button>
              <div className="flex items-center gap-2.5">
                <KeyRound className="w-5 h-5 text-[#0F2342]" />
                <h3 className="text-lg font-bold text-slate-900">Password Recovery</h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                This portal uses institutional Google Sign-In. If your account uses an email password, enter your address below to receive a reset link.
              </p>
              <form onSubmit={handleResetPassword} className="space-y-3">
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="rollnumber@amritasai.org.in"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2342]/20"
                />
                <button
                  type="submit"
                  disabled={signingIn}
                  className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-[#0F2342] rounded-lg hover:bg-[#17345E] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {signingIn ? 'Sending...' : 'Send Reset Link'}
                </button>
              </form>
              {resetStatus && (
                <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md p-3">
                  {resetStatus}
                </p>
              )}
              {displayedError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-3">
                  {displayedError}
                </p>
              )}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div>
                <h3 className="text-xl font-bold text-slate-900">Sign in to CampusRoll</h3>
                <p className="text-sm text-slate-600 mt-1">
                  Students must sign in with their official{' '}
                  <span className="font-mono font-semibold text-[#0F2342]">@amritasai.org.in</span>{' '}
                  college email. Personal emails are not permitted for student accounts.
                </p>
              </div>

              {inAppBrowser && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-md text-xs text-amber-900 space-y-2">
                  <div className="flex items-start gap-2">
                    <ExternalLink className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                    <p className="leading-relaxed">
                      Google Sign-In is blocked inside in-app browsers (WhatsApp, Instagram, etc.). Tap the menu and choose <strong>Open in Chrome / Safari</strong>.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyLink()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold bg-white border border-amber-300 rounded text-amber-900 hover:bg-amber-100 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    {copiedUrl ? 'Link Copied' : 'Copy Link'}
                  </button>
                </div>
              )}

              {displayedError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 space-y-2">
                  <p>{displayedError}</p>
                </div>
              )}

              <button
                type="button"
                onClick={() => void handleGoogleLogin()}
                disabled={signingIn}
                className="w-full inline-flex items-center justify-center gap-3 px-4 py-3 text-sm font-semibold text-white bg-[#0F2342] rounded-lg hover:bg-[#17345E] transition-colors disabled:opacity-60 cursor-pointer min-h-[46px]"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.73h5.51c-.24 1.29-.96 2.38-2.05 3.12v2.6h3.32c1.94-1.79 3.06-4.42 3.06-7.55 0-.62-.06-1.22-.16-1.8z"
                  />
                  <path
                    fill="#93C5FD"
                    d="M12.17 22c2.77 0 5.1-.92 6.8-2.45l-3.32-2.6c-.92.62-2.1.99-3.48.99-2.67 0-4.93-1.8-5.74-4.22H3.01v2.68C4.7 19.75 8.16 22 12.17 22z"
                  />
                  <path
                    fill="#DBEAFE"
                    d="M6.43 13.72a5.88 5.88 0 0 1 0-3.74V7.3H3.01a9.87 9.87 0 0 0 0 9.1l3.42-2.68z"
                  />
                  <path
                    fill="#FFFFFF"
                    d="M12.17 6.06c1.51 0 2.86.52 3.93 1.54l2.95-2.95C17.26 2.98 14.94 2 12.17 2 8.16 2 4.7 4.25 3.01 7.3l3.42 2.68c.81-2.42 3.07-3.92 5.74-3.92z"
                  />
                </svg>
                {signingIn ? 'Signing in...' : 'Continue with Google'}
              </button>

              {canUseRedirect && displayedError && (
                <button
                  type="button"
                  onClick={() => void handleGoogleRedirectLogin()}
                  disabled={signingIn}
                  className="w-full px-4 py-2.5 text-xs font-semibold text-[#0F2342] bg-slate-50 border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  Use redirect sign-in instead (recommended on mobile)
                </button>
              )}

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Amrita Sai @amritasai.org.in portal</span>
                <button
                  type="button"
                  onClick={() => onModeChange('forgot')}
                  className="font-medium text-[#0F2342] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
            </div>
          )}

          <p className="text-xs text-slate-500 leading-relaxed">
            Administrators and authorized staff manage scanning and records. Students access their personal barcode, ID card, and digital annual attendance register using their @amritasai.org.in account.
          </p>
        </div>
      </div>
    </div>
  );
}
