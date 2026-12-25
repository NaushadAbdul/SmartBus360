import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import type { MetaBundle, StaffPermissions } from '../../types';

interface StaffRow {
  id: string;
  email: string;
  fullName: string;
  role: 'ADMIN' | 'STAFF';
  staffPermissions: StaffPermissions | null;
  isActive: boolean;
  uid: string | null;
}

interface StaffAndSettingsProps {
  meta: MetaBundle;
  mode: 'staff' | 'settings';
  onMetaChanged: () => void;
}

export function StaffAndSettings({ meta, mode, onMetaChanged }: StaffAndSettingsProps) {
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [newStaff, setNewStaff] = useState({
    fullName: '',
    email: '',
    role: 'STAFF' as 'STAFF' | 'ADMIN',
    canScan: true,
    canManageAttendance: false,
    canViewReports: false,
  });

  const [settingsForm, setSettingsForm] = useState({
    collegeName: meta.settings.collegeName,
    collegeSubtitle: meta.settings.collegeSubtitle,
    collegeCode: meta.settings.collegeCode,
    minAttendancePct: meta.settings.minAttendancePct,
    defaultSessionMode: meta.settings.defaultSessionMode,
  });

  const [newDept, setNewDept] = useState({ code: '', name: '' });

  const loadStaff = async () => {
    const res = await authFetch('/api/admin/staff');
    if (res.ok) {
      const json = (await res.json()) as { staff: StaffRow[] };
      setStaff(json.staff);
    }
  };

  useEffect(() => {
    if (mode === 'staff') void loadStaff();
  }, [mode]);

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    try {
      const res = await authFetch('/api/admin/staff', {
        method: 'POST',
        body: JSON.stringify({
          fullName: newStaff.fullName,
          email: newStaff.email,
          role: newStaff.role,
          staffPermissions: {
            canScan: newStaff.canScan,
            canManageAttendance: newStaff.canManageAttendance,
            canViewReports: newStaff.canViewReports,
          },
        }),
      });
      if (!res.ok) throw new Error('Failed to save staff account.');
      setNotice(`Authorized ${newStaff.email} as ${newStaff.role}.`);
      setNewStaff({
        fullName: '',
        email: '',
        role: 'STAFF',
        canScan: true,
        canManageAttendance: false,
        canViewReports: false,
      });
      await loadStaff();
    } catch {
      setError('Unable to save staff account.');
    }
  };

  const toggleStaffActive = async (m: StaffRow) => {
    await authFetch(`/api/admin/staff/${m.id}`, {
      method: 'PUT',
      body: JSON.stringify({ isActive: !m.isActive }),
    });
    await loadStaff();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    try {
      const res = await authFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settingsForm),
      });
      if (!res.ok) throw new Error('Failed to save settings.');
      setNotice('College settings updated successfully.');
      onMetaChanged();
    } catch {
      setError('Unable to save settings.');
    }
  };

  const handleAddDept = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    try {
      const res = await authFetch('/api/admin/departments', {
        method: 'POST',
        body: JSON.stringify(newDept),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to add department.');
      setNotice(`Added department ${newDept.code.toUpperCase()}.`);
      setNewDept({ code: '', name: '' });
      onMetaChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add department.');
    }
  };

  if (mode === 'staff') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Staff Management</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Authorize faculty emails and control scanner, attendance edit, and report permissions
          </p>
        </div>

        {notice && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800">
            {notice}
          </div>
        )}
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleAddStaff} className="xl:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-slate-900">Authorize Staff / Admin</h3>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={newStaff.fullName}
                onChange={(e) => setNewStaff((p) => ({ ...p, fullName: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Google Account Email *</label>
              <input
                type="email"
                required
                value={newStaff.email}
                onChange={(e) => setNewStaff((p) => ({ ...p, email: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Role</label>
              <select
                value={newStaff.role}
                onChange={(e) => setNewStaff((p) => ({ ...p, role: e.target.value as 'STAFF' | 'ADMIN' }))}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
              >
                <option value="STAFF">Staff</option>
                <option value="ADMIN">Administrator</option>
              </select>
            </div>
            {newStaff.role === 'STAFF' && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <p className="font-semibold text-slate-700">Permissions</p>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newStaff.canScan}
                    onChange={(e) => setNewStaff((p) => ({ ...p, canScan: e.target.checked }))}
                  />
                  Barcode Scanner Access
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newStaff.canManageAttendance}
                    onChange={(e) =>
                      setNewStaff((p) => ({ ...p, canManageAttendance: e.target.checked }))
                    }
                  />
                  Manual Attendance Corrections
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newStaff.canViewReports}
                    onChange={(e) => setNewStaff((p) => ({ ...p, canViewReports: e.target.checked }))}
                  />
                  View &amp; Export Reports
                </label>
              </div>
            )}
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F2342] rounded-md cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Save Authorized Account
            </button>
          </form>

          <div className="xl:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">Authorized Accounts</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Name / Email</th>
                    <th className="px-4 py-2.5 font-semibold">Role</th>
                    <th className="px-4 py-2.5 font-semibold">Permissions</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {staff.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{m.fullName}</div>
                        <div className="text-slate-500 font-mono text-[11px]">{m.email}</div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#0F2342]">{m.role}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {m.role === 'ADMIN'
                          ? 'Full access'
                          : [
                              m.staffPermissions?.canScan ? 'Scanner' : null,
                              m.staffPermissions?.canManageAttendance ? 'Edit Attendance' : null,
                              m.staffPermissions?.canViewReports ? 'Reports' : null,
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'View only'}
                      </td>
                      <td className={`px-4 py-3 font-semibold ${m.isActive ? 'text-emerald-700' : 'text-red-700'}`}>
                        {m.isActive ? 'Active' : 'Disabled'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void toggleStaffActive(m)}
                          className="px-2.5 py-1 border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                        >
                          {m.isActive ? 'Disable' : 'Enable'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-slate-900">College Settings</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Branding printed on ID cards and attendance registers, plus departments
        </p>
      </div>

      {notice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
          {error}
        </div>
      )}

      <form onSubmit={handleSaveSettings} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 text-xs">
        <h3 className="text-sm font-bold text-slate-900">Institution Identity</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">College Name</label>
            <input
              type="text"
              required
              value={settingsForm.collegeName}
              onChange={(e) => setSettingsForm((p) => ({ ...p, collegeName: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">Subtitle / Affiliation</label>
            <input
              type="text"
              required
              value={settingsForm.collegeSubtitle}
              onChange={(e) => setSettingsForm((p) => ({ ...p, collegeSubtitle: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Short Code (Barcode Prefix)</label>
            <input
              type="text"
              required
              maxLength={10}
              value={settingsForm.collegeCode}
              onChange={(e) => setSettingsForm((p) => ({ ...p, collegeCode: e.target.value.toUpperCase() }))}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Minimum Attendance Alert (%)</label>
            <input
              type="number"
              required
              min={1}
              max={100}
              value={settingsForm.minAttendancePct}
              onChange={(e) => setSettingsForm((p) => ({ ...p, minAttendancePct: Number(e.target.value) }))}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
            />
          </div>
        </div>
        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            className="px-5 py-2 text-xs font-semibold text-white bg-[#0F2342] rounded-md cursor-pointer"
          >
            Save Settings
          </button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h3 className="text-sm font-bold text-slate-900">Departments / Branches</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          {meta.departments.map((d) => (
            <div key={d.id} className="px-3 py-2 border border-slate-200 rounded-md flex items-center justify-between">
              <span className="font-semibold text-slate-900">{d.name}</span>
              <span className="font-mono text-slate-500">{d.code}</span>
            </div>
          ))}
        </div>
        <form onSubmit={handleAddDept} className="pt-3 border-t border-slate-100 flex flex-wrap gap-2 text-xs">
          <input
            type="text"
            required
            placeholder="Code (e.g. AI)"
            value={newDept.code}
            onChange={(e) => setNewDept((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
            className="w-28 px-3 py-2 border border-slate-300 rounded-md font-mono"
          />
          <input
            type="text"
            required
            placeholder="Department Full Name"
            value={newDept.name}
            onChange={(e) => setNewDept((p) => ({ ...p, name: e.target.value }))}
            className="flex-1 min-w-[200px] px-3 py-2 border border-slate-300 rounded-md"
          />
          <button
            type="submit"
            className="px-4 py-2 font-semibold text-white bg-[#0F2342] rounded-md cursor-pointer"
          >
            Add Branch
          </button>
        </form>
      </div>
    </div>
  );
}
