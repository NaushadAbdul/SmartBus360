export type UserRole = 'ADMIN' | 'STAFF' | 'STUDENT';

export interface StaffPermissions {
  canScan: boolean;
  canManageAttendance: boolean;
  canViewReports: boolean;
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

export interface CollegeSettings {
  id: string;
  collegeName: string;
  collegeSubtitle: string;
  collegeCode: string;
  timezone: string;
  minAttendancePct: number;
  defaultSessionMode: 'SINGLE' | 'MULTI';
}

export interface Department {
  id: string;
  code: string;
  name: string;
}

export interface AcademicYear {
  id: string;
  label: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  weeklyHolidayDays: number[];
}

export interface AttendanceSession {
  id: string;
  name: string;
  code: string;
  startTime: string;
  endTime: string;
  isDefault: boolean;
  isActive: boolean;
}

export interface StudentRecord {
  id: string;
  studentId: string;
  fullName: string;
  rollNumber: string;
  email: string;
  phone: string;
  photoUrl: string | null;
  departmentId?: string;
  departmentName: string;
  departmentCode: string;
  academicYearId?: string;
  academicYearLabel?: string;
  year: string;
  semester: string;
  section: string;
  dateOfBirth?: string | null;
  admissionYear: number;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt?: string;
  barcodeValue: string | null;
  barcodeFormat?: string | null;
  barcodeStatus?: string | null;
}

export type RegisterCellCode = 'P' | 'A' | '' | 'NA';

export interface RegisterMonthRow {
  monthIndex: number;
  monthName: string;
  days: RegisterCellCode[];
  dayTitles: string[];
  totalP: number;
  totalA: number;
  workingDays: number;
  percentage: number;
}

export interface DigitalRegisterData {
  academicYearLabel: string;
  yearNumber: number;
  sessionLabel: string;
  student: {
    id: string;
    studentId: string;
    fullName: string;
    rollNumber: string;
    branch: string;
    branchCode: string;
    year: string;
    semester: string;
    section: string;
    email: string;
    photoUrl: string | null;
    status: string;
  };
  months: RegisterMonthRow[];
  annualSummary: {
    totalP: number;
    totalA: number;
    workingDays: number;
    percentage: number;
  };
  generatedAtDate: string;
}

export interface AttendanceRecordItem {
  id: string;
  studentUuid?: string;
  studentName?: string;
  studentId?: string;
  rollNumber?: string;
  departmentCode?: string;
  departmentName?: string;
  year?: string;
  section?: string;
  attendanceDate: string;
  markedAt: string;
  status: 'PRESENT' | 'ABSENT';
  source: string;
  sessionId?: string;
  sessionName: string;
  scannedByName?: string | null;
}

export interface ScanResultPayload {
  status: 'RECORDED' | 'DUPLICATE' | 'NOT_FOUND' | 'INACTIVE' | 'INVALID' | 'ERROR';
  message: string;
  student?: {
    id: string;
    studentId: string;
    fullName: string;
    rollNumber: string;
    photoUrl: string | null;
    year: string;
    semester: string;
    section: string;
    status: string;
    departmentName: string;
    departmentCode: string;
    barcodeValue: string | null;
  };
  attendanceDate?: string;
  attendanceTime?: string;
  sessionName?: string;
  attendanceStatus?: string;
}

export interface MetaBundle {
  departments: Department[];
  academicYears: AcademicYear[];
  sessions: AttendanceSession[];
  settings: CollegeSettings;
  todayIST: string;
}
