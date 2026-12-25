var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server.ts
import express from "express";
import crypto from "crypto";
import path2 from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { and, desc, eq as eq2, gte, inArray, lte, sql as sql2 } from "drizzle-orm";
import { z } from "zod";

// src/db/index.ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// src/db/schema.ts
var schema_exports = {};
__export(schema_exports, {
  academicCalendar: () => academicCalendar,
  academicYears: () => academicYears,
  attendance: () => attendance,
  attendanceAuditLogs: () => attendanceAuditLogs,
  attendanceSessions: () => attendanceSessions,
  barcodes: () => barcodes,
  collegeSettings: () => collegeSettings,
  departments: () => departments,
  profiles: () => profiles,
  scanLogs: () => scanLogs,
  students: () => students
});
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from "drizzle-orm/pg-core";
var profiles = pgTable(
  "profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    uid: text("uid").unique(),
    email: text("email").notNull().unique(),
    fullName: text("full_name").notNull(),
    role: text("role").$type().notNull().default("STUDENT"),
    staffPermissions: jsonb("staff_permissions").$type().default({
      canScan: true,
      canManageAttendance: false,
      canViewReports: false
    }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull()
  },
  (table) => [index("profiles_role_idx").on(table.role)]
);
var departments = pgTable("departments", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var academicYears = pgTable("academic_years", {
  id: uuid("id").defaultRandom().primaryKey(),
  label: text("label").notNull().unique(),
  startDate: text("start_date").notNull(),
  endDate: text("end_date").notNull(),
  isCurrent: boolean("is_current").notNull().default(false),
  weeklyHolidayDays: jsonb("weekly_holiday_days").$type().notNull().default([0]),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var students = pgTable(
  "students",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: text("student_id").notNull().unique(),
    profileId: uuid("profile_id").references(() => profiles.id, { onDelete: "set null" }),
    fullName: text("full_name").notNull(),
    rollNumber: text("roll_number").notNull().unique(),
    email: text("email").notNull().unique(),
    phone: text("phone").notNull(),
    photoUrl: text("photo_url"),
    departmentId: uuid("department_id").references(() => departments.id, { onDelete: "restrict" }).notNull(),
    academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "restrict" }).notNull(),
    year: text("year").notNull(),
    semester: text("semester").notNull(),
    section: text("section").notNull(),
    dateOfBirth: text("date_of_birth"),
    admissionYear: integer("admission_year").notNull(),
    status: text("status").$type().notNull().default("ACTIVE"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull()
  },
  (table) => [
    index("students_department_idx").on(table.departmentId),
    index("students_academic_year_idx").on(table.academicYearId),
    index("students_status_idx").on(table.status)
  ]
);
var barcodes = pgTable(
  "barcodes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id").references(() => students.id, { onDelete: "cascade" }).notNull().unique(),
    barcodeValue: text("barcode_value").notNull().unique(),
    barcodeFormat: text("barcode_format").notNull().default("CODE128"),
    status: text("status").$type().notNull().default("ACTIVE"),
    createdAt: timestamp("created_at").defaultNow().notNull()
  },
  (table) => [index("barcodes_value_idx").on(table.barcodeValue)]
);
var attendanceSessions = pgTable("attendance_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  code: text("code").notNull().unique(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  isDefault: boolean("is_default").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var attendance = pgTable(
  "attendance",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id").references(() => students.id, { onDelete: "cascade" }).notNull(),
    attendanceDate: text("attendance_date").notNull(),
    sessionId: uuid("session_id").references(() => attendanceSessions.id, { onDelete: "restrict" }).notNull(),
    status: text("status").$type().notNull().default("PRESENT"),
    markedBy: uuid("marked_by").references(() => profiles.id, { onDelete: "set null" }),
    markedAt: timestamp("marked_at").defaultNow().notNull(),
    source: text("source").$type().notNull().default("BARCODE_SCAN"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull()
  },
  (table) => [
    uniqueIndex("attendance_student_date_session_uidx").on(
      table.studentId,
      table.attendanceDate,
      table.sessionId
    ),
    index("attendance_date_idx").on(table.attendanceDate),
    index("attendance_student_idx").on(table.studentId)
  ]
);
var academicCalendar = pgTable(
  "academic_calendar",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "cascade" }).notNull(),
    calendarDate: text("calendar_date").notNull(),
    dayType: text("day_type").$type().notNull(),
    title: text("title").notNull(),
    description: text("description"),
    isFinalized: boolean("is_finalized").notNull().default(false),
    finalizedAt: timestamp("finalized_at"),
    finalizedBy: uuid("finalized_by").references(() => profiles.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull()
  },
  (table) => [
    uniqueIndex("academic_calendar_year_date_uidx").on(
      table.academicYearId,
      table.calendarDate
    )
  ]
);
var scanLogs = pgTable(
  "scan_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    barcodeValue: text("barcode_value").notNull(),
    studentId: uuid("student_id").references(() => students.id, { onDelete: "set null" }),
    scannedBy: uuid("scanned_by").references(() => profiles.id, { onDelete: "set null" }),
    scannedAt: timestamp("scanned_at").defaultNow().notNull(),
    result: text("result").$type().notNull(),
    failureReason: text("failure_reason"),
    sessionId: uuid("session_id").references(() => attendanceSessions.id, { onDelete: "set null" }),
    attendanceDate: text("attendance_date")
  },
  (table) => [index("scan_logs_scanned_at_idx").on(table.scannedAt)]
);
var attendanceAuditLogs = pgTable(
  "attendance_audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    attendanceId: uuid("attendance_id").references(() => attendance.id, { onDelete: "set null" }),
    studentId: uuid("student_id").references(() => students.id, { onDelete: "cascade" }).notNull(),
    attendanceDate: text("attendance_date").notNull(),
    sessionId: uuid("session_id").references(() => attendanceSessions.id, { onDelete: "restrict" }).notNull(),
    previousStatus: text("previous_status"),
    newStatus: text("new_status").notNull(),
    changedBy: uuid("changed_by").references(() => profiles.id, { onDelete: "set null" }),
    changeReason: text("change_reason").notNull(),
    changedAt: timestamp("changed_at").defaultNow().notNull()
  },
  (table) => [index("audit_logs_changed_at_idx").on(table.changedAt)]
);
var collegeSettings = pgTable("college_settings", {
  id: uuid("id").defaultRandom().primaryKey(),
  key: text("key").notNull().unique().default("default"),
  collegeName: text("college_name").notNull().default("National Institute of Engineering & Technology"),
  collegeSubtitle: text("college_subtitle").notNull().default("Autonomous \xB7 Affiliated to State Technical University"),
  collegeCode: text("college_code").notNull().default("NIET"),
  timezone: text("timezone").notNull().default("Asia/Kolkata"),
  minAttendancePct: integer("min_attendance_pct").notNull().default(75),
  defaultSessionMode: text("default_session_mode").$type().notNull().default("SINGLE"),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});

// src/db/index.ts
function getValidatedDatabaseUrl() {
  const raw = process.env["DATABASE_URL"]?.trim().replace(/^["']|["']$/g, "");
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "postgres:" || parsed.protocol === "postgresql:") {
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}
var createPool = () => {
  if (!global._postgresPool) {
    const hasCloudSqlEnv = Boolean(
      process.env["SQL_HOST"] && process.env["SQL_USER"] && process.env["SQL_DB_NAME"]
    );
    const databaseUrl = hasCloudSqlEnv ? null : getValidatedDatabaseUrl();
    global._postgresPool = databaseUrl ? new Pool({
      connectionString: databaseUrl,
      ssl: { rejectUnauthorized: false },
      max: 5,
      connectionTimeoutMillis: 15e3
    }) : new Pool({
      host: process.env["SQL_HOST"],
      user: process.env["SQL_USER"],
      password: process.env["SQL_PASSWORD"],
      database: process.env["SQL_DB_NAME"],
      max: 10,
      connectionTimeoutMillis: 15e3
    });
    global._postgresPool.on("error", (err) => {
      console.error("Unexpected error on idle SQL pool client:", err);
    });
  }
  return global._postgresPool;
};
var pool = createPool();
var db = drizzle(pool, { schema: schema_exports });

// src/middleware/auth.ts
import { eq, sql } from "drizzle-orm";

// src/lib/firebase-admin.ts
import fs from "fs";
import path from "path";
import { initializeApp, getApps, getApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
function resolveFirebaseProjectId() {
  const fromEnv = process.env["FIREBASE_PROJECT_ID"]?.trim();
  if (fromEnv) return fromEnv;
  try {
    const configPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(configPath)) {
      const raw = JSON.parse(fs.readFileSync(configPath, "utf8"));
      if (raw.projectId) return raw.projectId;
    }
  } catch {
  }
  return "smartbus360-81a5c";
}
var adminApp = getApps().length ? getApp() : initializeApp({
  projectId: resolveFirebaseProjectId()
});
var adminAuth = getAuth(adminApp);

// src/middleware/auth.ts
var STUDENT_EMAIL_DOMAIN = "amritasai.org.in";
function isAmritaSaiEmail(email) {
  const normalized = email.trim().toLowerCase();
  return normalized.endsWith(`@${STUDENT_EMAIL_DOMAIN}`) && normalized.indexOf("@") > 0;
}
var DEFAULT_STAFF_PERMS = {
  canScan: true,
  canManageAttendance: false,
  canViewReports: false
};
function parseAdminEmailsEnv() {
  const raw = process.env["ADMIN_EMAILS"] ?? "";
  return raw.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
}
async function resolveOrLinkProfile(uid, rawEmail, displayName) {
  const email = rawEmail.trim().toLowerCase();
  const byUid = await db.select().from(profiles).where(eq(profiles.uid, uid)).limit(1);
  if (byUid.length > 0) {
    const p = byUid[0];
    if (!p.isActive) return null;
    const stu = await db.select({ id: students.id }).from(students).where(eq(students.profileId, p.id)).limit(1);
    return {
      id: p.id,
      uid: p.uid,
      email: p.email,
      fullName: p.fullName,
      role: p.role,
      staffPermissions: p.staffPermissions ?? DEFAULT_STAFF_PERMS,
      isActive: p.isActive,
      linkedStudentId: stu[0]?.id ?? null
    };
  }
  const byEmail = await db.select().from(profiles).where(sql`LOWER(${profiles.email}) = ${email}`).limit(1);
  if (byEmail.length > 0) {
    const p = byEmail[0];
    if (!p.isActive) return null;
    const updated = await db.update(profiles).set({
      uid,
      fullName: p.fullName || displayName || email.split("@")[0],
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq(profiles.id, p.id)).returning();
    const row = updated[0];
    const stu = await db.select({ id: students.id }).from(students).where(sql`LOWER(${students.email}) = ${email}`).limit(1);
    if (stu[0] && row.role === "STUDENT") {
      await db.update(students).set({ profileId: row.id }).where(eq(students.id, stu[0].id));
    }
    return {
      id: row.id,
      uid: row.uid,
      email: row.email,
      fullName: row.fullName,
      role: row.role,
      staffPermissions: row.staffPermissions ?? DEFAULT_STAFF_PERMS,
      isActive: row.isActive,
      linkedStudentId: stu[0]?.id ?? null
    };
  }
  if (isAmritaSaiEmail(email)) {
    const stuMatch = await db.select().from(students).where(sql`LOWER(${students.email}) = ${email}`).limit(1);
    if (stuMatch.length > 0) {
      const st = stuMatch[0];
      const inserted = await db.insert(profiles).values({
        uid,
        email,
        fullName: st.fullName,
        role: "STUDENT",
        isActive: st.status === "ACTIVE"
      }).onConflictDoUpdate({
        target: profiles.email,
        set: { uid, updatedAt: /* @__PURE__ */ new Date() }
      }).returning();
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
        linkedStudentId: st.id
      };
    }
  }
  const adminCountRes = await db.select({ count: sql`count(*)::int` }).from(profiles).where(eq(profiles.role, "ADMIN"));
  const adminCount = adminCountRes[0]?.count ?? 0;
  const envAdmins = parseAdminEmailsEnv();
  if (adminCount === 0 || envAdmins.includes(email)) {
    const inserted = await db.insert(profiles).values({
      uid,
      email,
      fullName: displayName || email.split("@")[0] || "Administrator",
      role: "ADMIN",
      staffPermissions: {
        canScan: true,
        canManageAttendance: true,
        canViewReports: true
      },
      isActive: true
    }).onConflictDoUpdate({
      target: profiles.email,
      set: { uid, role: "ADMIN", updatedAt: /* @__PURE__ */ new Date() }
    }).returning();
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
        canViewReports: true
      },
      isActive: row.isActive,
      linkedStudentId: null
    };
  }
  return null;
}
var requireAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Authentication required. Please sign in." });
    return;
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    res.status(401).json({ error: "Authentication token is empty." });
    return;
  }
  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(token);
  } catch (err) {
    console.error("Auth token verification error:", err);
    res.status(401).json({ error: "Session expired or invalid. Please sign in again." });
    return;
  }
  const email = decoded.email;
  if (!email) {
    res.status(401).json({ error: "Signed-in account has no verified email address." });
    return;
  }
  req.firebaseUid = decoded.uid;
  req.firebaseEmail = email.toLowerCase();
  req.firebaseName = decoded.name || email.split("@")[0];
  try {
    const profile = await resolveOrLinkProfile(
      decoded.uid,
      email,
      req.firebaseName
    );
    if (!profile) {
      const isInstitutional = isAmritaSaiEmail(req.firebaseEmail);
      res.status(403).json({
        error: isInstitutional ? "Complete your Amrita Sai student registration or link your existing roll number to continue." : `Personal email addresses are not allowed for student access. Please sign in with your official @${STUDENT_EMAIL_DOMAIN} email address.`,
        code: isInstitutional ? "STUDENT_NEEDS_REGISTRATION" : "PERSONAL_EMAIL_BLOCKED",
        email: req.firebaseEmail
      });
      return;
    }
    if (profile.role === "STUDENT" && !isAmritaSaiEmail(profile.email)) {
      res.status(403).json({
        error: `Personal email addresses are not allowed for student access. Please sign in with your official @${STUDENT_EMAIL_DOMAIN} email address.`,
        code: "PERSONAL_EMAIL_BLOCKED",
        email: req.firebaseEmail
      });
      return;
    }
    req.authProfile = profile;
    next();
  } catch (err) {
    const code = err?.code ?? err?.cause?.code ?? "";
    console.error("Auth database lookup error:", err);
    const hint = code === "42P01" ? "Database tables are missing. Run supabase/schema.sql in Supabase SQL Editor." : code === "28P01" ? "Database authentication failed. Check the password in DATABASE_URL." : "Unable to reach the database. Check DATABASE_URL in environment variables.";
    res.status(503).json({ error: hint });
  }
};
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    const profile = req.authProfile;
    if (!profile) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    if (!allowedRoles.includes(profile.role)) {
      res.status(403).json({ error: "Access denied: insufficient permissions." });
      return;
    }
    next();
  };
}
function requireScannerAccess(req, res, next) {
  const profile = req.authProfile;
  if (!profile) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  if (profile.role === "ADMIN") {
    next();
    return;
  }
  if (profile.role === "STAFF" && profile.staffPermissions?.canScan) {
    next();
    return;
  }
  res.status(403).json({ error: "Access denied: barcode scanner permission required." });
}
function requireManageAttendance(req, res, next) {
  const profile = req.authProfile;
  if (!profile) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  if (profile.role === "ADMIN") {
    next();
    return;
  }
  if (profile.role === "STAFF" && profile.staffPermissions?.canManageAttendance) {
    next();
    return;
  }
  res.status(403).json({ error: "Access denied: attendance management permission required." });
}
function requireReportsAccess(req, res, next) {
  const profile = req.authProfile;
  if (!profile) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  if (profile.role === "ADMIN") {
    next();
    return;
  }
  if (profile.role === "STAFF" && profile.staffPermissions?.canViewReports) {
    next();
    return;
  }
  res.status(403).json({ error: "Access denied: reports permission required." });
}
var scanBuckets = /* @__PURE__ */ new Map();
function scanRateLimit(req, res, next) {
  const key = req.authProfile?.id || req.ip || "anon";
  const now = Date.now();
  const bucket = scanBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    scanBuckets.set(key, { count: 1, resetAt: now + 6e4 });
    next();
    return;
  }
  if (bucket.count >= 60) {
    res.status(429).json({
      error: "Too many scan requests. Please wait a few seconds before scanning again."
    });
    return;
  }
  bucket.count++;
  next();
}

// src/lib/timezone.ts
var COLLEGE_TIMEZONE = "Asia/Kolkata";
function getISTDateString(date = /* @__PURE__ */ new Date()) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: COLLEGE_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
  return formatter.format(date);
}
function getISTTimeString(date = /* @__PURE__ */ new Date()) {
  const formatter = new Intl.DateTimeFormat("en-IN", {
    timeZone: COLLEGE_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  });
  return formatter.format(date);
}
function getDaysInMonth(year, monthIndex0) {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
}
function getWeekdayUTC(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}
var MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December"
];
function pad2(n) {
  return String(n).padStart(2, "0");
}

// src/lib/register-calc.ts
function buildDigitalRegister(params) {
  const {
    academicYearLabel,
    startDate,
    endDate,
    weeklyHolidayDays,
    calendarEntries,
    attendanceEntries,
    sessionLabel,
    enrolledDateIST,
    student
  } = params;
  const yearMatch = academicYearLabel.match(/\d{4}/);
  const yearNumber = yearMatch ? Number(yearMatch[0]) : Number(startDate.slice(0, 4)) || 2026;
  const todayIST = getISTDateString();
  const calendarMap = /* @__PURE__ */ new Map();
  for (const entry of calendarEntries) {
    calendarMap.set(entry.calendarDate, entry);
  }
  const attendanceMap = /* @__PURE__ */ new Map();
  for (const row of attendanceEntries) {
    const existing = attendanceMap.get(row.attendanceDate);
    if (!existing || row.status === "PRESENT") {
      attendanceMap.set(row.attendanceDate, row.status);
    }
  }
  let annualP = 0;
  let annualA = 0;
  let annualWorking = 0;
  const months = MONTH_NAMES.map((monthName, monthIndex) => {
    const dim = getDaysInMonth(yearNumber, monthIndex);
    const days = [];
    const dayTitles = [];
    let totalP = 0;
    let totalA = 0;
    let workingDays = 0;
    for (let day = 1; day <= 31; day++) {
      if (day > dim) {
        days.push("NA");
        dayTitles.push("Not applicable");
        continue;
      }
      const dateStr = `${yearNumber}-${pad2(monthIndex + 1)}-${pad2(day)}`;
      const cal = calendarMap.get(dateStr);
      const weekday = getWeekdayUTC(dateStr);
      const isOutsideYear = dateStr < startDate || dateStr > endDate;
      const isWeeklyHoliday = weeklyHolidayDays.includes(weekday);
      const isExplicitHoliday = cal?.dayType === "HOLIDAY" || cal?.dayType === "PUBLIC_HOLIDAY";
      const isSpecialWorking = cal?.dayType === "SPECIAL_WORKING";
      const isHoliday = isExplicitHoliday || isWeeklyHoliday && !isSpecialWorking;
      if (isOutsideYear) {
        days.push("NA");
        dayTitles.push(`${dateStr} \xB7 Outside academic year`);
        continue;
      }
      const status = attendanceMap.get(dateStr);
      if (status === "PRESENT") {
        days.push("P");
        dayTitles.push(`${dateStr} \xB7 Present`);
        totalP++;
        workingDays++;
        continue;
      }
      if (status === "ABSENT") {
        days.push("A");
        dayTitles.push(`${dateStr} \xB7 Absent`);
        totalA++;
        workingDays++;
        continue;
      }
      if (dateStr > todayIST) {
        days.push("");
        dayTitles.push(`${dateStr}`);
        continue;
      }
      if (isHoliday) {
        days.push("");
        dayTitles.push(`${dateStr}`);
        continue;
      }
      if (cal?.isFinalized || enrolledDateIST && dateStr >= enrolledDateIST) {
        days.push("A");
        dayTitles.push(`${dateStr} \xB7 Absent (No scan recorded)`);
        totalA++;
        workingDays++;
        continue;
      }
      days.push("");
      dayTitles.push(`${dateStr}`);
    }
    const denom = totalP + totalA;
    const percentage = denom > 0 ? Math.round(totalP / denom * 1e3) / 10 : 0;
    annualP += totalP;
    annualA += totalA;
    annualWorking += workingDays;
    return {
      monthIndex,
      monthName,
      days,
      dayTitles,
      totalP,
      totalA,
      workingDays,
      percentage
    };
  });
  const annualDenom = annualP + annualA;
  const annualPct = annualDenom > 0 ? Math.round(annualP / annualDenom * 1e3) / 10 : 0;
  return {
    academicYearLabel,
    yearNumber,
    sessionLabel,
    student,
    months,
    annualSummary: {
      totalP: annualP,
      totalA: annualA,
      workingDays: annualWorking,
      percentage: annualPct
    },
    generatedAtDate: todayIST
  };
}

// server.ts
dotenv.config();
var __filename = fileURLToPath(import.meta.url);
var __dirname = path2.dirname(__filename);
var app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "2mb" }));
function generateOpaqueBarcode(collegeCode) {
  const prefix = (collegeCode || "SC").replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 4) || "SC";
  const randomPart = crypto.randomBytes(5).toString("hex").toUpperCase();
  return `${prefix}-${randomPart}`;
}
function isValidPhotoUrl(url) {
  if (!url) return true;
  if (url.startsWith("data:image/jpeg;base64,") || url.startsWith("data:image/png;base64,") || url.startsWith("data:image/webp;base64,")) {
    return url.length <= 9e5;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
var studentSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  studentId: z.string().trim().min(2).max(40),
  rollNumber: z.string().trim().min(1).max(40),
  email: z.string().trim().email().max(160).refine((val) => isAmritaSaiEmail(val), {
    message: `Student email must be an official @${STUDENT_EMAIL_DOMAIN} address.`
  }),
  phone: z.string().trim().min(5).max(25),
  photoUrl: z.string().nullable().optional(),
  departmentId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  year: z.string().trim().min(1).max(30),
  semester: z.string().trim().min(1).max(30),
  section: z.string().trim().min(1).max(20),
  dateOfBirth: z.string().trim().max(20).nullable().optional(),
  admissionYear: z.coerce.number().int().min(2e3).max(2100),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional()
});
async function getDefaultSettings() {
  const rows = await db.select().from(collegeSettings).where(eq2(collegeSettings.key, "default")).limit(1);
  if (rows[0]) return rows[0];
  return {
    id: "",
    key: "default",
    collegeName: "National Institute of Engineering & Technology",
    collegeSubtitle: "Autonomous \xB7 Accredited Engineering College",
    collegeCode: "NIET",
    timezone: "Asia/Kolkata",
    minAttendancePct: 75,
    defaultSessionMode: "SINGLE",
    updatedAt: /* @__PURE__ */ new Date()
  };
}
async function getStudentRegisterPayload(studentUuid, yearLabelParam, sessionIdParam) {
  const stuRows = await db.select({
    id: students.id,
    studentId: students.studentId,
    fullName: students.fullName,
    rollNumber: students.rollNumber,
    email: students.email,
    phone: students.phone,
    photoUrl: students.photoUrl,
    year: students.year,
    semester: students.semester,
    section: students.section,
    status: students.status,
    createdAt: students.createdAt,
    academicYearId: students.academicYearId,
    branch: departments.name,
    branchCode: departments.code
  }).from(students).innerJoin(departments, eq2(students.departmentId, departments.id)).where(eq2(students.id, studentUuid)).limit(1);
  const st = stuRows[0];
  if (!st) return null;
  let ayRow;
  if (yearLabelParam) {
    const found = await db.select().from(academicYears).where(eq2(academicYears.label, yearLabelParam)).limit(1);
    ayRow = found[0];
  }
  if (!ayRow) {
    const found = await db.select().from(academicYears).where(eq2(academicYears.isCurrent, true)).limit(1);
    ayRow = found[0];
  }
  if (!ayRow) {
    const found = await db.select().from(academicYears).where(eq2(academicYears.id, st.academicYearId)).limit(1);
    ayRow = found[0];
  }
  if (!ayRow) {
    return null;
  }
  const calRows = await db.select({
    calendarDate: academicCalendar.calendarDate,
    dayType: academicCalendar.dayType,
    title: academicCalendar.title,
    isFinalized: academicCalendar.isFinalized
  }).from(academicCalendar).where(eq2(academicCalendar.academicYearId, ayRow.id));
  let sessionLabel = "All Active Sessions";
  const attConditions = [
    eq2(attendance.studentId, st.id),
    gte(attendance.attendanceDate, ayRow.startDate),
    lte(attendance.attendanceDate, ayRow.endDate)
  ];
  if (sessionIdParam && sessionIdParam !== "ALL") {
    const sess = await db.select().from(attendanceSessions).where(eq2(attendanceSessions.id, sessionIdParam)).limit(1);
    if (sess[0]) {
      sessionLabel = sess[0].name;
      attConditions.push(eq2(attendance.sessionId, sess[0].id));
    }
  }
  const attRows = await db.select({
    attendanceDate: attendance.attendanceDate,
    status: attendance.status
  }).from(attendance).where(and(...attConditions));
  return buildDigitalRegister({
    academicYearLabel: ayRow.label,
    startDate: ayRow.startDate,
    endDate: ayRow.endDate,
    weeklyHolidayDays: Array.isArray(ayRow.weeklyHolidayDays) ? ayRow.weeklyHolidayDays : [0],
    calendarEntries: calRows,
    attendanceEntries: attRows,
    sessionLabel,
    enrolledDateIST: st.createdAt ? getISTDateString(new Date(st.createdAt)) : void 0,
    student: {
      id: st.id,
      studentId: st.studentId,
      fullName: st.fullName,
      rollNumber: st.rollNumber,
      branch: st.branch,
      branchCode: st.branchCode,
      year: st.year,
      semester: st.semester,
      section: st.section,
      email: st.email,
      photoUrl: st.photoUrl,
      status: st.status
    }
  });
}
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, timezone: "Asia/Kolkata", today: getISTDateString() });
});
app.get("/api/public/settings", async (_req, res) => {
  try {
    const [settings, deptRows, yearRows] = await Promise.all([
      getDefaultSettings(),
      db.select({ id: departments.id, code: departments.code, name: departments.name }).from(departments).orderBy(departments.code),
      db.select({ id: academicYears.id, label: academicYears.label, isCurrent: academicYears.isCurrent }).from(academicYears).orderBy(desc(academicYears.label))
    ]);
    res.json({
      collegeName: settings.collegeName,
      collegeSubtitle: settings.collegeSubtitle,
      collegeCode: settings.collegeCode,
      departments: deptRows,
      academicYears: yearRows
    });
  } catch (error) {
    console.error("Public settings error:", error);
    res.status(500).json({ error: "Unable to load institution details." });
  }
});
app.get("/api/auth/me", requireAuth, async (req, res) => {
  try {
    const profile = req.authProfile;
    const settings = await getDefaultSettings();
    res.json({
      profile,
      settings,
      todayIST: getISTDateString()
    });
  } catch (error) {
    console.error("Auth me error:", error);
    res.status(500).json({ error: "Failed to load profile." });
  }
});
var claimBuckets = /* @__PURE__ */ new Map();
app.post("/api/auth/claim-student", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({ error: "Please sign in with Google first." });
      return;
    }
    const token = authHeader.slice("Bearer ".length).trim();
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email?.trim().toLowerCase();
    if (!email) {
      res.status(401).json({ error: "Signed-in Google account has no verified email." });
      return;
    }
    if (!isAmritaSaiEmail(email)) {
      res.status(403).json({
        error: `Only official @${STUDENT_EMAIL_DOMAIN} email addresses are allowed for students. Personal emails are not permitted.`,
        code: "PERSONAL_EMAIL_BLOCKED"
      });
      return;
    }
    const now = Date.now();
    const bucket = claimBuckets.get(decoded.uid);
    if (bucket && now < bucket.resetAt && bucket.count >= 10) {
      res.status(429).json({
        error: "Too many linking attempts. Please wait a few minutes and try again."
      });
      return;
    }
    if (!bucket || now >= bucket.resetAt) {
      claimBuckets.set(decoded.uid, { count: 1, resetAt: now + 15 * 6e4 });
    } else {
      bucket.count++;
    }
    const schema = z.object({
      identifier: z.string().trim().min(2).max(40),
      verificationCode: z.string().trim().min(4).max(60)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Enter your Roll Number (or Student ID) and your Barcode Code or registered Phone Number."
      });
      return;
    }
    const existingProfile = await db.select({ id: profiles.id, role: profiles.role }).from(profiles).where(sql2`${profiles.uid} = ${decoded.uid} OR LOWER(${profiles.email}) = ${email}`).limit(1);
    if (existingProfile[0]) {
      res.status(409).json({
        error: "This Google account is already registered. Please refresh to sign in."
      });
      return;
    }
    const identifierUpper = parsed.data.identifier.toUpperCase();
    const verRaw = parsed.data.verificationCode.trim();
    const verUpper = verRaw.toUpperCase();
    const verDigits = verRaw.replace(/\D/g, "");
    const matches = await db.select({
      id: students.id,
      fullName: students.fullName,
      phone: students.phone,
      status: students.status,
      profileId: students.profileId,
      barcodeValue: barcodes.barcodeValue
    }).from(students).leftJoin(barcodes, eq2(barcodes.studentId, students.id)).where(
      sql2`UPPER(${students.rollNumber}) = ${identifierUpper} OR UPPER(${students.studentId}) = ${identifierUpper}`
    ).limit(1);
    const stu = matches[0];
    if (!stu) {
      res.status(404).json({
        error: "No student record matched that Roll Number / Student ID and verification value."
      });
      return;
    }
    if (stu.status !== "ACTIVE") {
      res.status(403).json({ error: "This student profile is currently inactive." });
      return;
    }
    if (stu.profileId) {
      res.status(409).json({
        error: "This student profile is already linked to another Google account. Contact your administrator."
      });
      return;
    }
    const phoneDigits = (stu.phone || "").replace(/\D/g, "");
    const barcodeMatches = Boolean(stu.barcodeValue) && stu.barcodeValue.toUpperCase() === verUpper;
    const phoneMatches = verDigits.length >= 6 && phoneDigits.length >= 6 && (phoneDigits === verDigits || phoneDigits.endsWith(verDigits) || verDigits.endsWith(phoneDigits));
    if (!barcodeMatches && !phoneMatches) {
      res.status(403).json({
        error: "No student record matched that Roll Number / Student ID and verification value."
      });
      return;
    }
    await db.transaction(async (tx) => {
      const [created] = await tx.insert(profiles).values({
        uid: decoded.uid,
        email,
        fullName: stu.fullName,
        role: "STUDENT",
        isActive: true
      }).returning();
      await tx.update(students).set({ profileId: created.id, updatedAt: /* @__PURE__ */ new Date() }).where(eq2(students.id, stu.id));
    });
    res.json({ ok: true, studentName: stu.fullName });
  } catch (error) {
    console.error("Claim student error:", error);
    res.status(500).json({ error: "Unable to link student profile right now. Please try again." });
  }
});
app.post("/api/auth/register-amritasai-student", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({ error: "Please sign in with your @amritasai.org.in Google account first." });
      return;
    }
    const token = authHeader.slice("Bearer ".length).trim();
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email?.trim().toLowerCase();
    if (!email || !isAmritaSaiEmail(email)) {
      res.status(403).json({
        error: `Only official @${STUDENT_EMAIL_DOMAIN} email addresses are allowed to register as students.`,
        code: "PERSONAL_EMAIL_BLOCKED"
      });
      return;
    }
    const schema = z.object({
      fullName: z.string().trim().min(2).max(120),
      rollNumber: z.string().trim().min(2).max(40),
      phone: z.string().trim().min(6).max(25),
      departmentId: z.string().uuid(),
      academicYearId: z.string().uuid(),
      year: z.string().trim().min(1).max(30),
      semester: z.string().trim().min(1).max(30),
      section: z.string().trim().min(1).max(20)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Please fill in all required student details." });
      return;
    }
    const data = parsed.data;
    const rollUpper = data.rollNumber.toUpperCase();
    const dup = await db.select({ id: students.id, email: students.email, rollNumber: students.rollNumber }).from(students).where(
      sql2`LOWER(${students.email}) = ${email} OR UPPER(${students.rollNumber}) = ${rollUpper} OR UPPER(${students.studentId}) = ${rollUpper}`
    ).limit(1);
    if (dup[0]) {
      res.status(409).json({
        error: dup[0].email.toLowerCase() === email ? "This @amritasai.org.in email is already registered. Please refresh to open your dashboard." : "That Roll Number is already registered. Use the Link Existing Profile tab instead."
      });
      return;
    }
    const settings = await getDefaultSettings();
    const created = await db.transaction(async (tx) => {
      const [profile] = await tx.insert(profiles).values({
        uid: decoded.uid,
        email,
        fullName: data.fullName,
        role: "STUDENT",
        isActive: true
      }).onConflictDoUpdate({
        target: profiles.email,
        set: { uid: decoded.uid, fullName: data.fullName, updatedAt: /* @__PURE__ */ new Date() }
      }).returning();
      const [stu] = await tx.insert(students).values({
        studentId: rollUpper,
        profileId: profile.id,
        fullName: data.fullName,
        rollNumber: rollUpper,
        email,
        phone: data.phone,
        departmentId: data.departmentId,
        academicYearId: data.academicYearId,
        year: data.year,
        semester: data.semester,
        section: data.section.toUpperCase(),
        admissionYear: Number((/* @__PURE__ */ new Date()).getFullYear()),
        status: "ACTIVE"
      }).returning();
      let barcodeValue = generateOpaqueBarcode(settings.collegeCode);
      for (let attempt = 0; attempt < 5; attempt++) {
        const exists = await tx.select({ id: barcodes.id }).from(barcodes).where(eq2(barcodes.barcodeValue, barcodeValue)).limit(1);
        if (exists.length === 0) break;
        barcodeValue = generateOpaqueBarcode(settings.collegeCode);
      }
      const [bc] = await tx.insert(barcodes).values({
        studentId: stu.id,
        barcodeValue,
        barcodeFormat: "CODE128",
        status: "ACTIVE"
      }).returning();
      return { stu, bc };
    });
    res.status(201).json({
      ok: true,
      student: created.stu,
      barcode: created.bc
    });
  } catch (error) {
    console.error("Amrita Sai self-register error:", error);
    res.status(500).json({ error: "Unable to complete student registration right now." });
  }
});
app.get("/api/meta", requireAuth, async (_req, res) => {
  try {
    const [deptRows, yearRows, sessionRows, settings] = await Promise.all([
      db.select().from(departments).orderBy(departments.code),
      db.select().from(academicYears).orderBy(desc(academicYears.label)),
      db.select().from(attendanceSessions).orderBy(desc(attendanceSessions.isDefault), attendanceSessions.name),
      getDefaultSettings()
    ]);
    res.json({
      departments: deptRows,
      academicYears: yearRows,
      sessions: sessionRows,
      settings,
      todayIST: getISTDateString()
    });
  } catch (error) {
    console.error("Meta error:", error);
    res.status(500).json({ error: "Failed to load reference data." });
  }
});
app.get("/api/admin/dashboard", requireAuth, requireRole("ADMIN", "STAFF"), async (_req, res) => {
  try {
    const today = getISTDateString();
    const currentYear = today.slice(0, 4);
    const [
      allStudents,
      deptRows,
      todayAttRows,
      yearAttRows,
      recentRegs,
      recentScans,
      recentAttendance
    ] = await Promise.all([
      db.select({
        id: students.id,
        departmentId: students.departmentId,
        status: students.status
      }).from(students),
      db.select().from(departments).orderBy(departments.code),
      db.select({
        studentId: attendance.studentId,
        status: attendance.status
      }).from(attendance).where(eq2(attendance.attendanceDate, today)),
      db.select({
        attendanceDate: attendance.attendanceDate,
        status: attendance.status
      }).from(attendance).where(
        and(
          gte(attendance.attendanceDate, `${currentYear}-01-01`),
          lte(attendance.attendanceDate, `${currentYear}-12-31`)
        )
      ),
      db.select({
        id: students.id,
        studentId: students.studentId,
        fullName: students.fullName,
        rollNumber: students.rollNumber,
        year: students.year,
        section: students.section,
        photoUrl: students.photoUrl,
        createdAt: students.createdAt,
        departmentCode: departments.code,
        barcodeValue: barcodes.barcodeValue
      }).from(students).innerJoin(departments, eq2(students.departmentId, departments.id)).leftJoin(barcodes, eq2(barcodes.studentId, students.id)).orderBy(desc(students.createdAt)).limit(6),
      db.select({
        id: scanLogs.id,
        barcodeValue: scanLogs.barcodeValue,
        result: scanLogs.result,
        failureReason: scanLogs.failureReason,
        scannedAt: scanLogs.scannedAt,
        studentName: students.fullName,
        rollNumber: students.rollNumber
      }).from(scanLogs).leftJoin(students, eq2(scanLogs.studentId, students.id)).orderBy(desc(scanLogs.scannedAt)).limit(8),
      db.select({
        id: attendance.id,
        attendanceDate: attendance.attendanceDate,
        status: attendance.status,
        source: attendance.source,
        markedAt: attendance.markedAt,
        studentName: students.fullName,
        rollNumber: students.rollNumber,
        departmentCode: departments.code,
        sessionName: attendanceSessions.name
      }).from(attendance).innerJoin(students, eq2(attendance.studentId, students.id)).innerJoin(departments, eq2(students.departmentId, departments.id)).innerJoin(attendanceSessions, eq2(attendance.sessionId, attendanceSessions.id)).orderBy(desc(attendance.markedAt)).limit(8)
    ]);
    const totalStudents = allStudents.length;
    const activeStudents = allStudents.filter((s) => s.status === "ACTIVE");
    const totalActive = activeStudents.length;
    const todayPresentSet = /* @__PURE__ */ new Set();
    const todayAbsentSet = /* @__PURE__ */ new Set();
    for (const row of todayAttRows) {
      if (row.status === "PRESENT") todayPresentSet.add(row.studentId);
      else if (row.status === "ABSENT") todayAbsentSet.add(row.studentId);
    }
    for (const id of todayPresentSet) todayAbsentSet.delete(id);
    const todayPresent = todayPresentSet.size;
    const todayAbsent = todayAbsentSet.size;
    const todayUnmarked = Math.max(0, totalActive - todayPresent - todayAbsent);
    const todayPercentage = totalActive > 0 ? Math.round(todayPresent / totalActive * 1e3) / 10 : 0;
    const deptStats = deptRows.map((d) => {
      const deptStudents = activeStudents.filter((s) => s.departmentId === d.id);
      const deptIds = new Set(deptStudents.map((s) => s.id));
      let present = 0;
      for (const sid of todayPresentSet) {
        if (deptIds.has(sid)) present++;
      }
      const total = deptStudents.length;
      const pct = total > 0 ? Math.round(present / total * 1e3) / 10 : 0;
      return {
        id: d.id,
        code: d.code,
        name: d.name,
        totalStudents: total,
        presentToday: present,
        attendancePct: pct
      };
    });
    const monthlyBuckets = Array.from({ length: 12 }, (_, idx) => ({
      month: MONTH_NAMES[idx].slice(0, 3),
      present: 0,
      absent: 0,
      percentage: 0
    }));
    for (const r of yearAttRows) {
      const mIdx = Number(r.attendanceDate.slice(5, 7)) - 1;
      if (mIdx >= 0 && mIdx < 12) {
        if (r.status === "PRESENT") monthlyBuckets[mIdx].present++;
        else monthlyBuckets[mIdx].absent++;
      }
    }
    for (const b of monthlyBuckets) {
      const denom = b.present + b.absent;
      b.percentage = denom > 0 ? Math.round(b.present / denom * 1e3) / 10 : 0;
    }
    res.json({
      todayIST: today,
      stats: {
        totalStudents,
        totalActive,
        todayPresent,
        todayAbsent,
        todayUnmarked,
        todayPercentage
      },
      departmentStats: deptStats,
      monthlyTrends: monthlyBuckets,
      recentRegistrations: recentRegs,
      recentScans,
      recentAttendance
    });
  } catch (error) {
    console.error("Dashboard stats error:", error);
    res.status(500).json({ error: "Failed to load dashboard overview." });
  }
});
app.get("/api/admin/students", requireAuth, requireRole("ADMIN", "STAFF"), async (req, res) => {
  try {
    const q = String(req.query.q ?? "").trim().toLowerCase();
    const departmentId = String(req.query.departmentId ?? "").trim();
    const year = String(req.query.year ?? "").trim();
    const section = String(req.query.section ?? "").trim();
    const status = String(req.query.status ?? "").trim();
    const rows = await db.select({
      id: students.id,
      studentId: students.studentId,
      fullName: students.fullName,
      rollNumber: students.rollNumber,
      email: students.email,
      phone: students.phone,
      photoUrl: students.photoUrl,
      departmentId: students.departmentId,
      departmentName: departments.name,
      departmentCode: departments.code,
      academicYearId: students.academicYearId,
      academicYearLabel: academicYears.label,
      year: students.year,
      semester: students.semester,
      section: students.section,
      dateOfBirth: students.dateOfBirth,
      admissionYear: students.admissionYear,
      status: students.status,
      createdAt: students.createdAt,
      barcodeValue: barcodes.barcodeValue,
      barcodeFormat: barcodes.barcodeFormat,
      barcodeStatus: barcodes.status
    }).from(students).innerJoin(departments, eq2(students.departmentId, departments.id)).innerJoin(academicYears, eq2(students.academicYearId, academicYears.id)).leftJoin(barcodes, eq2(barcodes.studentId, students.id)).orderBy(desc(students.createdAt));
    const filtered = rows.filter((r) => {
      if (departmentId && r.departmentId !== departmentId) return false;
      if (year && r.year !== year) return false;
      if (section && r.section.toLowerCase() !== section.toLowerCase()) return false;
      if (status && r.status !== status) return false;
      if (q) {
        const hay = `${r.fullName} ${r.studentId} ${r.rollNumber} ${r.email} ${r.departmentCode} ${r.barcodeValue ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    res.json({ students: filtered });
  } catch (error) {
    console.error("List students error:", error);
    res.status(500).json({ error: "Failed to load students." });
  }
});
app.post("/api/admin/students", requireAuth, requireRole("ADMIN"), async (req, res) => {
  try {
    const parsed = studentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Validation failed. Please check all required fields.",
        details: parsed.error.flatten().fieldErrors
      });
      return;
    }
    const data = parsed.data;
    if (!isValidPhotoUrl(data.photoUrl)) {
      res.status(400).json({ error: "Invalid profile photograph format or size (max 650 KB)." });
      return;
    }
    const settings = await getDefaultSettings();
    const emailLower = data.email.toLowerCase();
    const existing = await db.select({
      studentId: students.studentId,
      rollNumber: students.rollNumber,
      email: students.email
    }).from(students).where(
      sql2`LOWER(${students.studentId}) = ${data.studentId.toLowerCase()} OR LOWER(${students.rollNumber}) = ${data.rollNumber.toLowerCase()} OR LOWER(${students.email}) = ${emailLower}`
    ).limit(1);
    if (existing[0]) {
      const ex = existing[0];
      if (ex.studentId.toLowerCase() === data.studentId.toLowerCase()) {
        res.status(409).json({ error: `Student ID "${data.studentId}" is already registered.` });
        return;
      }
      if (ex.rollNumber.toLowerCase() === data.rollNumber.toLowerCase()) {
        res.status(409).json({ error: `Roll Number "${data.rollNumber}" is already assigned.` });
        return;
      }
      res.status(409).json({ error: `Email "${data.email}" is already registered to another student.` });
      return;
    }
    const created = await db.transaction(async (tx) => {
      const [stu] = await tx.insert(students).values({
        studentId: data.studentId,
        fullName: data.fullName,
        rollNumber: data.rollNumber,
        email: emailLower,
        phone: data.phone,
        photoUrl: data.photoUrl || null,
        departmentId: data.departmentId,
        academicYearId: data.academicYearId,
        year: data.year,
        semester: data.semester,
        section: data.section,
        dateOfBirth: data.dateOfBirth || null,
        admissionYear: data.admissionYear,
        status: data.status ?? "ACTIVE"
      }).returning();
      let barcodeValue = generateOpaqueBarcode(settings.collegeCode);
      for (let attempt = 0; attempt < 5; attempt++) {
        const dup = await tx.select({ id: barcodes.id }).from(barcodes).where(eq2(barcodes.barcodeValue, barcodeValue)).limit(1);
        if (dup.length === 0) break;
        barcodeValue = generateOpaqueBarcode(settings.collegeCode);
      }
      const [bc] = await tx.insert(barcodes).values({
        studentId: stu.id,
        barcodeValue,
        barcodeFormat: "CODE128",
        status: "ACTIVE"
      }).returning();
      return { student: stu, barcode: bc };
    });
    const dept = await db.select().from(departments).where(eq2(departments.id, created.student.departmentId)).limit(1);
    res.status(201).json({
      student: {
        ...created.student,
        departmentCode: dept[0]?.code ?? "",
        departmentName: dept[0]?.name ?? "",
        barcodeValue: created.barcode.barcodeValue,
        barcodeFormat: created.barcode.barcodeFormat,
        barcodeStatus: created.barcode.status
      },
      barcode: created.barcode
    });
  } catch (error) {
    console.error("Create student error:", error);
    res.status(500).json({ error: "Failed to register student." });
  }
});
app.get("/api/admin/students/:id", requireAuth, requireRole("ADMIN", "STAFF"), async (req, res) => {
  try {
    const id = String(req.params.id);
    if (!z.string().uuid().safeParse(id).success) {
      res.status(400).json({ error: "Invalid student identifier." });
      return;
    }
    const rows = await db.select({
      id: students.id,
      studentId: students.studentId,
      fullName: students.fullName,
      rollNumber: students.rollNumber,
      email: students.email,
      phone: students.phone,
      photoUrl: students.photoUrl,
      departmentId: students.departmentId,
      departmentName: departments.name,
      departmentCode: departments.code,
      academicYearId: students.academicYearId,
      academicYearLabel: academicYears.label,
      year: students.year,
      semester: students.semester,
      section: students.section,
      dateOfBirth: students.dateOfBirth,
      admissionYear: students.admissionYear,
      status: students.status,
      createdAt: students.createdAt,
      updatedAt: students.updatedAt,
      barcodeValue: barcodes.barcodeValue,
      barcodeFormat: barcodes.barcodeFormat,
      barcodeStatus: barcodes.status
    }).from(students).innerJoin(departments, eq2(students.departmentId, departments.id)).innerJoin(academicYears, eq2(students.academicYearId, academicYears.id)).leftJoin(barcodes, eq2(barcodes.studentId, students.id)).where(eq2(students.id, id)).limit(1);
    if (!rows[0]) {
      res.status(404).json({ error: "Student not found." });
      return;
    }
    const [recentAttendance, register] = await Promise.all([
      db.select({
        id: attendance.id,
        attendanceDate: attendance.attendanceDate,
        status: attendance.status,
        source: attendance.source,
        markedAt: attendance.markedAt,
        sessionName: attendanceSessions.name
      }).from(attendance).innerJoin(attendanceSessions, eq2(attendance.sessionId, attendanceSessions.id)).where(eq2(attendance.studentId, id)).orderBy(desc(attendance.attendanceDate), desc(attendance.markedAt)).limit(30),
      getStudentRegisterPayload(id)
    ]);
    res.json({
      student: rows[0],
      recentAttendance,
      register
    });
  } catch (error) {
    console.error("Get student error:", error);
    res.status(500).json({ error: "Failed to load student profile." });
  }
});
app.put("/api/admin/students/:id", requireAuth, requireRole("ADMIN"), async (req, res) => {
  try {
    const id = String(req.params.id);
    if (!z.string().uuid().safeParse(id).success) {
      res.status(400).json({ error: "Invalid student identifier." });
      return;
    }
    const partialSchema = studentSchema.partial();
    const parsed = partialSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid student update details." });
      return;
    }
    const data = parsed.data;
    if (data.photoUrl !== void 0 && !isValidPhotoUrl(data.photoUrl)) {
      res.status(400).json({ error: "Invalid profile photograph format or size." });
      return;
    }
    const updatePayload = {
      updatedAt: /* @__PURE__ */ new Date()
    };
    if (data.fullName !== void 0) updatePayload.fullName = data.fullName;
    if (data.studentId !== void 0) updatePayload.studentId = data.studentId;
    if (data.rollNumber !== void 0) updatePayload.rollNumber = data.rollNumber;
    if (data.email !== void 0) updatePayload.email = data.email.toLowerCase();
    if (data.phone !== void 0) updatePayload.phone = data.phone;
    if (data.photoUrl !== void 0) updatePayload.photoUrl = data.photoUrl;
    if (data.departmentId !== void 0) updatePayload.departmentId = data.departmentId;
    if (data.academicYearId !== void 0) updatePayload.academicYearId = data.academicYearId;
    if (data.year !== void 0) updatePayload.year = data.year;
    if (data.semester !== void 0) updatePayload.semester = data.semester;
    if (data.section !== void 0) updatePayload.section = data.section;
    if (data.dateOfBirth !== void 0) updatePayload.dateOfBirth = data.dateOfBirth;
    if (data.admissionYear !== void 0) updatePayload.admissionYear = data.admissionYear;
    if (data.status !== void 0) updatePayload.status = data.status;
    const updated = await db.update(students).set(updatePayload).where(eq2(students.id, id)).returning();
    if (!updated[0]) {
      res.status(404).json({ error: "Student not found." });
      return;
    }
    res.json({ student: updated[0] });
  } catch (error) {
    console.error("Update student error:", error);
    res.status(500).json({ error: "Failed to update student record." });
  }
});
app.get("/api/admin/students/:id/register", requireAuth, requireRole("ADMIN", "STAFF"), async (req, res) => {
  try {
    const id = String(req.params.id);
    if (!z.string().uuid().safeParse(id).success) {
      res.status(400).json({ error: "Invalid student identifier." });
      return;
    }
    const year = req.query.year ? String(req.query.year) : void 0;
    const sessionId = req.query.sessionId ? String(req.query.sessionId) : void 0;
    const register = await getStudentRegisterPayload(id, year, sessionId);
    if (!register) {
      res.status(404).json({ error: "Student or academic year not found." });
      return;
    }
    res.json({ register });
  } catch (error) {
    console.error("Admin student register error:", error);
    res.status(500).json({ error: "Failed to load attendance register." });
  }
});
app.post("/api/admin/barcodes/:studentId/regenerate", requireAuth, requireRole("ADMIN"), async (req, res) => {
  try {
    const studentId = String(req.params.studentId);
    if (!z.string().uuid().safeParse(studentId).success) {
      res.status(400).json({ error: "Invalid student identifier." });
      return;
    }
    const settings = await getDefaultSettings();
    const newCode = generateOpaqueBarcode(settings.collegeCode);
    const updated = await db.insert(barcodes).values({
      studentId,
      barcodeValue: newCode,
      barcodeFormat: "CODE128",
      status: "ACTIVE"
    }).onConflictDoUpdate({
      target: barcodes.studentId,
      set: { barcodeValue: newCode, status: "ACTIVE", createdAt: /* @__PURE__ */ new Date() }
    }).returning();
    res.json({ barcode: updated[0] });
  } catch (error) {
    console.error("Regenerate barcode error:", error);
    res.status(500).json({ error: "Failed to regenerate barcode." });
  }
});
app.post(
  "/api/scan",
  requireAuth,
  requireScannerAccess,
  scanRateLimit,
  async (req, res) => {
    try {
      const scanSchema = z.object({
        barcodeValue: z.string().trim().min(1).max(120),
        sessionId: z.string().uuid().optional(),
        source: z.enum(["BARCODE_SCAN", "MANUAL"]).optional().default("BARCODE_SCAN")
      });
      const parsed = scanSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          status: "INVALID",
          message: "Invalid barcode input."
        });
        return;
      }
      const rawCode = parsed.data.barcodeValue.trim();
      const source = parsed.data.source;
      const officialDate = getISTDateString();
      const officialTime = getISTTimeString();
      const scannerProfileId = req.authProfile.id;
      let sessionRow;
      if (parsed.data.sessionId) {
        const s = await db.select().from(attendanceSessions).where(eq2(attendanceSessions.id, parsed.data.sessionId)).limit(1);
        sessionRow = s[0];
      }
      if (!sessionRow) {
        const s = await db.select().from(attendanceSessions).where(eq2(attendanceSessions.isDefault, true)).limit(1);
        sessionRow = s[0];
      }
      if (!sessionRow) {
        res.status(400).json({ status: "INVALID", message: "No active attendance session configured." });
        return;
      }
      let studentMatch;
      if (source === "MANUAL") {
        const found = await db.select({
          id: students.id,
          studentId: students.studentId,
          fullName: students.fullName,
          rollNumber: students.rollNumber,
          photoUrl: students.photoUrl,
          year: students.year,
          semester: students.semester,
          section: students.section,
          status: students.status,
          departmentName: departments.name,
          departmentCode: departments.code,
          barcodeValue: barcodes.barcodeValue
        }).from(students).innerJoin(departments, eq2(students.departmentId, departments.id)).leftJoin(barcodes, eq2(barcodes.studentId, students.id)).where(
          sql2`UPPER(${barcodes.barcodeValue}) = ${rawCode.toUpperCase()} OR UPPER(${students.studentId}) = ${rawCode.toUpperCase()} OR UPPER(${students.rollNumber}) = ${rawCode.toUpperCase()}`
        ).limit(1);
        studentMatch = found[0];
      } else {
        const found = await db.select({
          id: students.id,
          studentId: students.studentId,
          fullName: students.fullName,
          rollNumber: students.rollNumber,
          photoUrl: students.photoUrl,
          year: students.year,
          semester: students.semester,
          section: students.section,
          status: students.status,
          departmentName: departments.name,
          departmentCode: departments.code,
          barcodeValue: barcodes.barcodeValue,
          barcodeStatus: barcodes.status
        }).from(barcodes).innerJoin(students, eq2(barcodes.studentId, students.id)).innerJoin(departments, eq2(students.departmentId, departments.id)).where(sql2`UPPER(${barcodes.barcodeValue}) = ${rawCode.toUpperCase()}`).limit(1);
        if (found[0] && found[0].barcodeStatus !== "ACTIVE") {
          await db.insert(scanLogs).values({
            barcodeValue: rawCode,
            studentId: found[0].id,
            scannedBy: scannerProfileId,
            result: "INVALID",
            failureReason: "Barcode revoked",
            sessionId: sessionRow.id,
            attendanceDate: officialDate
          });
          res.status(400).json({
            status: "INVALID",
            message: "Invalid barcode: this ID card has been revoked."
          });
          return;
        }
        studentMatch = found[0];
      }
      if (!studentMatch) {
        await db.insert(scanLogs).values({
          barcodeValue: rawCode,
          studentId: null,
          scannedBy: scannerProfileId,
          result: "NOT_FOUND",
          failureReason: "No matching student found",
          sessionId: sessionRow.id,
          attendanceDate: officialDate
        });
        res.status(404).json({
          status: "NOT_FOUND",
          message: "Student not found for this barcode."
        });
        return;
      }
      if (studentMatch.status !== "ACTIVE") {
        await db.insert(scanLogs).values({
          barcodeValue: rawCode,
          studentId: studentMatch.id,
          scannedBy: scannerProfileId,
          result: "INACTIVE",
          failureReason: "Student enrollment is inactive",
          sessionId: sessionRow.id,
          attendanceDate: officialDate
        });
        res.status(400).json({
          status: "INACTIVE",
          message: "Student inactive. Attendance cannot be recorded.",
          student: studentMatch
        });
        return;
      }
      const inserted = await db.insert(attendance).values({
        studentId: studentMatch.id,
        attendanceDate: officialDate,
        sessionId: sessionRow.id,
        status: "PRESENT",
        markedBy: scannerProfileId,
        markedAt: /* @__PURE__ */ new Date(),
        source
      }).onConflictDoNothing({
        target: [attendance.studentId, attendance.attendanceDate, attendance.sessionId]
      }).returning();
      if (inserted.length === 0) {
        const existingRows = await db.select().from(attendance).where(
          and(
            eq2(attendance.studentId, studentMatch.id),
            eq2(attendance.attendanceDate, officialDate),
            eq2(attendance.sessionId, sessionRow.id)
          )
        ).limit(1);
        await db.insert(scanLogs).values({
          barcodeValue: rawCode,
          studentId: studentMatch.id,
          scannedBy: scannerProfileId,
          result: "DUPLICATE",
          failureReason: "Already marked present for this date and session",
          sessionId: sessionRow.id,
          attendanceDate: officialDate
        });
        res.json({
          status: "DUPLICATE",
          message: "ALREADY MARKED PRESENT",
          student: studentMatch,
          attendanceDate: officialDate,
          attendanceTime: existingRows[0]?.markedAt ? getISTTimeString(new Date(existingRows[0].markedAt)) : officialTime,
          sessionName: sessionRow.name,
          attendanceStatus: existingRows[0]?.status ?? "PRESENT"
        });
        return;
      }
      const record = inserted[0];
      await Promise.all([
        db.insert(scanLogs).values({
          barcodeValue: rawCode,
          studentId: studentMatch.id,
          scannedBy: scannerProfileId,
          result: "SUCCESS",
          sessionId: sessionRow.id,
          attendanceDate: officialDate
        }),
        db.insert(attendanceAuditLogs).values({
          attendanceId: record.id,
          studentId: studentMatch.id,
          attendanceDate: officialDate,
          sessionId: sessionRow.id,
          previousStatus: null,
          newStatus: "PRESENT",
          changedBy: scannerProfileId,
          changeReason: source === "MANUAL" ? "Manual ID fallback check-in" : "Automated barcode scan"
        })
      ]);
      res.json({
        status: "RECORDED",
        message: "Attendance marked Present",
        student: studentMatch,
        attendanceDate: officialDate,
        attendanceTime: officialTime,
        sessionName: sessionRow.name,
        attendanceStatus: "PRESENT",
        recordId: record.id
      });
    } catch (error) {
      console.error("Scan error:", error);
      res.status(500).json({ status: "ERROR", message: "Network or database error while recording attendance." });
    }
  }
);
app.get("/api/admin/scan-logs", requireAuth, requireRole("ADMIN", "STAFF"), async (_req, res) => {
  try {
    const rows = await db.select({
      id: scanLogs.id,
      barcodeValue: scanLogs.barcodeValue,
      result: scanLogs.result,
      failureReason: scanLogs.failureReason,
      scannedAt: scanLogs.scannedAt,
      attendanceDate: scanLogs.attendanceDate,
      studentName: students.fullName,
      rollNumber: students.rollNumber,
      studentCode: students.studentId,
      scannedByName: profiles.fullName,
      sessionName: attendanceSessions.name
    }).from(scanLogs).leftJoin(students, eq2(scanLogs.studentId, students.id)).leftJoin(profiles, eq2(scanLogs.scannedBy, profiles.id)).leftJoin(attendanceSessions, eq2(scanLogs.sessionId, attendanceSessions.id)).orderBy(desc(scanLogs.scannedAt)).limit(100);
    res.json({ logs: rows });
  } catch (error) {
    console.error("Scan logs error:", error);
    res.status(500).json({ error: "Failed to load scan logs." });
  }
});
app.get("/api/admin/attendance", requireAuth, requireRole("ADMIN", "STAFF"), async (req, res) => {
  try {
    const date = String(req.query.date ?? "").trim();
    const month = String(req.query.month ?? "").trim();
    const departmentId = String(req.query.departmentId ?? "").trim();
    const year = String(req.query.year ?? "").trim();
    const section = String(req.query.section ?? "").trim();
    const status = String(req.query.status ?? "").trim();
    const q = String(req.query.q ?? "").trim().toLowerCase();
    const conditions = [];
    if (date) {
      conditions.push(eq2(attendance.attendanceDate, date));
    } else if (month && /^\d{4}-\d{2}$/.test(month)) {
      conditions.push(gte(attendance.attendanceDate, `${month}-01`));
      conditions.push(lte(attendance.attendanceDate, `${month}-31`));
    }
    if (departmentId) conditions.push(eq2(students.departmentId, departmentId));
    if (year) conditions.push(eq2(students.year, year));
    if (status === "PRESENT" || status === "ABSENT") conditions.push(eq2(attendance.status, status));
    const rows = await db.select({
      id: attendance.id,
      studentUuid: students.id,
      studentName: students.fullName,
      studentId: students.studentId,
      rollNumber: students.rollNumber,
      departmentCode: departments.code,
      departmentName: departments.name,
      year: students.year,
      section: students.section,
      attendanceDate: attendance.attendanceDate,
      markedAt: attendance.markedAt,
      status: attendance.status,
      source: attendance.source,
      sessionId: attendance.sessionId,
      sessionName: attendanceSessions.name,
      scannedByName: profiles.fullName
    }).from(attendance).innerJoin(students, eq2(attendance.studentId, students.id)).innerJoin(departments, eq2(students.departmentId, departments.id)).innerJoin(attendanceSessions, eq2(attendance.sessionId, attendanceSessions.id)).leftJoin(profiles, eq2(attendance.markedBy, profiles.id)).where(conditions.length > 0 ? and(...conditions) : void 0).orderBy(desc(attendance.attendanceDate), desc(attendance.markedAt)).limit(500);
    const filtered = rows.filter((r) => {
      if (section && r.section.toLowerCase() !== section.toLowerCase()) return false;
      if (q) {
        const hay = `${r.studentName} ${r.studentId} ${r.rollNumber} ${r.departmentCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    res.json({ records: filtered });
  } catch (error) {
    console.error("Attendance list error:", error);
    res.status(500).json({ error: "Failed to load attendance records." });
  }
});
app.post("/api/admin/attendance/manual", requireAuth, requireManageAttendance, async (req, res) => {
  try {
    const schema = z.object({
      studentId: z.string().uuid(),
      attendanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      sessionId: z.string().uuid(),
      status: z.enum(["PRESENT", "ABSENT"]),
      reason: z.string().trim().min(3).max(240)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Please fill all fields including a reason (minimum 3 characters)." });
      return;
    }
    const { studentId, attendanceDate, sessionId, status, reason } = parsed.data;
    const actorId = req.authProfile.id;
    const result = await db.transaction(async (tx) => {
      const existing = await tx.select().from(attendance).where(
        and(
          eq2(attendance.studentId, studentId),
          eq2(attendance.attendanceDate, attendanceDate),
          eq2(attendance.sessionId, sessionId)
        )
      ).limit(1);
      const previousStatus = existing[0]?.status ?? null;
      const source = existing[0] ? "CORRECTION" : "MANUAL";
      const [saved] = await tx.insert(attendance).values({
        studentId,
        attendanceDate,
        sessionId,
        status,
        markedBy: actorId,
        markedAt: /* @__PURE__ */ new Date(),
        source
      }).onConflictDoUpdate({
        target: [attendance.studentId, attendance.attendanceDate, attendance.sessionId],
        set: {
          status,
          markedBy: actorId,
          markedAt: /* @__PURE__ */ new Date(),
          source: "CORRECTION",
          updatedAt: /* @__PURE__ */ new Date()
        }
      }).returning();
      await tx.insert(attendanceAuditLogs).values({
        attendanceId: saved.id,
        studentId,
        attendanceDate,
        sessionId,
        previousStatus,
        newStatus: status,
        changedBy: actorId,
        changeReason: reason
      });
      return saved;
    });
    res.json({ record: result });
  } catch (error) {
    console.error("Manual attendance error:", error);
    res.status(500).json({ error: "Failed to save attendance update." });
  }
});
app.delete("/api/admin/attendance/clear", requireAuth, requireRole("ADMIN"), async (req, res) => {
  try {
    const schema = z.object({
      studentId: z.string().uuid(),
      attendanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      sessionId: z.string().uuid().optional(),
      clearAllSessions: z.boolean().optional(),
      reason: z.string().trim().min(3).max(240).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success || !parsed.data.sessionId && !parsed.data.clearAllSessions) {
      res.status(400).json({ error: "Invalid request. Provide studentId, attendanceDate, and session." });
      return;
    }
    const { studentId, attendanceDate, sessionId, clearAllSessions, reason } = parsed.data;
    const actorId = req.authProfile.id;
    const changeReason = reason ?? "Cleared from Digital Attendance Register";
    const clearedCount = await db.transaction(async (tx) => {
      const conditions = [
        eq2(attendance.studentId, studentId),
        eq2(attendance.attendanceDate, attendanceDate)
      ];
      if (!clearAllSessions && sessionId) {
        conditions.push(eq2(attendance.sessionId, sessionId));
      }
      const existingRows = await tx.select().from(attendance).where(and(...conditions));
      if (existingRows.length === 0) return 0;
      for (const row of existingRows) {
        await tx.insert(attendanceAuditLogs).values({
          attendanceId: null,
          studentId,
          attendanceDate,
          sessionId: row.sessionId,
          previousStatus: row.status,
          newStatus: "CLEARED",
          changedBy: actorId,
          changeReason
        });
      }
      await tx.delete(attendance).where(and(...conditions));
      return existingRows.length;
    });
    res.json({ clearedCount });
  } catch (error) {
    console.error("Clear attendance error:", error);
    res.status(500).json({ error: "Failed to clear attendance mark." });
  }
});
app.post("/api/admin/attendance/finalize-day", requireAuth, requireRole("ADMIN"), async (req, res) => {
  try {
    const schema = z.object({
      academicYearId: z.string().uuid(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      sessionId: z.string().uuid()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid date, academic year, or session." });
      return;
    }
    const { academicYearId, date, sessionId } = parsed.data;
    const actorId = req.authProfile.id;
    const today = getISTDateString();
    if (date > today) {
      res.status(400).json({ error: "Cannot finalize a future date." });
      return;
    }
    const summary = await db.transaction(async (tx) => {
      await tx.insert(academicCalendar).values({
        academicYearId,
        calendarDate: date,
        dayType: "WORKING_DAY",
        title: "Working Day (Finalized)",
        isFinalized: true,
        finalizedAt: /* @__PURE__ */ new Date(),
        finalizedBy: actorId
      }).onConflictDoUpdate({
        target: [academicCalendar.academicYearId, academicCalendar.calendarDate],
        set: {
          isFinalized: true,
          finalizedAt: /* @__PURE__ */ new Date(),
          finalizedBy: actorId
        }
      });
      const activeStudents = await tx.select({ id: students.id }).from(students).where(eq2(students.status, "ACTIVE"));
      const existingAtt = await tx.select({ studentId: attendance.studentId }).from(attendance).where(and(eq2(attendance.attendanceDate, date), eq2(attendance.sessionId, sessionId)));
      const existingSet = new Set(existingAtt.map((a) => a.studentId));
      const absentIds = activeStudents.filter((s) => !existingSet.has(s.id)).map((s) => s.id);
      let markedAbsentCount = 0;
      for (const sid of absentIds) {
        const [ins] = await tx.insert(attendance).values({
          studentId: sid,
          attendanceDate: date,
          sessionId,
          status: "ABSENT",
          markedBy: actorId,
          markedAt: /* @__PURE__ */ new Date(),
          source: "FINALIZATION"
        }).onConflictDoNothing({
          target: [attendance.studentId, attendance.attendanceDate, attendance.sessionId]
        }).returning();
        if (ins) {
          markedAbsentCount++;
          await tx.insert(attendanceAuditLogs).values({
            attendanceId: ins.id,
            studentId: sid,
            attendanceDate: date,
            sessionId,
            previousStatus: null,
            newStatus: "ABSENT",
            changedBy: actorId,
            changeReason: `Daily attendance finalized for ${date}`
          });
        }
      }
      return { markedAbsentCount, alreadyRecordedCount: existingSet.size };
    });
    res.json({ ok: true, ...summary });
  } catch (error) {
    console.error("Finalize day error:", error);
    res.status(500).json({ error: "Failed to finalize attendance day." });
  }
});
app.get("/api/admin/audit-logs", requireAuth, requireRole("ADMIN"), async (_req, res) => {
  try {
    const rows = await db.select({
      id: attendanceAuditLogs.id,
      attendanceDate: attendanceAuditLogs.attendanceDate,
      previousStatus: attendanceAuditLogs.previousStatus,
      newStatus: attendanceAuditLogs.newStatus,
      changeReason: attendanceAuditLogs.changeReason,
      changedAt: attendanceAuditLogs.changedAt,
      studentName: students.fullName,
      rollNumber: students.rollNumber,
      changedByName: profiles.fullName,
      sessionName: attendanceSessions.name
    }).from(attendanceAuditLogs).innerJoin(students, eq2(attendanceAuditLogs.studentId, students.id)).innerJoin(attendanceSessions, eq2(attendanceAuditLogs.sessionId, attendanceSessions.id)).leftJoin(profiles, eq2(attendanceAuditLogs.changedBy, profiles.id)).orderBy(desc(attendanceAuditLogs.changedAt)).limit(100);
    res.json({ logs: rows });
  } catch (error) {
    console.error("Audit logs error:", error);
    res.status(500).json({ error: "Failed to load audit logs." });
  }
});
app.get("/api/admin/calendar", requireAuth, requireRole("ADMIN", "STAFF"), async (req, res) => {
  try {
    const yearLabel = String(req.query.year ?? getISTDateString().slice(0, 4));
    const ayRows = await db.select().from(academicYears).where(eq2(academicYears.label, yearLabel)).limit(1);
    const ay = ayRows[0];
    if (!ay) {
      res.json({ academicYear: null, entries: [] });
      return;
    }
    const entries = await db.select().from(academicCalendar).where(eq2(academicCalendar.academicYearId, ay.id)).orderBy(academicCalendar.calendarDate);
    res.json({ academicYear: ay, entries });
  } catch (error) {
    console.error("Calendar fetch error:", error);
    res.status(500).json({ error: "Failed to load academic calendar." });
  }
});
app.post("/api/admin/calendar", requireAuth, requireRole("ADMIN"), async (req, res) => {
  try {
    const schema = z.object({
      academicYearId: z.string().uuid(),
      calendarDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      dayType: z.enum(["WORKING_DAY", "HOLIDAY", "PUBLIC_HOLIDAY", "EXAM", "SPECIAL_WORKING"]),
      title: z.string().trim().min(2).max(120),
      description: z.string().trim().max(300).optional().nullable()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid calendar entry." });
      return;
    }
    const { academicYearId, calendarDate, dayType, title, description } = parsed.data;
    const [saved] = await db.insert(academicCalendar).values({
      academicYearId,
      calendarDate,
      dayType,
      title,
      description: description || null
    }).onConflictDoUpdate({
      target: [academicCalendar.academicYearId, academicCalendar.calendarDate],
      set: { dayType, title, description: description || null }
    }).returning();
    res.status(201).json({ entry: saved });
  } catch (error) {
    console.error("Calendar upsert error:", error);
    res.status(500).json({ error: "Failed to save calendar entry." });
  }
});
app.delete("/api/admin/calendar/:id", requireAuth, requireRole("ADMIN"), async (req, res) => {
  try {
    const id = String(req.params.id);
    if (!z.string().uuid().safeParse(id).success) {
      res.status(400).json({ error: "Invalid entry ID." });
      return;
    }
    await db.delete(academicCalendar).where(eq2(academicCalendar.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error("Calendar delete error:", error);
    res.status(500).json({ error: "Failed to delete calendar entry." });
  }
});
app.put("/api/admin/academic-years/:id", requireAuth, requireRole("ADMIN"), async (req, res) => {
  try {
    const id = String(req.params.id);
    const schema = z.object({
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      weeklyHolidayDays: z.array(z.number().int().min(0).max(6)).optional(),
      isCurrent: z.boolean().optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid academic year settings." });
      return;
    }
    if (parsed.data.isCurrent) {
      await db.update(academicYears).set({ isCurrent: false });
    }
    const [updated] = await db.update(academicYears).set(parsed.data).where(eq2(academicYears.id, id)).returning();
    res.json({ academicYear: updated });
  } catch (error) {
    console.error("Academic year update error:", error);
    res.status(500).json({ error: "Failed to update academic year." });
  }
});
app.post("/api/admin/sessions", requireAuth, requireRole("ADMIN"), async (req, res) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(2).max(60),
      code: z.string().trim().min(2).max(20),
      startTime: z.string().regex(/^\d{2}:\d{2}$/),
      endTime: z.string().regex(/^\d{2}:\d{2}$/),
      isDefault: z.boolean().optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid session configuration." });
      return;
    }
    if (parsed.data.isDefault) {
      await db.update(attendanceSessions).set({ isDefault: false });
    }
    const [created] = await db.insert(attendanceSessions).values({
      name: parsed.data.name,
      code: parsed.data.code.toUpperCase(),
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
      isDefault: parsed.data.isDefault ?? false,
      isActive: true
    }).returning();
    res.status(201).json({ session: created });
  } catch (error) {
    console.error("Create session error:", error);
    res.status(500).json({ error: "Failed to create attendance session." });
  }
});
app.get("/api/admin/reports", requireAuth, requireReportsAccess, async (req, res) => {
  try {
    const yearLabel = String(req.query.year ?? getISTDateString().slice(0, 4));
    const settings = await getDefaultSettings();
    const minPct = settings.minAttendancePct;
    const [stuRows, attRows] = await Promise.all([
      db.select({
        id: students.id,
        studentId: students.studentId,
        fullName: students.fullName,
        rollNumber: students.rollNumber,
        year: students.year,
        section: students.section,
        status: students.status,
        departmentCode: departments.code,
        departmentName: departments.name
      }).from(students).innerJoin(departments, eq2(students.departmentId, departments.id)),
      db.select({
        studentId: attendance.studentId,
        attendanceDate: attendance.attendanceDate,
        status: attendance.status
      }).from(attendance).where(
        and(
          gte(attendance.attendanceDate, `${yearLabel}-01-01`),
          lte(attendance.attendanceDate, `${yearLabel}-12-31`)
        )
      )
    ]);
    const perStudent = /* @__PURE__ */ new Map();
    for (const r of attRows) {
      const cur = perStudent.get(r.studentId) ?? { present: 0, absent: 0 };
      if (r.status === "PRESENT") cur.present++;
      else cur.absent++;
      perStudent.set(r.studentId, cur);
    }
    const deptAgg = /* @__PURE__ */ new Map();
    const yearAgg = /* @__PURE__ */ new Map();
    const sectionAgg = /* @__PURE__ */ new Map();
    const studentSummaries = [];
    for (const s of stuRows) {
      const counts = perStudent.get(s.id) ?? { present: 0, absent: 0 };
      const denom = counts.present + counts.absent;
      const percentage = denom > 0 ? Math.round(counts.present / denom * 1e3) / 10 : 0;
      const dEntry = deptAgg.get(s.departmentCode) ?? {
        code: s.departmentCode,
        name: s.departmentName,
        present: 0,
        absent: 0,
        students: 0
      };
      dEntry.present += counts.present;
      dEntry.absent += counts.absent;
      dEntry.students++;
      deptAgg.set(s.departmentCode, dEntry);
      const yEntry = yearAgg.get(s.year) ?? { year: s.year, present: 0, absent: 0, students: 0 };
      yEntry.present += counts.present;
      yEntry.absent += counts.absent;
      yEntry.students++;
      yearAgg.set(s.year, yEntry);
      const secKey = `${s.departmentCode}-${s.year}-${s.section}`;
      const secEntry = sectionAgg.get(secKey) ?? {
        key: secKey,
        departmentCode: s.departmentCode,
        year: s.year,
        section: s.section,
        present: 0,
        absent: 0,
        students: 0
      };
      secEntry.present += counts.present;
      secEntry.absent += counts.absent;
      secEntry.students++;
      sectionAgg.set(secKey, secEntry);
      studentSummaries.push({
        ...s,
        totalPresent: counts.present,
        totalAbsent: counts.absent,
        totalRecorded: denom,
        percentage
      });
    }
    const monthlySummary = Array.from({ length: 12 }, (_, idx) => ({
      month: MONTH_NAMES[idx],
      shortMonth: MONTH_NAMES[idx].slice(0, 3),
      present: 0,
      absent: 0,
      percentage: 0
    }));
    for (const r of attRows) {
      const mIdx = Number(r.attendanceDate.slice(5, 7)) - 1;
      if (mIdx >= 0 && mIdx < 12) {
        if (r.status === "PRESENT") monthlySummary[mIdx].present++;
        else monthlySummary[mIdx].absent++;
      }
    }
    for (const m of monthlySummary) {
      const denom = m.present + m.absent;
      m.percentage = denom > 0 ? Math.round(m.present / denom * 1e3) / 10 : 0;
    }
    const lowAttendanceStudents = studentSummaries.filter((s) => s.status === "ACTIVE" && s.totalRecorded > 0 && s.percentage < minPct).sort((a, b) => a.percentage - b.percentage);
    const withPct = (arr) => arr.map((item) => {
      const denom = item.present + item.absent;
      return {
        ...item,
        percentage: denom > 0 ? Math.round(item.present / denom * 1e3) / 10 : 0
      };
    });
    res.json({
      yearLabel,
      minAttendancePct: minPct,
      departmentReport: withPct(Array.from(deptAgg.values())),
      yearReport: withPct(Array.from(yearAgg.values())),
      sectionReport: withPct(Array.from(sectionAgg.values())),
      monthlySummary,
      lowAttendanceStudents,
      studentSummaries
    });
  } catch (error) {
    console.error("Reports error:", error);
    res.status(500).json({ error: "Failed to load analytics reports." });
  }
});
app.get("/api/admin/staff", requireAuth, requireRole("ADMIN"), async (_req, res) => {
  try {
    const rows = await db.select({
      id: profiles.id,
      email: profiles.email,
      fullName: profiles.fullName,
      role: profiles.role,
      staffPermissions: profiles.staffPermissions,
      isActive: profiles.isActive,
      uid: profiles.uid,
      createdAt: profiles.createdAt
    }).from(profiles).where(inArray(profiles.role, ["ADMIN", "STAFF"])).orderBy(desc(profiles.createdAt));
    res.json({ staff: rows });
  } catch (error) {
    console.error("Staff list error:", error);
    res.status(500).json({ error: "Failed to load staff accounts." });
  }
});
app.post("/api/admin/staff", requireAuth, requireRole("ADMIN"), async (req, res) => {
  try {
    const schema = z.object({
      email: z.string().trim().email().max(160),
      fullName: z.string().trim().min(2).max(120),
      role: z.enum(["STAFF", "ADMIN"]).default("STAFF"),
      staffPermissions: z.object({
        canScan: z.boolean(),
        canManageAttendance: z.boolean(),
        canViewReports: z.boolean()
      }).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid staff account details." });
      return;
    }
    const email = parsed.data.email.toLowerCase();
    const [created] = await db.insert(profiles).values({
      email,
      fullName: parsed.data.fullName,
      role: parsed.data.role,
      staffPermissions: parsed.data.staffPermissions ?? {
        canScan: true,
        canManageAttendance: false,
        canViewReports: false
      },
      isActive: true
    }).onConflictDoUpdate({
      target: profiles.email,
      set: {
        fullName: parsed.data.fullName,
        role: parsed.data.role,
        staffPermissions: parsed.data.staffPermissions ?? {
          canScan: true,
          canManageAttendance: false,
          canViewReports: false
        },
        isActive: true,
        updatedAt: /* @__PURE__ */ new Date()
      }
    }).returning();
    res.status(201).json({ member: created });
  } catch (error) {
    console.error("Create staff error:", error);
    res.status(500).json({ error: "Failed to save staff account." });
  }
});
app.put("/api/admin/staff/:id", requireAuth, requireRole("ADMIN"), async (req, res) => {
  try {
    const id = String(req.params.id);
    const schema = z.object({
      isActive: z.boolean().optional(),
      staffPermissions: z.object({
        canScan: z.boolean(),
        canManageAttendance: z.boolean(),
        canViewReports: z.boolean()
      }).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid update payload." });
      return;
    }
    const [updated] = await db.update(profiles).set({ ...parsed.data, updatedAt: /* @__PURE__ */ new Date() }).where(eq2(profiles.id, id)).returning();
    res.json({ member: updated });
  } catch (error) {
    console.error("Update staff error:", error);
    res.status(500).json({ error: "Failed to update staff member." });
  }
});
app.put("/api/admin/settings", requireAuth, requireRole("ADMIN"), async (req, res) => {
  try {
    const schema = z.object({
      collegeName: z.string().trim().min(2).max(160),
      collegeSubtitle: z.string().trim().min(2).max(200),
      collegeCode: z.string().trim().min(2).max(12),
      minAttendancePct: z.coerce.number().int().min(1).max(100),
      defaultSessionMode: z.enum(["SINGLE", "MULTI"])
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid college settings." });
      return;
    }
    const [saved] = await db.insert(collegeSettings).values({
      key: "default",
      ...parsed.data,
      collegeCode: parsed.data.collegeCode.toUpperCase(),
      timezone: "Asia/Kolkata",
      updatedAt: /* @__PURE__ */ new Date()
    }).onConflictDoUpdate({
      target: collegeSettings.key,
      set: {
        ...parsed.data,
        collegeCode: parsed.data.collegeCode.toUpperCase(),
        updatedAt: /* @__PURE__ */ new Date()
      }
    }).returning();
    res.json({ settings: saved });
  } catch (error) {
    console.error("Save settings error:", error);
    res.status(500).json({ error: "Failed to save settings." });
  }
});
app.post("/api/admin/departments", requireAuth, requireRole("ADMIN"), async (req, res) => {
  try {
    const schema = z.object({
      code: z.string().trim().min(2).max(12),
      name: z.string().trim().min(2).max(120)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid department details." });
      return;
    }
    const [dept] = await db.insert(departments).values({
      code: parsed.data.code.toUpperCase(),
      name: parsed.data.name
    }).returning();
    res.status(201).json({ department: dept });
  } catch (error) {
    console.error("Create dept error:", error);
    res.status(500).json({ error: "Department code may already exist." });
  }
});
app.get("/api/student/me", requireAuth, requireRole("STUDENT"), async (req, res) => {
  try {
    const studentUuid = req.authProfile.linkedStudentId;
    if (!studentUuid) {
      res.status(404).json({ error: "No student profile linked to this account." });
      return;
    }
    const rows = await db.select({
      id: students.id,
      studentId: students.studentId,
      fullName: students.fullName,
      rollNumber: students.rollNumber,
      email: students.email,
      phone: students.phone,
      photoUrl: students.photoUrl,
      departmentName: departments.name,
      departmentCode: departments.code,
      academicYearLabel: academicYears.label,
      year: students.year,
      semester: students.semester,
      section: students.section,
      dateOfBirth: students.dateOfBirth,
      admissionYear: students.admissionYear,
      status: students.status,
      barcodeValue: barcodes.barcodeValue,
      barcodeFormat: barcodes.barcodeFormat,
      barcodeStatus: barcodes.status
    }).from(students).innerJoin(departments, eq2(students.departmentId, departments.id)).innerJoin(academicYears, eq2(students.academicYearId, academicYears.id)).leftJoin(barcodes, eq2(barcodes.studentId, students.id)).where(eq2(students.id, studentUuid)).limit(1);
    if (!rows[0]) {
      res.status(404).json({ error: "Student record not found." });
      return;
    }
    const [recentAttendance, register, settings] = await Promise.all([
      db.select({
        id: attendance.id,
        attendanceDate: attendance.attendanceDate,
        status: attendance.status,
        source: attendance.source,
        markedAt: attendance.markedAt,
        sessionName: attendanceSessions.name
      }).from(attendance).innerJoin(attendanceSessions, eq2(attendance.sessionId, attendanceSessions.id)).where(eq2(attendance.studentId, studentUuid)).orderBy(desc(attendance.attendanceDate), desc(attendance.markedAt)).limit(40),
      getStudentRegisterPayload(studentUuid),
      getDefaultSettings()
    ]);
    res.json({
      student: rows[0],
      recentAttendance,
      register,
      settings
    });
  } catch (error) {
    console.error("Student me error:", error);
    res.status(500).json({ error: "Failed to load student dashboard." });
  }
});
app.get("/api/student/register", requireAuth, requireRole("STUDENT"), async (req, res) => {
  try {
    const studentUuid = req.authProfile.linkedStudentId;
    if (!studentUuid) {
      res.status(404).json({ error: "No student profile linked." });
      return;
    }
    const year = req.query.year ? String(req.query.year) : void 0;
    const sessionId = req.query.sessionId ? String(req.query.sessionId) : void 0;
    const register = await getStudentRegisterPayload(studentUuid, year, sessionId);
    if (!register) {
      res.status(404).json({ error: "Attendance register not found." });
      return;
    }
    res.json({ register });
  } catch (error) {
    console.error("Student register error:", error);
    res.status(500).json({ error: "Failed to load attendance register." });
  }
});
async function startServer() {
  const port = Number(process.env["PORT"] || 3e3);
  const isProd = process.env["NODE_ENV"] === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path2.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path2.join(distPath, "index.html"));
    });
  }
  app.listen(port, "0.0.0.0", () => {
    console.log(`CampusRoll server running on http://0.0.0.0:${port}`);
  });
}
var server_default = app;
if (!process.env["VERCEL"]) {
  startServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}
export {
  app,
  server_default as default
};
