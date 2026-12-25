import { Download, Printer } from 'lucide-react';
import { AvatarBox } from './AvatarBox';
import { BarcodeDisplay } from './BarcodeDisplay';
import { COLLEGE_CREST_URL, downloadStudentIdCardPDF } from '../lib/exports';
import type { CollegeSettings, StudentRecord } from '../types';

interface StudentIdCardProps {
  student: StudentRecord;
  settings: CollegeSettings;
  showActions?: boolean;
}

export function StudentIdCard({ student, settings, showActions = true }: StudentIdCardProps) {
  return (
    <div className="flex flex-col items-start gap-3 w-full max-w-[420px]">
      <div className="w-full bg-white border border-slate-300 rounded-xl overflow-hidden shadow-sm print-only-full">
        {/* Card header */}
        <div className="bg-[#0F2342] px-4 py-3 flex items-center gap-3 text-white">
          <div className="w-10 h-10 rounded-md bg-white p-1 shrink-0 flex items-center justify-center">
            <img
              src={COLLEGE_CREST_URL}
              alt={settings.collegeName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-tight truncate">{settings.collegeName}</p>
            <p className="text-[11px] text-blue-100 mt-0.5 truncate">Student Identity Card · Code 128</p>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 flex gap-4 items-start">
          <AvatarBox name={student.fullName} photoUrl={student.photoUrl} size="xl" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <h3 className="text-base font-bold text-slate-900 leading-tight truncate">
              {student.fullName}
            </h3>
            <dl className="text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Roll No</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">{student.rollNumber}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Student ID</dt>
                <dd className="font-mono font-medium text-slate-800 tabular-nums">{student.studentId}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Branch</dt>
                <dd className="font-medium text-slate-800 truncate">{student.departmentCode}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Year / Sec</dt>
                <dd className="font-medium text-slate-800">
                  {student.year} · Sec {student.section}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Barcode strip */}
        <div className="px-4 pb-4 pt-2 border-t border-slate-100 bg-slate-50/60">
          {student.barcodeValue ? (
            <BarcodeDisplay
              value={student.barcodeValue}
              height={46}
              width={1.8}
              showActions={false}
              compact
            />
          ) : (
            <p className="text-xs text-slate-500 text-center py-3">Barcode not assigned</p>
          )}
        </div>
      </div>

      {showActions && (
        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => downloadStudentIdCardPDF(student, settings)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F2342] rounded-md hover:bg-[#17345E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download PDF ID Card
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print ID Card
          </button>
        </div>
      )}
    </div>
  );
}
