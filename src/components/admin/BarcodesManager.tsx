import { useEffect, useState } from 'react';
import { CreditCard, Search, X } from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { AvatarBox } from '../AvatarBox';
import { BarcodeDisplay } from '../BarcodeDisplay';
import { StudentIdCard } from '../StudentIdCard';
import type { MetaBundle, StudentRecord } from '../../types';

interface BarcodesManagerProps {
  meta: MetaBundle;
  onOpenStudent: (id: string) => void;
}

export function BarcodesManager({ meta, onOpenStudent }: BarcodesManagerProps) {
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [idCardStudent, setIdCardStudent] = useState<StudentRecord | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await authFetch('/api/admin/students');
        if (res.ok) {
          const json = (await res.json()) as { students: StudentRecord[] };
          setStudents(json.students);
        }
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const filtered = students.filter((s) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return `${s.fullName} ${s.rollNumber} ${s.studentId} ${s.barcodeValue ?? ''} ${s.departmentCode}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Barcode Management</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Automatically generated Code 128 barcodes for every registered student
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student or barcode..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2342]/20"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-56 bg-white border border-slate-200 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center">
          <p className="text-sm font-semibold text-slate-800">No barcodes found</p>
          <p className="text-xs text-slate-500 mt-1">
            Register students to automatically generate their unique Code 128 barcodes.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((s) => (
            <div key={s.id} className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <div className="flex items-center gap-3">
                <AvatarBox name={s.fullName} photoUrl={s.photoUrl} size="md" />
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onOpenStudent(s.id)}
                    className="text-sm font-bold text-slate-900 hover:text-[#0F2342] truncate block cursor-pointer"
                  >
                    {s.fullName}
                  </button>
                  <p className="text-xs text-slate-500 truncate">
                    {s.rollNumber} · {s.departmentCode} · {s.year}
                  </p>
                </div>
              </div>

              {s.barcodeValue ? (
                <BarcodeDisplay
                  value={s.barcodeValue}
                  filenameBase={s.rollNumber}
                  height={52}
                  width={1.7}
                  compact
                />
              ) : (
                <p className="text-xs text-slate-500 text-center py-4">Not assigned</p>
              )}

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-semibold ${
                    s.status === 'ACTIVE' ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {s.status}
                </span>
                <button
                  type="button"
                  onClick={() => setIdCardStudent(s)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2342] border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  ID Card
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ID Card Modal */}
      {idCardStudent && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-5 max-w-md w-full space-y-4 shadow-xl">
            <div className="flex items-center justify-between no-print">
              <h3 className="text-sm font-bold text-slate-900">Digital Student ID Card</h3>
              <button
                type="button"
                onClick={() => setIdCardStudent(null)}
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <StudentIdCard student={idCardStudent} settings={meta.settings} />
          </div>
        </div>
      )}
    </div>
  );
}
