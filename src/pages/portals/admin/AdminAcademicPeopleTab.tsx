import React, { useState } from 'react';
import { Download, Link2, Plus, Search, Trash2, UserPlus } from 'lucide-react';
import { PaginationBar } from '../../../components/erp/PaginationBar';
import { StudentProfileModal } from '../../../components/erp/StudentProfileModal';
import { ConfirmModal } from '../../../components/MotionPrimitives';
import { useAuth } from '../../../context/AuthContext';
import { useSchoolData } from '../../../context/SchoolDataContext';
import { exportCsvReport } from '../../../services/repository';
import type {
  AttendanceStatus,
  ParentRecord,
  StudentRecord,
  TeacherRecord,
  TimetableSlot,
} from '../../../types/school';

export const AdminAcademicPeopleTab: React.FC<{
  sectionView: 'students' | 'teachers' | 'parents' | 'academics';
  notify: (msg: string) => void;
}> = ({ sectionView, notify }) => {
  const { user } = useAuth();
  const {
    data,
    upsertStudent,
    deleteStudent,
    upsertTeacher,
    deleteTeacher,
    upsertParent,
    linkParentStudent,
    upsertClass,
    upsertSection,
    upsertSubject,
    upsertTeacherAssignment,
    upsertTimetableSlot,
    recordAudit,
  } = useSchoolData();

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [studentPage, setStudentPage] = useState(1);
  const [studentPageSize, setStudentPageSize] = useState(25);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{
    kind: 'student' | 'teacher';
    id: string;
    label: string;
  } | null>(null);

  // New Student Form
  const [newStudent, setNewStudent] = useState({
    admission_number: `RIS-${new Date().getFullYear()}-${String(data.students.length + 101)}`,
    full_name: '',
    date_of_birth: '2012-05-14',
    gender: 'Male',
    class_id: data.classes[0]?.id || 'cls-10',
    section_id: data.sections[0]?.id || 'sec-10a',
    roll_number: String(data.students.length + 1),
    guardian_name: '',
    phone: '',
    email: '',
    address: 'Kotla Vihar Phase II, New Delhi',
    blood_group: 'O+',
  });

  // New Teacher Form
  const [newTeacher, setNewTeacher] = useState({
    employee_id: `TCH-${String(data.teachers.length + 101)}`,
    full_name: '',
    email: '',
    phone: '',
    designation: 'TGT Educator',
    qualification: 'M.Sc., B.Ed.',
    subjectsText: 'Mathematics',
  });

  // New Parent Form
  const [newParent, setNewParent] = useState({
    full_name: '',
    email: '',
    phone: '',
    occupation: '',
    address: 'Kotla Vihar Phase II, New Delhi',
    link_student_id: data.students[0]?.id || '',
    relationship: 'Mother / Father',
  });

  // Class / Section / Subject / Timetable Forms
  const [newClassName, setNewClassName] = useState('');
  const [newSection, setNewSection] = useState({
    class_id: data.classes[0]?.id || 'cls-10',
    name: 'C',
    room_number: 'Room 104',
  });
  const [newSubject, setNewSubject] = useState({
    class_id: data.classes[0]?.id || 'cls-10',
    name: '',
    code: '',
  });
  const [newSlot, setNewSlot] = useState<Omit<TimetableSlot, 'id'>>({
    class_id: data.classes[0]?.id || 'cls-10',
    section_id: data.sections[0]?.id || 'sec-10a',
    day_of_week: 'Monday',
    period_number: 4,
    time_range: '10:30 – 11:15',
    subject_id: data.subjects[0]?.id || 'sub-math10',
    teacher_id: data.teachers[0]?.id || 'tch-1',
    room: 'Room 201',
  });

  const getClassName = (cid: string) => data.classes.find((c) => c.id === cid)?.name || cid;
  const getSectionName = (sid: string) => data.sections.find((s) => s.id === sid)?.name || sid;

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudent.full_name.trim()) return;
    const record: StudentRecord = {
      id: `stu-${Date.now()}`,
      user_id: null,
      ...newStudent,
      full_name: newStudent.full_name.trim(),
      photo_url: '',
      documents: [],
      is_active: true,
      is_sample: false,
      created_at: new Date().toISOString().slice(0, 10),
    };
    await upsertStudent(record);
    recordAudit(
      user?.email || 'admin',
      'admin',
      'Create Student',
      'students',
      `Added student ${record.full_name} (${record.admission_number})`
    );
    setNewStudent((prev) => ({
      ...prev,
      admission_number: `RIS-${new Date().getFullYear()}-${String(data.students.length + 102)}`,
      full_name: '',
      guardian_name: '',
      phone: '',
      email: '',
    }));
    notify('Student record added to central database.');
  };

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeacher.full_name.trim()) return;
    const record: TeacherRecord = {
      id: `tch-${Date.now()}`,
      user_id: null,
      employee_id: newTeacher.employee_id.trim(),
      full_name: newTeacher.full_name.trim(),
      email: newTeacher.email.trim(),
      phone: newTeacher.phone.trim(),
      designation: newTeacher.designation.trim(),
      qualification: newTeacher.qualification.trim(),
      subjects: newTeacher.subjectsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      can_edit_attendance: true,
      can_message_parents: true,
      can_access_finance: false,
      attendance_status_today: 'Present',
      is_active: true,
      is_sample: false,
    };
    await upsertTeacher(record);
    recordAudit(
      user?.email || 'admin',
      'admin',
      'Create Teacher',
      'teachers',
      `Added teacher ${record.full_name} (${record.employee_id})`
    );
    setNewTeacher((prev) => ({
      ...prev,
      employee_id: `TCH-${String(data.teachers.length + 102)}`,
      full_name: '',
      email: '',
      phone: '',
    }));
    notify('Teacher profile added.');
  };

  const handleAddParent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newParent.full_name.trim()) return;
    const parentId = `par-${Date.now()}`;
    const record: ParentRecord = {
      id: parentId,
      user_id: null,
      full_name: newParent.full_name.trim(),
      email: newParent.email.trim(),
      phone: newParent.phone.trim(),
      occupation: newParent.occupation.trim() || 'Parent / Guardian',
      address: newParent.address.trim(),
      can_message_teachers: true,
      is_active: true,
      is_sample: false,
    };
    await upsertParent(record);
    if (newParent.link_student_id) {
      await linkParentStudent({
        id: `sp-${Date.now()}`,
        student_id: newParent.link_student_id,
        parent_id: parentId,
        relationship: newParent.relationship,
      });
    }
    recordAudit(
      user?.email || 'admin',
      'admin',
      'Create Parent',
      'parents',
      `Added parent ${record.full_name}`
    );
    setNewParent((prev) => ({
      ...prev,
      full_name: '',
      email: '',
      phone: '',
      occupation: '',
    }));
    notify('Parent account & student link saved.');
  };

  if (sectionView === 'students') {
    const filteredStudents = data.students.filter((s) => {
      const q = search.trim().toLowerCase();
      const matchQuery =
        !q ||
        s.full_name.toLowerCase().includes(q) ||
        s.admission_number.toLowerCase().includes(q) ||
        s.guardian_name.toLowerCase().includes(q);
      const matchClass = classFilter === 'all' || s.class_id === classFilter;
      return matchQuery && matchClass;
    });

    const pagedStudents = filteredStudents.slice(
      (studentPage - 1) * studentPageSize,
      studentPage * studentPageSize
    );
    const activeRfidByStudent = new Map(
      data.rfidCards.filter((c) => c.status === 'Active').map((c) => [c.student_id, c.card_uid])
    );

    const selectedStudent = data.students.find((s) => s.id === selectedStudentId) || null;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#0F294A]">Student Management</h2>
            <p className="text-xs text-[#525B66]">
              Add, edit, filter, link parents, inspect marks/attendance, and export records.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              exportCsvReport(
                'ris-students.csv',
                ['Admission No', 'Name', 'Class', 'Section', 'Roll No', 'Guardian', 'Phone', 'Status'],
                filteredStudents.map((s) => [
                  s.admission_number,
                  s.full_name,
                  getClassName(s.class_id),
                  getSectionName(s.section_id),
                  s.roll_number,
                  s.guardian_name,
                  s.phone,
                  s.is_active ? 'Active' : 'Inactive',
                ])
              )
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#1B4170] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export Students CSV</span>
          </button>
        </div>

        {/* Add Student Form */}
        <form
          onSubmit={handleAddStudent}
          className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B68F43] flex items-center gap-2">
            <UserPlus className="w-4 h-4" aria-hidden="true" />
            <span>Admit / Register Student</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <input
              type="text"
              required
              placeholder="Full Name *"
              value={newStudent.full_name}
              onChange={(e) => setNewStudent({ ...newStudent, full_name: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#0F294A]/20"
            />
            <input
              type="text"
              required
              placeholder="Admission No."
              value={newStudent.admission_number}
              onChange={(e) => setNewStudent({ ...newStudent, admission_number: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
            />
            <select
              value={newStudent.class_id}
              onChange={(e) => {
                const cid = e.target.value;
                const sec = data.sections.find((s) => s.class_id === cid);
                setNewStudent({
                  ...newStudent,
                  class_id: cid,
                  section_id: sec?.id || newStudent.section_id,
                });
              }}
              className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
            >
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={newStudent.section_id}
              onChange={(e) => setNewStudent({ ...newStudent, section_id: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
            >
              {data.sections
                .filter((s) => s.class_id === newStudent.class_id)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    Section {s.name}
                  </option>
                ))}
            </select>
            <input
              type="text"
              placeholder="Roll No."
              value={newStudent.roll_number}
              onChange={(e) => setNewStudent({ ...newStudent, roll_number: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
            />
            <input
              type="text"
              placeholder="Guardian Name"
              value={newStudent.guardian_name}
              onChange={(e) => setNewStudent({ ...newStudent, guardian_name: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#0F294A]/20"
            />
            <input
              type="tel"
              placeholder="Phone"
              value={newStudent.phone}
              onChange={(e) => setNewStudent({ ...newStudent, phone: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#0F294A]/20"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold hover:bg-[#1B4170] cursor-pointer"
            >
              + Add Student
            </button>
          </div>
        </form>

        {/* Search & Filter */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#525B66] absolute left-3 top-2.5" aria-hidden="true" />
            <input
              type="search"
              placeholder="Search by student, admission no., or guardian..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#0F294A]/15 bg-white text-xs"
            />
          </div>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/15 bg-white text-xs"
          >
            <option value="all">All Classes</option>
            {data.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Table */}
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F7F6F1] border-b border-[#0F294A]/12 text-[#525B66]">
                <th className="py-3 px-4 font-semibold">Admission No.</th>
                <th className="py-3 px-4 font-semibold">Student</th>
                <th className="py-3 px-4 font-semibold">Class / Section</th>
                <th className="py-3 px-4 font-semibold">Guardian</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0F294A]/10">
              {pagedStudents.map((stu) => (
                <tr key={stu.id} className="hover:bg-[#F7F6F1]/50">
                  <td className="py-3 px-4 font-mono text-[#0F294A]">{stu.admission_number}</td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => setSelectedStudentId(stu.id)}
                      className="font-semibold text-[#0F294A] hover:text-[#B68F43] hover:underline text-left cursor-pointer"
                    >
                      {stu.full_name}
                    </button>
                    <p className="text-[11px] text-[#525B66]">
                      Roll #{stu.roll_number} · {stu.is_sample ? 'Demo Record' : 'School Record'}
                      {activeRfidByStudent.get(stu.id)
                        ? ` · RFID ${activeRfidByStudent.get(stu.id)}`
                        : ''}
                    </p>
                  </td>
                  <td className="py-3 px-4">
                    {getClassName(stu.class_id)} – {getSectionName(stu.section_id)}
                  </td>
                  <td className="py-3 px-4">
                    <p>{stu.guardian_name || '—'}</p>
                    <p className="font-mono text-[11px] text-[#525B66]">{stu.phone}</p>
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => void upsertStudent({ ...stu, is_active: !stu.is_active })}
                      className="font-semibold text-[#1B4170] underline cursor-pointer"
                    >
                      {stu.is_active ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedStudentId(selectedStudentId === stu.id ? null : stu.id)
                      }
                      className="px-2.5 py-1 rounded-md border border-[#0F294A]/20 text-[#0F294A] font-semibold cursor-pointer"
                    >
                      {selectedStudentId === stu.id ? 'Hide Profile' : 'View Record'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({ kind: 'student', id: stu.id, label: stu.full_name })
                      }
                      aria-label={`Delete ${stu.full_name}`}
                      className="p-1.5 text-red-700 hover:bg-red-50 rounded-md cursor-pointer inline-flex align-middle"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <PaginationBar
            totalItems={filteredStudents.length}
            pageSize={studentPageSize}
            currentPage={studentPage}
            onPageChange={setStudentPage}
            onPageSizeChange={(sz) => {
              setStudentPageSize(sz);
              setStudentPage(1);
            }}
            label="students"
          />
        </div>

        <StudentProfileModal
          studentId={selectedStudentId}
          onClose={() => setSelectedStudentId(null)}
        />

        {selectedStudent && (
          <div className="bg-white border border-[#D4AD60] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#0F294A]/10 pb-3">
              <div>
                <h3 className="font-serif text-xl font-semibold text-[#0F294A]">
                  {selectedStudent.full_name}
                </h3>
                <p className="text-xs text-[#525B66]">
                  Admission {selectedStudent.admission_number} · DOB {selectedStudent.date_of_birth}{' '}
                  · Blood Group {selectedStudent.blood_group || 'N/A'}
                </p>
              </div>
              <span className="text-xs font-mono text-[#0F294A]">
                {getClassName(selectedStudent.class_id)} – {getSectionName(selectedStudent.section_id)}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="font-semibold uppercase tracking-wider text-[#B68F43] mb-2">
                  Recent Attendance
                </p>
                {data.attendance
                  .filter((a) => a.student_id === selectedStudent.id)
                  .slice(0, 5)
                  .map((a) => (
                    <p key={a.id} className="py-1 border-b border-[#0F294A]/8 flex justify-between">
                      <span className="font-mono">{a.date}</span>
                      <span className="font-semibold text-[#0F294A]">{a.status}</span>
                    </p>
                  ))}
              </div>
              <div>
                <p className="font-semibold uppercase tracking-wider text-[#B68F43] mb-2">
                  Marks Summary
                </p>
                {data.marks
                  .filter((m) => m.student_id === selectedStudent.id)
                  .map((m) => {
                    const subj = data.subjects.find((s) => s.id === m.subject_id)?.name || m.subject_id;
                    return (
                      <p key={m.id} className="py-1 border-b border-[#0F294A]/8 flex justify-between">
                        <span>{subj}</span>
                        <span className="font-mono font-semibold text-[#0F294A]">
                          {m.marks_obtained} / {m.max_marks}
                        </span>
                      </p>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        <ConfirmModal
          open={Boolean(confirmDelete)}
          title="Delete Student Record?"
          message={`Remove "${confirmDelete?.label}" from the active student register?`}
          confirmLabel="Delete Student"
          onCancel={() => setConfirmDelete(null)}
          onConfirm={async () => {
            if (confirmDelete) {
              await deleteStudent(confirmDelete.id);
              notify('Student record deleted.');
            }
            setConfirmDelete(null);
          }}
        />
      </div>
    );
  }

  if (sectionView === 'teachers') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#0F294A]">Teacher Management</h2>
          <p className="text-xs text-[#525B66]">
            Manage faculty profiles, permissions, attendance status, and class-subject assignments.
          </p>
        </div>

        <form
          onSubmit={handleAddTeacher}
          className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
        >
          <input
            type="text"
            required
            placeholder="Teacher Name *"
            value={newTeacher.full_name}
            onChange={(e) => setNewTeacher({ ...newTeacher, full_name: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20"
          />
          <input
            type="text"
            required
            placeholder="Employee ID"
            value={newTeacher.employee_id}
            onChange={(e) => setNewTeacher({ ...newTeacher, employee_id: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
          />
          <input
            type="email"
            placeholder="School Email"
            value={newTeacher.email}
            onChange={(e) => setNewTeacher({ ...newTeacher, email: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20"
          />
          <input
            type="text"
            placeholder="Designation"
            value={newTeacher.designation}
            onChange={(e) => setNewTeacher({ ...newTeacher, designation: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20"
          />
          <input
            type="text"
            placeholder="Qualification"
            value={newTeacher.qualification}
            onChange={(e) => setNewTeacher({ ...newTeacher, qualification: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20"
          />
          <input
            type="text"
            placeholder="Subjects (comma separated)"
            value={newTeacher.subjectsText}
            onChange={(e) => setNewTeacher({ ...newTeacher, subjectsText: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20 sm:col-span-2"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold hover:bg-[#1B4170] cursor-pointer"
          >
            + Add Teacher
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.teachers.map((tch) => (
            <div
              key={tch.id}
              className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3 text-xs"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[#B68F43]">{tch.employee_id}</p>
                  <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
                    {tch.full_name}
                  </h3>
                  <p className="text-[#525B66]">
                    {tch.designation} · {tch.qualification}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmDelete({ kind: 'teacher', id: tch.id, label: tch.full_name })
                  }
                  aria-label={`Delete ${tch.full_name}`}
                  className="p-1.5 text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[#1E242B]">
                <strong>Subjects:</strong> {tch.subjects.join(', ')}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[#0F294A]/10">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tch.can_edit_attendance}
                    onChange={(e) =>
                      void upsertTeacher({ ...tch, can_edit_attendance: e.target.checked })
                    }
                  />
                  <span>Can Edit Attendance</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tch.can_message_parents}
                    onChange={(e) =>
                      void upsertTeacher({ ...tch, can_message_parents: e.target.checked })
                    }
                  />
                  <span>Can Message Parents</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(tch.can_access_finance)}
                    onChange={(e) =>
                      void upsertTeacher({ ...tch, can_access_finance: e.target.checked })
                    }
                  />
                  <span>Finance Access (Off by default)</span>
                </label>
                <select
                  value={tch.attendance_status_today}
                  onChange={(e) =>
                    void upsertTeacher({
                      ...tch,
                      attendance_status_today: e.target.value as AttendanceStatus,
                    })
                  }
                  className="px-2 py-1 rounded border border-[#0F294A]/20 bg-white ml-auto"
                >
                  <option value="Present">Today: Present</option>
                  <option value="Late">Today: Late</option>
                  <option value="Absent">Today: Absent</option>
                </select>
              </div>
            </div>
          ))}
        </div>

        <ConfirmModal
          open={Boolean(confirmDelete)}
          title="Delete Teacher?"
          message={`Remove "${confirmDelete?.label}" from faculty ERP records?`}
          confirmLabel="Delete Teacher"
          onCancel={() => setConfirmDelete(null)}
          onConfirm={async () => {
            if (confirmDelete) {
              await deleteTeacher(confirmDelete.id);
              notify('Teacher removed.');
            }
            setConfirmDelete(null);
          }}
        />
      </div>
    );
  }

  if (sectionView === 'parents') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#0F294A]">Parent Management</h2>
          <p className="text-xs text-[#525B66]">
            Create parent profiles, link multiple siblings, and control portal communication rights.
          </p>
        </div>

        <form
          onSubmit={handleAddParent}
          className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs"
        >
          <input
            type="text"
            required
            placeholder="Parent / Guardian Full Name *"
            value={newParent.full_name}
            onChange={(e) => setNewParent({ ...newParent, full_name: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20"
          />
          <input
            type="email"
            required
            placeholder="Email Address *"
            value={newParent.email}
            onChange={(e) => setNewParent({ ...newParent, email: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20"
          />
          <input
            type="tel"
            placeholder="Phone"
            value={newParent.phone}
            onChange={(e) => setNewParent({ ...newParent, phone: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20"
          />
          <select
            value={newParent.link_student_id}
            onChange={(e) => setNewParent({ ...newParent, link_student_id: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
          >
            <option value="">Link Child (Optional)</option>
            {data.students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name} ({getClassName(s.class_id)})
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Occupation"
            value={newParent.occupation}
            onChange={(e) => setNewParent({ ...newParent, occupation: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold hover:bg-[#1B4170] cursor-pointer"
          >
            + Add &amp; Link Parent
          </button>
        </form>

        <div className="space-y-4">
          {data.parents.map((par) => {
            const linkedIds = data.studentParents
              .filter((sp) => sp.parent_id === par.id)
              .map((sp) => sp.student_id);
            const children = data.students.filter((s) => linkedIds.includes(s.id));

            return (
              <div
                key={par.id}
                className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1">
                  <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
                    {par.full_name}
                  </h3>
                  <p className="text-[#525B66]">
                    {par.email} · {par.phone} · {par.occupation}
                  </p>
                  <p className="text-[#1B4170] font-medium">
                    Linked Children:{' '}
                    {children.length > 0
                      ? children.map((c) => `${c.full_name} (${getClassName(c.class_id)})`).join(', ')
                      : 'None linked'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (!e.target.value) return;
                      void linkParentStudent({
                        id: `sp-${Date.now()}`,
                        parent_id: par.id,
                        student_id: e.target.value,
                        relationship: 'Parent',
                      });
                      notify('Child linked to parent portal.');
                      e.target.value = '';
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[#0F294A]/20 bg-white"
                  >
                    <option value="">+ Link Additional Child</option>
                    {data.students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.full_name}
                      </option>
                    ))}
                  </select>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={par.can_message_teachers}
                      onChange={(e) =>
                        void upsertParent({ ...par, can_message_teachers: e.target.checked })
                      }
                    />
                    <span>Can Message Teachers</span>
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // 'academics': Classes, Sections, Subjects, Teacher Assignments, Timetable Builder
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-semibold text-[#0F294A]">
          Classes, Sections, Subjects &amp; Timetable
        </h2>
        <p className="text-xs text-[#525B66]">
          Configure academic structure and weekly schedules visible across Teacher, Parent &amp;
          Student portals.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Add Class */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newClassName.trim()) return;
            await upsertClass({
              id: `cls-${Date.now()}`,
              name: newClassName.trim(),
              academic_year: '2026-27',
              display_order: data.classes.length + 1,
            });
            setNewClassName('');
            notify('Class created.');
          }}
          className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3 text-xs"
        >
          <p className="font-semibold uppercase tracking-wider text-[#B68F43]">Classes</p>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="e.g. Class VII"
              value={newClassName}
              onChange={(e) => setNewClassName(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg border border-[#0F294A]/20"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <ul className="space-y-1 text-[#525B66]">
            {data.classes.map((c) => (
              <li key={c.id} className="flex justify-between py-1 border-b border-[#0F294A]/8">
                <span className="font-medium text-[#0F294A]">{c.name}</span>
                <span className="font-mono">{c.academic_year}</span>
              </li>
            ))}
          </ul>
        </form>

        {/* Add Section */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await upsertSection({
              id: `sec-${Date.now()}`,
              class_id: newSection.class_id,
              name: newSection.name.trim(),
              class_teacher_id: data.teachers[0]?.id || null,
              room_number: newSection.room_number.trim(),
            });
            notify('Section added.');
          }}
          className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3 text-xs"
        >
          <p className="font-semibold uppercase tracking-wider text-[#B68F43]">Sections</p>
          <div className="grid grid-cols-3 gap-2">
            <select
              value={newSection.class_id}
              onChange={(e) => setNewSection({ ...newSection, class_id: e.target.value })}
              className="px-2 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
            >
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Sec"
              value={newSection.name}
              onChange={(e) => setNewSection({ ...newSection, name: e.target.value })}
              className="px-2 py-2 rounded-lg border border-[#0F294A]/20"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
            >
              Add
            </button>
          </div>
          <ul className="space-y-1 text-[#525B66]">
            {data.sections.map((s) => (
              <li key={s.id} className="flex justify-between py-1 border-b border-[#0F294A]/8">
                <span className="font-medium text-[#0F294A]">
                  {getClassName(s.class_id)} – {s.name}
                </span>
                <span>{s.room_number}</span>
              </li>
            ))}
          </ul>
        </form>

        {/* Add Subject */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newSubject.name.trim()) return;
            await upsertSubject({
              id: `sub-${Date.now()}`,
              class_id: newSubject.class_id,
              name: newSubject.name.trim(),
              code: newSubject.code.trim() || 'SUB',
            });
            setNewSubject({ ...newSubject, name: '', code: '' });
            notify('Subject saved.');
          }}
          className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3 text-xs"
        >
          <p className="font-semibold uppercase tracking-wider text-[#B68F43]">Subjects</p>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={newSubject.class_id}
              onChange={(e) => setNewSubject({ ...newSubject, class_id: e.target.value })}
              className="px-2 py-2 rounded-lg border border-[#0F294A]/20 bg-white col-span-2"
            >
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Subject Name"
              value={newSubject.name}
              onChange={(e) => setNewSubject({ ...newSubject, name: e.target.value })}
              className="px-2 py-2 rounded-lg border border-[#0F294A]/20"
            />
            <input
              type="text"
              placeholder="Code (e.g. ENG10)"
              value={newSubject.code}
              onChange={(e) => setNewSubject({ ...newSubject, code: e.target.value })}
              className="px-2 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
            />
            <button
              type="submit"
              className="col-span-2 px-3 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
            >
              + Add Subject
            </button>
          </div>
          <ul className="space-y-1 max-h-36 overflow-y-auto text-[#525B66]">
            {data.subjects.map((sub) => (
              <li key={sub.id} className="flex justify-between py-1 border-b border-[#0F294A]/8">
                <span className="text-[#0F294A]">{sub.name}</span>
                <span className="font-mono">{sub.code}</span>
              </li>
            ))}
          </ul>
        </form>
      </div>

      {/* Timetable Builder */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await upsertTimetableSlot({
            id: `tt-${Date.now()}`,
            ...newSlot,
          });
          await upsertTeacherAssignment({
            id: `ta-${Date.now()}`,
            teacher_id: newSlot.teacher_id,
            class_id: newSlot.class_id,
            section_id: newSlot.section_id,
            subject_id: newSlot.subject_id,
            is_class_teacher: false,
          });
          notify('Timetable slot & teacher assignment saved.');
        }}
        className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4 text-xs"
      >
        <div className="flex items-center justify-between">
          <p className="font-semibold uppercase tracking-wider text-[#B68F43] flex items-center gap-2">
            <Link2 className="w-4 h-4" aria-hidden="true" />
            <span>Add Timetable Period</span>
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          <select
            value={newSlot.class_id}
            onChange={(e) => setNewSlot({ ...newSlot, class_id: e.target.value })}
            className="px-2 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
          >
            {data.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={newSlot.day_of_week}
            onChange={(e) =>
              setNewSlot({
                ...newSlot,
                day_of_week: e.target.value as TimetableSlot['day_of_week'],
              })
            }
            className="px-2 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
          >
            {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="08:00 - 08:45"
            value={newSlot.time_range}
            onChange={(e) => setNewSlot({ ...newSlot, time_range: e.target.value })}
            className="px-2 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
          />
          <select
            value={newSlot.subject_id}
            onChange={(e) => setNewSlot({ ...newSlot, subject_id: e.target.value })}
            className="px-2 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
          >
            {data.subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name}
              </option>
            ))}
          </select>
          <select
            value={newSlot.teacher_id}
            onChange={(e) => setNewSlot({ ...newSlot, teacher_id: e.target.value })}
            className="px-2 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
          >
            {data.teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Room"
            value={newSlot.room}
            onChange={(e) => setNewSlot({ ...newSlot, room: e.target.value })}
            className="px-2 py-2 rounded-lg border border-[#0F294A]/20"
          />
          <button
            type="submit"
            className="px-3 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
          >
            Save Slot
          </button>
        </div>

        <div className="pt-3 border-t border-[#0F294A]/10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {data.timetable.map((slot) => {
            const sub = data.subjects.find((s) => s.id === slot.subject_id)?.name || slot.subject_id;
            const tch = data.teachers.find((t) => t.id === slot.teacher_id)?.full_name || slot.teacher_id;
            return (
              <div key={slot.id} className="p-3 rounded-xl bg-[#F7F6F1] space-y-0.5">
                <p className="font-mono text-[11px] text-[#B68F43]">
                  {slot.day_of_week} · {slot.time_range}
                </p>
                <p className="font-semibold text-[#0F294A]">
                  {sub} ({getClassName(slot.class_id)})
                </p>
                <p className="text-[#525B66]">
                  {tch} · {slot.room}
                </p>
              </div>
            );
          })}
        </div>
      </form>
    </div>
  );
};
