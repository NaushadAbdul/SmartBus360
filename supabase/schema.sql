-- CampusRoll / Amrita Sai Smart College Attendance Management System
-- Complete Supabase PostgreSQL Schema + Row Level Security (RLS)
-- Safe to run in Supabase Dashboard -> SQL Editor (idempotent)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  uid text UNIQUE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL,
  role text NOT NULL DEFAULT 'STUDENT' CHECK (role IN ('ADMIN', 'STAFF', 'STUDENT')),
  staff_permissions jsonb DEFAULT '{"canScan": true, "canManageAttendance": false, "canViewReports": false}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS profiles_role_idx ON public.profiles (role);

-- 2. Departments
CREATE TABLE IF NOT EXISTS public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  created_at timestamp NOT NULL DEFAULT now()
);

-- 3. Academic Years
CREATE TABLE IF NOT EXISTS public.academic_years (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL UNIQUE,
  start_date text NOT NULL,
  end_date text NOT NULL,
  is_current boolean NOT NULL DEFAULT false,
  weekly_holiday_days jsonb NOT NULL DEFAULT '[0]'::jsonb,
  created_at timestamp NOT NULL DEFAULT now()
);

-- 4. Students
CREATE TABLE IF NOT EXISTS public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id text NOT NULL UNIQUE,
  profile_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  full_name text NOT NULL,
  roll_number text NOT NULL UNIQUE,
  email text NOT NULL UNIQUE,
  phone text NOT NULL,
  photo_url text,
  department_id uuid NOT NULL REFERENCES public.departments (id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years (id) ON DELETE RESTRICT,
  year text NOT NULL,
  semester text NOT NULL,
  section text NOT NULL,
  date_of_birth text,
  admission_year integer NOT NULL,
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS students_department_idx ON public.students (department_id);
CREATE INDEX IF NOT EXISTS students_academic_year_idx ON public.students (academic_year_id);
CREATE INDEX IF NOT EXISTS students_status_idx ON public.students (status);

-- 5. Barcodes (opaque Code 128 identifiers)
CREATE TABLE IF NOT EXISTS public.barcodes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL UNIQUE REFERENCES public.students (id) ON DELETE CASCADE,
  barcode_value text NOT NULL UNIQUE,
  barcode_format text NOT NULL DEFAULT 'CODE128',
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'REVOKED')),
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS barcodes_value_idx ON public.barcodes (barcode_value);

-- 6. Attendance Sessions
CREATE TABLE IF NOT EXISTS public.attendance_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  start_time text NOT NULL,
  end_time text NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp NOT NULL DEFAULT now()
);

-- 7. Attendance
CREATE TABLE IF NOT EXISTS public.attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students (id) ON DELETE CASCADE,
  attendance_date text NOT NULL,
  session_id uuid NOT NULL REFERENCES public.attendance_sessions (id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'PRESENT' CHECK (status IN ('PRESENT', 'ABSENT')),
  marked_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  marked_at timestamp NOT NULL DEFAULT now(),
  source text NOT NULL DEFAULT 'BARCODE_SCAN' CHECK (source IN ('BARCODE_SCAN', 'MANUAL', 'FINALIZATION', 'CORRECTION')),
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS attendance_student_date_session_uidx
  ON public.attendance (student_id, attendance_date, session_id);
CREATE INDEX IF NOT EXISTS attendance_date_idx ON public.attendance (attendance_date);
CREATE INDEX IF NOT EXISTS attendance_student_idx ON public.attendance (student_id);

-- 8. Academic Calendar
CREATE TABLE IF NOT EXISTS public.academic_calendar (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id uuid NOT NULL REFERENCES public.academic_years (id) ON DELETE CASCADE,
  calendar_date text NOT NULL,
  day_type text NOT NULL CHECK (day_type IN ('WORKING_DAY', 'HOLIDAY', 'PUBLIC_HOLIDAY', 'EXAM', 'SPECIAL_WORKING')),
  title text NOT NULL,
  description text,
  is_finalized boolean NOT NULL DEFAULT false,
  finalized_at timestamp,
  finalized_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS academic_calendar_year_date_uidx
  ON public.academic_calendar (academic_year_id, calendar_date);

-- 9. Scan Logs
CREATE TABLE IF NOT EXISTS public.scan_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barcode_value text NOT NULL,
  student_id uuid REFERENCES public.students (id) ON DELETE SET NULL,
  scanned_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  scanned_at timestamp NOT NULL DEFAULT now(),
  result text NOT NULL CHECK (result IN ('SUCCESS', 'DUPLICATE', 'NOT_FOUND', 'INACTIVE', 'INVALID')),
  failure_reason text,
  session_id uuid REFERENCES public.attendance_sessions (id) ON DELETE SET NULL,
  attendance_date text
);
CREATE INDEX IF NOT EXISTS scan_logs_scanned_at_idx ON public.scan_logs (scanned_at);

-- 10. Attendance Audit Logs
CREATE TABLE IF NOT EXISTS public.attendance_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attendance_id uuid REFERENCES public.attendance (id) ON DELETE SET NULL,
  student_id uuid NOT NULL REFERENCES public.students (id) ON DELETE CASCADE,
  attendance_date text NOT NULL,
  session_id uuid NOT NULL REFERENCES public.attendance_sessions (id) ON DELETE RESTRICT,
  previous_status text,
  new_status text NOT NULL,
  changed_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  change_reason text NOT NULL,
  changed_at timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_logs_changed_at_idx ON public.attendance_audit_logs (changed_at);

-- 11. College Settings
CREATE TABLE IF NOT EXISTS public.college_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE DEFAULT 'default',
  college_name text NOT NULL DEFAULT 'Amrita Sai Institute of Science & Technology',
  college_subtitle text NOT NULL DEFAULT 'Autonomous · Accredited Engineering College',
  college_code text NOT NULL DEFAULT 'ASIST',
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  min_attendance_pct integer NOT NULL DEFAULT 75,
  default_session_mode text NOT NULL DEFAULT 'SINGLE' CHECK (default_session_mode IN ('SINGLE', 'MULTI')),
  updated_at timestamp NOT NULL DEFAULT now()
);

-- ==========================================
-- REFERENCE SEED DATA (No Fake Students)
-- ==========================================

INSERT INTO public.college_settings (key, college_name, college_subtitle, college_code, timezone, min_attendance_pct, default_session_mode)
VALUES ('default', 'Amrita Sai Institute of Science & Technology', 'Autonomous · Accredited Engineering College', 'ASIST', 'Asia/Kolkata', 75, 'SINGLE')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.departments (code, name) VALUES
  ('CSE', 'Computer Science & Engineering'),
  ('CSM', 'Computer Science & Engineering - AIML'),
  ('ECE', 'Electronics & Communication Engineering'),
  ('EEE', 'Electrical & Electronics Engineering'),
  ('ME', 'Mechanical Engineering'),
  ('CE', 'Civil Engineering'),
  ('IT', 'Information Technology')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.academic_years (label, start_date, end_date, is_current, weekly_holiday_days) VALUES
  ('2025', '2025-01-01', '2025-12-31', false, '[0]'::jsonb),
  ('2026', '2026-01-01', '2026-12-31', true, '[0]'::jsonb),
  ('2027', '2027-01-01', '2027-12-31', false, '[0]'::jsonb)
ON CONFLICT (label) DO NOTHING;

INSERT INTO public.attendance_sessions (name, code, start_time, end_time, is_default, is_active) VALUES
  ('Daily Attendance', 'DAILY', '08:30', '16:30', true, true),
  ('Morning Session', 'MORNING', '09:00', '12:30', false, true),
  ('Afternoon Session', 'AFTERNOON', '13:30', '16:30', false, true)
ON CONFLICT (code) DO NOTHING;

-- Optional: Seed initial Admin profile (replace email if different)
INSERT INTO public.profiles (email, full_name, role, is_active)
VALUES ('naushadabdul2006@gmail.com', 'College Administrator', 'ADMIN', true)
ON CONFLICT (email) DO NOTHING;

-- ==========================================
-- ROW LEVEL SECURITY (RLS)
-- ==========================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.barcodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_calendar ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scan_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.college_settings ENABLE ROW LEVEL SECURITY;

-- Public read-only reference metadata
DROP POLICY IF EXISTS "public_read_college_settings" ON public.college_settings;
CREATE POLICY "public_read_college_settings" ON public.college_settings FOR SELECT USING (true);

DROP POLICY IF EXISTS "public_read_departments" ON public.departments;
CREATE POLICY "public_read_departments" ON public.departments FOR SELECT USING (true);

DROP POLICY IF EXISTS "public_read_academic_years" ON public.academic_years;
CREATE POLICY "public_read_academic_years" ON public.academic_years FOR SELECT USING (true);

-- Helper functions (SECURITY DEFINER avoids recursive RLS lookup)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles
  WHERE uid = auth.uid()::text AND is_active = true
  LIMIT 1;
$$;

-- Profiles: users read their own; admins read/manage all
DROP POLICY IF EXISTS "profiles_self_read" ON public.profiles;
CREATE POLICY "profiles_self_read" ON public.profiles
  FOR SELECT USING (uid = auth.uid()::text OR public.current_user_role() = 'ADMIN');

-- Students: student reads own row; admin/staff read all
DROP POLICY IF EXISTS "students_read_scoped" ON public.students;
CREATE POLICY "students_read_scoped" ON public.students
  FOR SELECT USING (
    profile_id IN (SELECT id FROM public.profiles WHERE uid = auth.uid()::text)
    OR public.current_user_role() IN ('ADMIN', 'STAFF')
  );

-- Barcodes: student reads own; admin/staff read all
DROP POLICY IF EXISTS "barcodes_read_scoped" ON public.barcodes;
CREATE POLICY "barcodes_read_scoped" ON public.barcodes
  FOR SELECT USING (
    student_id IN (
      SELECT s.id FROM public.students s
      JOIN public.profiles p ON p.id = s.profile_id
      WHERE p.uid = auth.uid()::text
    )
    OR public.current_user_role() IN ('ADMIN', 'STAFF')
  );

-- Attendance sessions & calendar: authenticated users can read
DROP POLICY IF EXISTS "sessions_auth_read" ON public.attendance_sessions;
CREATE POLICY "sessions_auth_read" ON public.attendance_sessions
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "calendar_auth_read" ON public.academic_calendar;
CREATE POLICY "calendar_auth_read" ON public.academic_calendar
  FOR SELECT TO authenticated USING (true);

-- Attendance: student reads own rows; admin/staff read all (all writes go through backend service role)
DROP POLICY IF EXISTS "attendance_read_scoped" ON public.attendance;
CREATE POLICY "attendance_read_scoped" ON public.attendance
  FOR SELECT USING (
    student_id IN (
      SELECT s.id FROM public.students s
      JOIN public.profiles p ON p.id = s.profile_id
      WHERE p.uid = auth.uid()::text
    )
    OR public.current_user_role() IN ('ADMIN', 'STAFF')
  );

-- Scan logs & audit logs: admin/staff read only
DROP POLICY IF EXISTS "scan_logs_staff_read" ON public.scan_logs;
CREATE POLICY "scan_logs_staff_read" ON public.scan_logs
  FOR SELECT USING (public.current_user_role() IN ('ADMIN', 'STAFF'));

DROP POLICY IF EXISTS "audit_logs_admin_read" ON public.attendance_audit_logs;
CREATE POLICY "audit_logs_admin_read" ON public.attendance_audit_logs
  FOR SELECT USING (public.current_user_role() = 'ADMIN');
