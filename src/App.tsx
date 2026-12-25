import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  CalendarCheck2,
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  ScanBarcode,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut } from './lib/firebase';
import { COLLEGE_CREST_URL } from './lib/exports';
import { AuthScreen } from './components/AuthScreen';
import { MobileBarcodeScanner } from './components/MobileBarcodeScanner';
import { AdminOverview } from './components/admin/AdminOverview';
import { StudentsManager } from './components/admin/StudentsManager';
import { BarcodesManager } from './components/admin/BarcodesManager';
import { AttendanceManager } from './components/admin/AttendanceManager';
import { AdminRegisterLookup } from './components/admin/AdminRegisterLookup';
import { AcademicCalendarManager } from './components/admin/AcademicCalendarManager';
import { ReportsAnalytics } from './components/admin/ReportsAnalytics';
import { StaffAndSettings } from './components/admin/StaffAndSettings';
import { StudentPortal } from './components/student/StudentPortal';
import type { AppProfile, MetaBundle } from './types';

function usePathname() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');
  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const navigate = useCallback((to: string) => {
    if (window.location.pathname !== to) {
      window.history.pushState({}, '', to);
    }
    setPathname(to);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);
  return { pathname, navigate };
}

export default function App() {
  const { pathname, navigate } = usePathname();
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'forgot'>('login');
  const [profile, setProfile] = useState<AppProfile | null>(null);
  const [meta, setMeta] = useState<MetaBundle | null>(null);
  const [publicCollege, setPublicCollege] = useState<{
    collegeName: string;
    collegeSubtitle: string;
    departments: Array<{ id: string; code: string; name: string }>;
    academicYears: Array<{ id: string; label: string; isCurrent: boolean }>;
  }>({
    collegeName: 'National Institute of Engineering & Technology',
    collegeSubtitle: 'Autonomous · Accredited Engineering College',
    departments: [],
    academicYears: [],
  });
  const [unauthorizedEmail, setUnauthorizedEmail] = useState<string | null>(null);
  const [unauthorizedCode, setUnauthorizedCode] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  const loadPublicSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/public/settings');
      if (res.ok) {
        const json = await res.json();
        setPublicCollege({
          collegeName: json.collegeName,
          collegeSubtitle: json.collegeSubtitle,
          departments: Array.isArray(json.departments) ? json.departments : [],
          academicYears: Array.isArray(json.academicYears) ? json.academicYears : [],
        });
      }
    } catch {
      // keep defaults
    }
  }, []);

  const loadMetaAndProfile = useCallback(async () => {
    try {
      setAuthError(null);
      setUnauthorizedEmail(null);
      setUnauthorizedCode(null);
      const meRes = await authFetch('/api/auth/me');
      if (meRes.status === 403) {
        const json = await meRes.json().catch(() => ({}));
        setProfile(null);
        setUnauthorizedEmail(json.email || auth.currentUser?.email || '');
        setUnauthorizedCode(json.code || 'PERSONAL_EMAIL_BLOCKED');
        setAuthReady(true);
        return;
      }
      if (!meRes.ok) {
        const rawText = await meRes.text().catch(() => '');
        let serverError = '';
        try {
          const parsed = JSON.parse(rawText) as { error?: string };
          serverError = parsed.error || '';
        } catch {
          serverError = '';
        }
        throw new Error(
          serverError || `Failed to verify session (HTTP ${meRes.status}). Check Vercel function logs and DATABASE_URL.`,
        );
      }
      const meJson = (await meRes.json()) as { profile: AppProfile };
      setProfile(meJson.profile);

      const metaRes = await authFetch('/api/meta');
      if (metaRes.ok) {
        const metaJson = (await metaRes.json()) as MetaBundle;
        setMeta(metaJson);
      }

      // Redirect authenticated users off public root/login
      const p = window.location.pathname;
      if (meJson.profile.role === 'STUDENT') {
        if (!p.startsWith('/student')) {
          navigate('/student/dashboard');
        }
      } else {
        if (p === '/' || p === '/login' || p === '/unauthorized' || p.startsWith('/student')) {
          navigate('/admin/dashboard');
        }
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to connect to server.');
    } finally {
      setAuthReady(true);
    }
  }, [navigate]);

  useEffect(() => {
    void loadPublicSettings();
    const unsub = onAuthStateChanged(auth, (user) => {
      if (!user) {
        setProfile(null);
        setMeta(null);
        setUnauthorizedEmail(null);
        setAuthReady(true);
        return;
      }
      setAuthReady(false);
      void loadMetaAndProfile();
    });
    return () => unsub();
  }, [loadMetaAndProfile, loadPublicSettings]);

  const reloadMeta = useCallback(async () => {
    try {
      const metaRes = await authFetch('/api/meta');
      if (metaRes.ok) {
        const metaJson = (await metaRes.json()) as MetaBundle;
        setMeta(metaJson);
        setPublicCollege((prev) => ({
          ...prev,
          collegeName: metaJson.settings.collegeName,
          collegeSubtitle: metaJson.settings.collegeSubtitle,
          departments: metaJson.departments,
          academicYears: metaJson.academicYears,
        }));
      }
    } catch {
      // ignore
    }
  }, []);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-lg bg-white border border-slate-200 p-1.5 flex items-center justify-center">
            <img
              src={COLLEGE_CREST_URL}
              alt="Loading"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          <p className="text-xs font-medium text-slate-600">Loading CampusRoll...</p>
        </div>
      </div>
    );
  }

  if (unauthorizedEmail) {
    return (
      <AuthScreen
        collegeName={publicCollege.collegeName}
        collegeSubtitle={publicCollege.collegeSubtitle}
        mode="unauthorized"
        unauthorizedEmail={unauthorizedEmail}
        unauthorizedCode={unauthorizedCode}
        departments={publicCollege.departments}
        academicYears={publicCollege.academicYears}
        onModeChange={setAuthMode}
        onClaimSuccess={() => void loadMetaAndProfile()}
      />
    );
  }

  if (!profile || !meta) {
    return (
      <AuthScreen
        collegeName={publicCollege.collegeName}
        collegeSubtitle={publicCollege.collegeSubtitle}
        mode={authMode}
        errorMessage={authError}
        onModeChange={setAuthMode}
      />
    );
  }

  // Strictly route STUDENTS only to StudentPortal (no access to admin routes or scanner)
  if (profile.role === 'STUDENT') {
    const studentSection = pathname.includes('/profile')
      ? 'profile'
      : pathname.includes('/my-barcode')
      ? 'barcode'
      : pathname.includes('/attendance/register')
      ? 'register'
      : pathname.includes('/attendance')
      ? 'attendance'
      : pathname.includes('/reports')
      ? 'reports'
      : 'dashboard';

    return (
      <StudentPortal
        meta={meta}
        initialSection={studentSection}
        onNavigate={navigate}
      />
    );
  }

  // Admin / Staff Permissions
  const isAdmin = profile.role === 'ADMIN';
  const canScan = isAdmin || Boolean(profile.staffPermissions?.canScan);
  const canManageAttendance = isAdmin || Boolean(profile.staffPermissions?.canManageAttendance);
  const canViewReports = isAdmin || Boolean(profile.staffPermissions?.canViewReports);

  const navItems: Array<{
    label: string;
    path: string;
    icon: typeof LayoutDashboard;
    show: boolean;
  }> = [
    { label: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard, show: true },
    { label: 'Student Management', path: '/admin/students', icon: Users, show: true },
    { label: 'Add Student', path: '/admin/students/add', icon: UserPlus, show: isAdmin },
    { label: 'Barcode Management', path: '/admin/barcodes', icon: QrCode, show: true },
    { label: 'Scan Attendance', path: '/admin/scan-attendance', icon: ScanBarcode, show: canScan },
    { label: 'Attendance Management', path: '/admin/attendance', icon: CalendarCheck2, show: true },
    { label: 'Attendance Register', path: '/admin/attendance/register', icon: ClipboardList, show: true },
    { label: 'Academic Calendar', path: '/admin/academic-calendar', icon: CalendarDays, show: isAdmin },
    { label: 'Reports & Analytics', path: '/admin/reports', icon: BarChart3, show: canViewReports },
    { label: 'Staff Management', path: '/admin/staff', icon: ShieldCheck, show: isAdmin },
    { label: 'Settings', path: '/admin/settings', icon: Settings, show: isAdmin },
  ].filter((item) => item.show);

  const openStudentProfile = (id: string) => {
    setSelectedStudentId(id);
    navigate(`/admin/students/${id}`);
  };

  const renderAdminView = () => {
    if (pathname.startsWith('/admin/students/add')) {
      return isAdmin ? (
        <StudentsManager
          meta={meta}
          mode="add"
          canEdit={isAdmin}
          onDataChanged={() => setRefreshTick((t) => t + 1)}
          onModeChange={(m, id) => {
            if (m === 'list') navigate('/admin/students');
            else if (m === 'add') navigate('/admin/students/add');
            else if (m === 'profile' && id) openStudentProfile(id);
          }}
        />
      ) : (
        <div className="p-6 bg-white border border-slate-200 rounded-lg text-sm text-slate-700">
          Administrator privileges are required to register new students.
        </div>
      );
    }
    if (pathname.startsWith('/admin/students/') && pathname !== '/admin/students/') {
      const id = pathname.replace('/admin/students/', '').split('/')[0] || selectedStudentId;
      return (
        <StudentsManager
          meta={meta}
          mode="profile"
          selectedStudentId={id}
          canEdit={isAdmin}
          onDataChanged={() => setRefreshTick((t) => t + 1)}
          onModeChange={(m, sid) => {
            if (m === 'list') navigate('/admin/students');
            else if (m === 'add') navigate('/admin/students/add');
            else if (m === 'profile' && sid) openStudentProfile(sid);
          }}
        />
      );
    }
    if (pathname === '/admin/students') {
      return (
        <StudentsManager
          meta={meta}
          mode="list"
          canEdit={isAdmin}
          onDataChanged={() => setRefreshTick((t) => t + 1)}
          onModeChange={(m, id) => {
            if (m === 'list') navigate('/admin/students');
            else if (m === 'add') navigate('/admin/students/add');
            else if (m === 'profile' && id) openStudentProfile(id);
          }}
        />
      );
    }
    if (pathname === '/admin/barcodes') {
      return <BarcodesManager meta={meta} onOpenStudent={openStudentProfile} />;
    }
    if (pathname === '/admin/scan-attendance') {
      return canScan ? (
        <div className="space-y-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Mobile Barcode Attendance Scanner</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Real-time Code 128 camera scanning with duplicate prevention and instant verification
            </p>
          </div>
          <MobileBarcodeScanner
            sessions={meta.sessions}
            todayIST={meta.todayIST}
            onAttendanceRecorded={() => setRefreshTick((t) => t + 1)}
          />
        </div>
      ) : (
        <div className="p-6 bg-white border border-slate-200 rounded-lg text-sm text-slate-700">
          Scanner permission has not been granted to your account.
        </div>
      );
    }
    if (pathname === '/admin/attendance/register') {
      return (
        <AdminRegisterLookup
          meta={meta}
          canEdit={isAdmin}
          onDataChanged={() => setRefreshTick((t) => t + 1)}
        />
      );
    }
    if (pathname === '/admin/attendance') {
      return (
        <AttendanceManager
          meta={meta}
          canManage={canManageAttendance}
          isAdmin={isAdmin}
          refreshTick={refreshTick}
          onDataChanged={() => setRefreshTick((t) => t + 1)}
        />
      );
    }
    if (pathname === '/admin/academic-calendar' && isAdmin) {
      return <AcademicCalendarManager meta={meta} onMetaChanged={() => void reloadMeta()} />;
    }
    if (pathname === '/admin/reports' && canViewReports) {
      return <ReportsAnalytics meta={meta} />;
    }
    if (pathname === '/admin/staff' && isAdmin) {
      return <StaffAndSettings meta={meta} mode="staff" onMetaChanged={() => void reloadMeta()} />;
    }
    if (pathname === '/admin/settings' && isAdmin) {
      return <StaffAndSettings meta={meta} mode="settings" onMetaChanged={() => void reloadMeta()} />;
    }
    return (
      <AdminOverview
        onNavigate={navigate}
        onOpenStudent={openStudentProfile}
        refreshTick={refreshTick}
      />
    );
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0F2342] text-white">
      <div className="px-5 py-4 border-b border-white/10 flex items-center gap-3">
        <div className="w-9 h-9 rounded-md bg-white p-1 shrink-0 flex items-center justify-center">
          <img
            src={COLLEGE_CREST_URL}
            alt="College crest"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain"
          />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold leading-tight truncate">CampusRoll</p>
          <p className="text-[11px] text-blue-200 truncate">
            {isAdmin ? 'Admin Console' : 'Staff Console'}
          </p>
        </div>
      </div>

      <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.path ||
            (item.path === '/admin/students' && pathname.startsWith('/admin/students/') && pathname !== '/admin/students/add');
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => {
                navigate(item.path);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-white/15 text-white'
                  : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-2">
        <div className="px-2 py-1">
          <p className="text-xs font-semibold text-white truncate">{profile.fullName}</p>
          <p className="text-[11px] text-blue-200 truncate">{profile.email}</p>
        </div>
        <button
          type="button"
          onClick={() => void logOut()}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-xs font-medium text-blue-100/85 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-64 h-full shadow-xl">{sidebarContent}</div>
          <div className="flex-1 bg-slate-950/60" onClick={() => setMobileNavOpen(false)}>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="m-4 p-2 rounded-md bg-white text-slate-900"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sticky top-0 z-20 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-700 hover:bg-slate-100 rounded-md"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-sm font-semibold text-slate-900 truncate">
              {meta.settings.collegeName}
            </h1>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {canScan && pathname !== '/admin/scan-attendance' && (
              <button
                type="button"
                onClick={() => navigate('/admin/scan-attendance')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F2342] rounded-md hover:bg-[#17345E] cursor-pointer whitespace-nowrap"
              >
                <ScanBarcode className="w-3.5 h-3.5" />
                Scan
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              {renderAdminView()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
