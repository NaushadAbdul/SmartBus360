import type { Request, Response, NextFunction } from 'express';
import { eq, sql } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { profiles, students, type StaffPermissions, type UserRole } from '../db/schema.ts';

export const STUDENT_EMAIL_DOMAIN = 'amritasai.org.in';

export function isAmritaSaiEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return normalized.endsWith(`@${STUDENT_EMAIL_DOMAIN}`) && normalized.indexOf('@') > 0;
}

export interface AppProfile {
  id: string;
  uid: string | null;
  email: string;
  fullName: string;
  role: UserRole;
  staffPermissions: StaffPermissions | null;
  isActive: boolean;
  linkedStudentId: string | null;
}

export interface AuthRequest extends Request {
  authProfile?: AppProfile;
  firebaseEmail?: string;
  firebaseUid?: string;
  firebaseName?: string;
}

const DEFAULT_STAFF_PERMS: StaffPermissions = {
  canScan: true,
  canManageAttendance: false,
  canViewReports: false,
};

function parseAdminEmailsEnv(): string[] {
  const raw = process.env['ADMIN_EMAILS'] ?? '';
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

async function resolveOrLinkProfile(
  uid: string,
  rawEmail: string,
  displayName: string,
): Promise<AppProfile | null> {
  const email = rawEmail.trim().toLowerCase();

  // 1. Existing profile by Firebase UID
  const byUid = await db.select().from(profiles).where(eq(profiles.uid, uid)).limit(1);
  if (byUid.length > 0) {
    const p = byUid[0];
    if (!p.isActive) return null;
    const stu = await db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.profileId, p.id))
      .limit(1);
    return {
      id: p.id,
      uid: p.uid,
      email: p.email,
      fullName: p.fullName,
      role: p.role,
      staffPermissions: p.staffPermissions ?? DEFAULT_STAFF_PERMS,
      isActive: p.isActive,
      linkedStudentId: stu[0]?.id ?? null,
    };
  }

  // 2. Pre-registered profile by email (Admin-added Staff or Student)
  const byEmail = await db
    .select()
    .from(profiles)
    .where(sql`LOWER(${profiles.email}) = ${email}`)
    .limit(1);
  if (byEmail.length > 0) {
    const p = byEmail[0];
    if (!p.isActive) return null;
    const updated = await db
      .update(profiles)
      .set({
        uid,
        fullName: p.fullName || displayName || email.split('@')[0],
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, p.id))
      .returning();
    const row = updated[0];
    const stu = await db
      .select({ id: students.id })
      .from(students)
      .where(sql`LOWER(${students.email}) = ${email}`)
      .limit(1);
    if (stu[0] && row.role === 'STUDENT') {
      await db
        .update(students)
        .set({ profileId: row.id })
        .where(eq(students.id, stu[0].id));
    }
    return {
      id: row.id,
      uid: row.uid,
      email: row.email,
      fullName: row.fullName,
      role: row.role,
      staffPermissions: row.staffPermissions ?? DEFAULT_STAFF_PERMS,
      isActive: row.isActive,
      linkedStudentId: stu[0]?.id ?? null,
    };
  }

  // 3. Matching pre-registered Student record by email (strictly @amritasai.org.in only)
  if (isAmritaSaiEmail(email)) {
    const stuMatch = await db
      .select()
      .from(students)
      .where(sql`LOWER(${students.email}) = ${email}`)
      .limit(1);
    if (stuMatch.length > 0) {
      const st = stuMatch[0];
      const inserted = await db
        .insert(profiles)
        .values({
          uid,
          email,
          fullName: st.fullName,
          role: 'STUDENT',
          isActive: st.status === 'ACTIVE',
        })
        .onConflictDoUpdate({
          target: profiles.email,
          set: { uid, updatedAt: new Date() },
        })
        .returning();
      const row = inserted[0];
      await db.update(students).set({ profileId: row.id }).where(eq(students.id, st.id));
      if (!row.isActive) return null;
      return {
        id: row.id,
        uid: row.uid,
        email: row.email,
        fullName: row.fullName,
        role: row.role,
        staffPermissions: null,
        isActive: row.isActive,
        linkedStudentId: st.id,
      };
    }
  }

  // 4. First-run Admin bootstrap or ADMIN_EMAILS allowlist
  const adminCountRes = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(profiles)
    .where(eq(profiles.role, 'ADMIN'));
  const adminCount = adminCountRes[0]?.count ?? 0;
  const envAdmins = parseAdminEmailsEnv();

  if (adminCount === 0 || envAdmins.includes(email)) {
    const inserted = await db
      .insert(profiles)
      .values({
        uid,
        email,
        fullName: displayName || email.split('@')[0] || 'Administrator',
        role: 'ADMIN',
        staffPermissions: {
          canScan: true,
          canManageAttendance: true,
          canViewReports: true,
        },
        isActive: true,
      })
      .onConflictDoUpdate({
        target: profiles.email,
        set: { uid, role: 'ADMIN', updatedAt: new Date() },
      })
      .returning();
    const row = inserted[0];
    return {
      id: row.id,
      uid: row.uid,
      email: row.email,
      fullName: row.fullName,
      role: row.role,
      staffPermissions: row.staffPermissions ?? {
        canScan: true,
        canManageAttendance: true,
        canViewReports: true,
      },
      isActive: row.isActive,
      linkedStudentId: null,
    };
  }

  // Unregistered account
  return null;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is empty.' });
    return;
  }

  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(token);
  } catch (err) {
    console.error('Auth token verification error:', err);
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }

  const email = decoded.email;
  if (!email) {
    res.status(401).json({ error: 'Signed-in account has no verified email address.' });
    return;
  }

  req.firebaseUid = decoded.uid;
  req.firebaseEmail = email.toLowerCase();
  req.firebaseName = (decoded.name as string | undefined) || email.split('@')[0];

  try {
    const profile = await resolveOrLinkProfile(
      decoded.uid,
      email,
      req.firebaseName,
    );

    if (!profile) {
      const isInstitutional = isAmritaSaiEmail(req.firebaseEmail);
      res.status(403).json({
        error: isInstitutional
          ? 'Complete your Amrita Sai student registration or link your existing roll number to continue.'
          : `Personal email addresses are not allowed for student access. Please sign in with your official @${STUDENT_EMAIL_DOMAIN} email address.`,
        code: isInstitutional ? 'STUDENT_NEEDS_REGISTRATION' : 'PERSONAL_EMAIL_BLOCKED',
        email: req.firebaseEmail,
      });
      return;
    }

    // Block personal emails if somehow tied to a STUDENT profile
    if (profile.role === 'STUDENT' && !isAmritaSaiEmail(profile.email)) {
      res.status(403).json({
        error: `Personal email addresses are not allowed for student access. Please sign in with your official @${STUDENT_EMAIL_DOMAIN} email address.`,
        code: 'PERSONAL_EMAIL_BLOCKED',
        email: req.firebaseEmail,
      });
      return;
    }

    req.authProfile = profile;
    next();
  } catch (err) {
    const code = (err as { code?: string; cause?: { code?: string } })?.code
      ?? (err as { cause?: { code?: string } })?.cause?.code
      ?? '';
    console.error('Auth database lookup error:', err);
    const hint =
      code === '42P01'
        ? 'Database tables are missing. Run supabase/schema.sql in Supabase SQL Editor.'
        : code === '28P01'
          ? 'Database authentication failed. Check the password in DATABASE_URL.'
          : 'Unable to reach the database. Check DATABASE_URL in environment variables.';
    res.status(503).json({ error: hint });
  }
};

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const profile = req.authProfile;
    if (!profile) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(profile.role)) {
      res.status(403).json({ error: 'Access denied: insufficient permissions.' });
      return;
    }
    next();
  };
}

export function requireScannerAccess(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void {
  const profile = req.authProfile;
  if (!profile) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (profile.role === 'ADMIN') {
    next();
    return;
  }
  if (profile.role === 'STAFF' && profile.staffPermissions?.canScan) {
    next();
    return;
  }
  res.status(403).json({ error: 'Access denied: barcode scanner permission required.' });
}

export function requireManageAttendance(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void {
  const profile = req.authProfile;
  if (!profile) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (profile.role === 'ADMIN') {
    next();
    return;
  }
  if (profile.role === 'STAFF' && profile.staffPermissions?.canManageAttendance) {
    next();
    return;
  }
  res.status(403).json({ error: 'Access denied: attendance management permission required.' });
}

export function requireReportsAccess(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void {
  const profile = req.authProfile;
  if (!profile) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (profile.role === 'ADMIN') {
    next();
    return;
  }
  if (profile.role === 'STAFF' && profile.staffPermissions?.canViewReports) {
    next();
    return;
  }
  res.status(403).json({ error: 'Access denied: reports permission required.' });
}

// Lightweight per-user rate limiter for scan endpoints (60 req / min)
const scanBuckets = new Map<string, { count: number; resetAt: number }>();

export function scanRateLimit(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void {
  const key = req.authProfile?.id || req.ip || 'anon';
  const now = Date.now();
  const bucket = scanBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    scanBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  if (bucket.count >= 60) {
    res.status(429).json({
      error: 'Too many scan requests. Please wait a few seconds before scanning again.',
    });
    return;
  }
  bucket.count++;
  next();
}
