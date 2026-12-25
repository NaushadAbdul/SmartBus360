import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export type UserRole = 'ADMIN' | 'STAFF' | 'STUDENT';

export interface StaffPermissions {
  canScan: boolean;
  canManageAttendance: boolean;
  canViewReports: boolean;
}

export const profiles = pgTable(
  'profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    uid: text('uid').unique(),
    email: text('email').notNull().unique(),
    fullName: text('full_name').notNull(),
    role: text('role').$type<UserRole>().notNull().default('STUDENT'),
    staffPermissions: jsonb('staff_permissions').$type<StaffPermissions>().default({
      canScan: true,
      canManageAttendance: false,
      canViewReports: false,
    }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('profiles_role_idx').on(table.role)],
);

export const departments = pgTable('departments', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const academicYears = pgTable('academic_years', {
  id: uuid('id').defaultRandom().primaryKey(),
  label: text('label').notNull().unique(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  isCurrent: boolean('is_current').notNull().default(false),
  weeklyHolidayDays: jsonb('weekly_holiday_days').$type<number[]>().notNull().default([0]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const students = pgTable(
  'students',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    studentId: text('student_id').notNull().unique(),
    profileId: uuid('profile_id').references(() => profiles.id, { onDelete: 'set null' }),
    fullName: text('full_name').notNull(),
    rollNumber: text('roll_number').notNull().unique(),
    email: text('email').notNull().unique(),
    phone: text('phone').notNull(),
    photoUrl: text('photo_url'),
    departmentId: uuid('department_id')
      .references(() => departments.id, { onDelete: 'restrict' })
      .notNull(),
    academicYearId: uuid('academic_year_id')
      .references(() => academicYears.id, { onDelete: 'restrict' })
      .notNull(),
    year: text('year').notNull(),
    semester: text('semester').notNull(),
    section: text('section').notNull(),
    dateOfBirth: text('date_of_birth'),
    admissionYear: integer('admission_year').notNull(),
    status: text('status').$type<'ACTIVE' | 'INACTIVE'>().notNull().default('ACTIVE'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('students_department_idx').on(table.departmentId),
    index('students_academic_year_idx').on(table.academicYearId),
    index('students_status_idx').on(table.status),
  ],
);

export const barcodes = pgTable(
  'barcodes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    studentId: uuid('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    barcodeValue: text('barcode_value').notNull().unique(),
    barcodeFormat: text('barcode_format').notNull().default('CODE128'),
    status: text('status').$type<'ACTIVE' | 'REVOKED'>().notNull().default('ACTIVE'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('barcodes_value_idx').on(table.barcodeValue)],
);

export const attendanceSessions = pgTable('attendance_sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  code: text('code').notNull().unique(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  isDefault: boolean('is_default').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const attendance = pgTable(
  'attendance',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    studentId: uuid('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    attendanceDate: text('attendance_date').notNull(),
    sessionId: uuid('session_id')
      .references(() => attendanceSessions.id, { onDelete: 'restrict' })
      .notNull(),
    status: text('status').$type<'PRESENT' | 'ABSENT'>().notNull().default('PRESENT'),
    markedBy: uuid('marked_by').references(() => profiles.id, { onDelete: 'set null' }),
    markedAt: timestamp('marked_at').defaultNow().notNull(),
    source: text('source')
      .$type<'BARCODE_SCAN' | 'MANUAL' | 'FINALIZATION' | 'CORRECTION'>()
      .notNull()
      .default('BARCODE_SCAN'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('attendance_student_date_session_uidx').on(
      table.studentId,
      table.attendanceDate,
      table.sessionId,
    ),
    index('attendance_date_idx').on(table.attendanceDate),
    index('attendance_student_idx').on(table.studentId),
  ],
);

export const academicCalendar = pgTable(
  'academic_calendar',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    academicYearId: uuid('academic_year_id')
      .references(() => academicYears.id, { onDelete: 'cascade' })
      .notNull(),
    calendarDate: text('calendar_date').notNull(),
    dayType: text('day_type')
      .$type<'WORKING_DAY' | 'HOLIDAY' | 'PUBLIC_HOLIDAY' | 'EXAM' | 'SPECIAL_WORKING'>()
      .notNull(),
    title: text('title').notNull(),
    description: text('description'),
    isFinalized: boolean('is_finalized').notNull().default(false),
    finalizedAt: timestamp('finalized_at'),
    finalizedBy: uuid('finalized_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('academic_calendar_year_date_uidx').on(
      table.academicYearId,
      table.calendarDate,
    ),
  ],
);

export const scanLogs = pgTable(
  'scan_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    barcodeValue: text('barcode_value').notNull(),
    studentId: uuid('student_id').references(() => students.id, { onDelete: 'set null' }),
    scannedBy: uuid('scanned_by').references(() => profiles.id, { onDelete: 'set null' }),
    scannedAt: timestamp('scanned_at').defaultNow().notNull(),
    result: text('result')
      .$type<'SUCCESS' | 'DUPLICATE' | 'NOT_FOUND' | 'INACTIVE' | 'INVALID'>()
      .notNull(),
    failureReason: text('failure_reason'),
    sessionId: uuid('session_id').references(() => attendanceSessions.id, { onDelete: 'set null' }),
    attendanceDate: text('attendance_date'),
  },
  (table) => [index('scan_logs_scanned_at_idx').on(table.scannedAt)],
);

export const attendanceAuditLogs = pgTable(
  'attendance_audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    attendanceId: uuid('attendance_id').references(() => attendance.id, { onDelete: 'set null' }),
    studentId: uuid('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    attendanceDate: text('attendance_date').notNull(),
    sessionId: uuid('session_id')
      .references(() => attendanceSessions.id, { onDelete: 'restrict' })
      .notNull(),
    previousStatus: text('previous_status'),
    newStatus: text('new_status').notNull(),
    changedBy: uuid('changed_by').references(() => profiles.id, { onDelete: 'set null' }),
    changeReason: text('change_reason').notNull(),
    changedAt: timestamp('changed_at').defaultNow().notNull(),
  },
  (table) => [index('audit_logs_changed_at_idx').on(table.changedAt)],
);

export const collegeSettings = pgTable('college_settings', {
  id: uuid('id').defaultRandom().primaryKey(),
  key: text('key').notNull().unique().default('default'),
  collegeName: text('college_name').notNull().default('National Institute of Engineering & Technology'),
  collegeSubtitle: text('college_subtitle').notNull().default('Autonomous · Affiliated to State Technical University'),
  collegeCode: text('college_code').notNull().default('NIET'),
  timezone: text('timezone').notNull().default('Asia/Kolkata'),
  minAttendancePct: integer('min_attendance_pct').notNull().default(75),
  defaultSessionMode: text('default_session_mode').$type<'SINGLE' | 'MULTI'>().notNull().default('SINGLE'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
