import React, { useMemo, useState } from 'react';
import { Bell, Lock, Plus, Tag, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import {
  computeAssignmentStatus,
  formatINR,
  getAssignmentNetPayable,
  getAssignmentRemaining,
} from '../../services/accountingEngine';
import type {
  DiscountConcession,
  FeeComponentCategory,
  FeeFrequency,
  FeeReminder,
  FeeStructure,
  FeeStructureItem,
} from '../../types/school';

export const FeeComponentsStructuresTab: React.FC<{
  selectedSessionId: string;
  canMutate: boolean;
  notify: (msg: string) => void;
}> = ({ selectedSessionId, canMutate, notify }) => {
  const { user } = useAuth();
  const {
    data,
    upsertFeeCategory,
    deleteFeeCategory,
    saveComponentFeeStructure,
    assignFeesToClassOrStudent,
    applyDiscountOrConcession,
    applyLateFeeToAssignment,
    sendFeeReminder,
  } = useSchoolData();

  const effectiveSessionId =
    selectedSessionId === 'all'
      ? data.academicSessions.find((s) => s.is_current)?.id || data.academicSessions[0]?.id || 'sess-2026-27'
      : selectedSessionId;

  // Category Form State
  const [catForm, setCatForm] = useState({
    id: '',
    name: '',
    code: '',
    description: '',
    default_amount: 500,
  });

  // Fee Structure Builder State
  const [structForm, setStructForm] = useState({
    class_id: data.classes[0]?.id || 'cls-10',
    title: '',
    frequency: 'Monthly' as FeeStructure['frequency'],
    due_day: '10th of Month',
  });
  const [structItemsDraft, setStructItemsDraft] = useState<
    Array<{
      categoryId: string;
      amount: number;
      frequency: FeeFrequency;
      is_optional: boolean;
      late_fee_per_day: number;
      enabled: boolean;
    }>
  >(() =>
    data.feeCategories.map((c) => ({
      categoryId: c.id,
      amount: c.default_amount,
      frequency: 'Monthly',
      is_optional: false,
      late_fee_per_day: 0,
      enabled: true,
    }))
  );

  // Bulk / Individual Assignment Form
  const [assignForm, setAssignForm] = useState({
    mode: 'class' as 'class' | 'student',
    class_id: data.classes[0]?.id || 'cls-10',
    student_id: data.students[0]?.id || 'stu-1',
    fee_structure_id: data.feeStructures[0]?.id || 'fs-10',
    installment_label: 'January 2027',
    due_date: new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10),
  });

  // Discount & Late Fee State
  const [discountForm, setDiscountForm] = useState({
    student_id: data.students[0]?.id || 'stu-1',
    assignment_id: '',
    discount_type: 'Sibling' as DiscountConcession['discount_type'],
    amount: 200,
    reason: '',
  });
  const [lateFeeEdit, setLateFeeEdit] = useState<Record<string, number>>({});
  const [reminderModalStudent, setReminderModalStudent] = useState<string>('');
  const [reminderChannel, setReminderChannel] = useState<FeeReminder['channel']>('Portal');
  const [reminderType, setReminderType] = useState<FeeReminder['reminder_type']>('Upcoming');
  const [reminderMsg, setReminderMsg] = useState('');

  const studentAssignmentsForDiscount = useMemo(
    () =>
      data.studentFeeAssignments.filter(
        (a) =>
          a.student_id === discountForm.student_id &&
          a.academic_session_id === effectiveSessionId &&
          getAssignmentRemaining(a) > 0
      ),
    [data.studentFeeAssignments, discountForm.student_id, effectiveSessionId]
  );

  const ledgerAssignments = useMemo(
    () =>
      data.studentFeeAssignments.filter(
        (a) => selectedSessionId === 'all' || a.academic_session_id === selectedSessionId
      ),
    [data.studentFeeAssignments, selectedSessionId]
  );

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canMutate) return;
    try {
      const id = catForm.id || `cat-${Date.now()}`;
      const cat: FeeComponentCategory = {
        id,
        name: catForm.name.trim(),
        code: (catForm.code.trim() || catForm.name.slice(0, 3)).toUpperCase(),
        description: catForm.description.trim(),
        default_amount: Number(catForm.default_amount) || 0,
        is_active: true,
        display_order: data.feeCategories.length + 1,
      };
      await upsertFeeCategory(cat, user.email, user.role);
      setCatForm({ id: '', name: '', code: '', description: '', default_amount: 500 });
      setStructItemsDraft((prev) =>
        prev.some((p) => p.categoryId === id)
          ? prev
          : [
              ...prev,
              {
                categoryId: id,
                amount: cat.default_amount,
                frequency: 'Monthly',
                is_optional: false,
                late_fee_per_day: 0,
                enabled: true,
              },
            ]
      );
      notify(`Fee component "${cat.name}" saved.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save fee component.');
    }
  };

  const handleSaveStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canMutate) return;
    const enabledItems = structItemsDraft.filter((d) => d.enabled);
    if (enabledItems.length === 0) {
      notify('Select at least one active component for the fee structure.');
      return;
    }
    const structureId = `fs-${Date.now()}`;
    const items: FeeStructureItem[] = enabledItems.map((d) => {
      const cat = data.feeCategories.find((c) => c.id === d.categoryId);
      return {
        id: `fsi-${structureId}-${d.categoryId}`,
        fee_structure_id: structureId,
        fee_category_id: d.categoryId,
        component_name: cat?.name || d.categoryId,
        amount: Number(d.amount) || 0,
        frequency: d.frequency,
        is_optional: d.is_optional,
        late_fee_per_day: Number(d.late_fee_per_day) || 0,
        due_day_of_month: 10,
      };
    });

    const tuition = items.find((i) => i.component_name.toLowerCase().includes('tuition'))?.amount || 0;
    const transport =
      items.find((i) => i.component_name.toLowerCase().includes('transport'))?.amount || 0;
    const other = items
      .filter(
        (i) =>
          !i.component_name.toLowerCase().includes('tuition') &&
          !i.component_name.toLowerCase().includes('transport')
      )
      .reduce((s, i) => s + i.amount, 0);

    try {
      await saveComponentFeeStructure(
        {
          id: structureId,
          class_id: structForm.class_id,
          academic_session_id: effectiveSessionId,
          title:
            structForm.title.trim() ||
            `${data.classes.find((c) => c.id === structForm.class_id)?.name || ''} ${structForm.frequency} Fee`,
          tuition_fee: tuition,
          transport_fee: transport,
          other_charges: other,
          frequency: structForm.frequency,
          due_day: structForm.due_day,
          is_active: true,
          is_locked: false,
          items,
        },
        user.email,
        user.role
      );
      setStructForm({ ...structForm, title: '' });
      notify('Class fee structure saved with component breakdown.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save structure.');
    }
  };

  const handleAssignFees = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canMutate) return;
    try {
      const count = await assignFeesToClassOrStudent({
        targetClassId: assignForm.mode === 'class' ? assignForm.class_id : undefined,
        studentIds: assignForm.mode === 'student' ? [assignForm.student_id] : undefined,
        feeStructureId: assignForm.fee_structure_id,
        academicSessionId: effectiveSessionId,
        installmentLabel: assignForm.installment_label,
        dueDate: assignForm.due_date,
        actorEmail: user.email,
        actorRole: user.role,
      });
      notify(`Assigned ${count} fee component entries for "${assignForm.installment_label}".`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Fee assignment failed.');
    }
  };

  const handleApplyDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canMutate) return;
    const targetAssignmentId =
      discountForm.assignment_id || studentAssignmentsForDiscount[0]?.id || '';
    if (!targetAssignmentId) {
      notify('No unpaid component assignment found for this student.');
      return;
    }
    try {
      await applyDiscountOrConcession({
        studentId: discountForm.student_id,
        assignmentId: targetAssignmentId,
        discountType: discountForm.discount_type,
        amount: Number(discountForm.amount),
        reason: discountForm.reason,
        actorName: user.fullName,
        actorEmail: user.email,
        actorRole: user.role,
      });
      setDiscountForm({ ...discountForm, reason: '' });
      notify(`${discountForm.discount_type} concession applied and logged.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not apply concession.');
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {/* 1. Fee Component Categories */}
      <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              1. Fee Component Categories
            </h3>
            <p className="text-[#525B66]">
              Create, edit, disable, or delete fee categories (e.g., Tuition Fee, Transport Fee,
              Annual Fee, Smart Class Fee).
            </p>
          </div>
        </div>

        {canMutate && (
          <form
            onSubmit={handleSaveCategory}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-[#F7F6F1] p-4 rounded-xl"
          >
            <input
              type="text"
              required
              placeholder="Component Name (e.g. Lab Fee)"
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
            />
            <input
              type="text"
              placeholder="Code (e.g. LAB)"
              value={catForm.code}
              onChange={(e) => setCatForm({ ...catForm, code: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white font-mono uppercase"
            />
            <input
              type="number"
              min={0}
              required
              placeholder="Default Amount (₹)"
              value={catForm.default_amount}
              onChange={(e) =>
                setCatForm({ ...catForm, default_amount: Number(e.target.value) })
              }
              className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white font-mono"
            />
            <input
              type="text"
              placeholder="Description"
              value={catForm.description}
              onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{catForm.id ? 'Update Category' : 'Add Category'}</span>
            </button>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F7F6F1] border-b border-[#0F294A]/12 text-[#525B66]">
                <th className="py-2.5 px-3">Code</th>
                <th className="py-2.5 px-3">Component</th>
                <th className="py-2.5 px-3">Default Amount</th>
                <th className="py-2.5 px-3">Status</th>
                {canMutate && <th className="py-2.5 px-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0F294A]/10">
              {data.feeCategories.map((cat) => (
                <tr key={cat.id}>
                  <td className="py-2.5 px-3 font-mono font-semibold text-[#B68F43]">{cat.code}</td>
                  <td className="py-2.5 px-3">
                    <p className="font-semibold text-[#0F294A]">{cat.name}</p>
                    <p className="text-[#525B66]">{cat.description}</p>
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums font-semibold">
                    {formatINR(cat.default_amount)}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className={cat.is_active ? 'text-emerald-700 font-semibold' : 'text-[#525B66]'}>
                      {cat.is_active ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  {canMutate && (
                    <td className="py-2.5 px-3 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          setCatForm({
                            id: cat.id,
                            name: cat.name,
                            code: cat.code,
                            description: cat.description,
                            default_amount: cat.default_amount,
                          })
                        }
                        className="px-2.5 py-1 rounded border border-[#0F294A]/20 text-[#0F294A] cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!user) return;
                          await upsertFeeCategory(
                            { ...cat, is_active: !cat.is_active },
                            user.email,
                            user.role
                          );
                          notify(`${cat.name} ${cat.is_active ? 'disabled' : 'enabled'}.`);
                        }}
                        className="px-2.5 py-1 rounded border border-[#0F294A]/20 text-[#0F294A] cursor-pointer"
                      >
                        {cat.is_active ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!user) return;
                          try {
                            await deleteFeeCategory(cat.id, user.email, user.role);
                            notify(`Deleted category "${cat.name}".`);
                          } catch (err) {
                            notify(err instanceof Error ? err.message : 'Cannot delete category.');
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-200 text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Class-Wise Fee Structures & Bulk/Individual Assignment */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
            2. Class-Wise Component Fee Structures
          </h3>
          {canMutate && (
            <form onSubmit={handleSaveStructure} className="space-y-3 bg-[#F7F6F1] p-4 rounded-xl">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={structForm.class_id}
                  onChange={(e) => setStructForm({ ...structForm, class_id: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
                >
                  {data.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={structForm.frequency}
                  onChange={(e) =>
                    setStructForm({
                      ...structForm,
                      frequency: e.target.value as FeeStructure['frequency'],
                    })
                  }
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
                >
                  <option value="Monthly">Monthly</option>
                  <option value="Quarterly">Quarterly</option>
                  <option value="Half-Yearly">Half-Yearly</option>
                  <option value="Annual">Annual</option>
                </select>
                <input
                  type="text"
                  placeholder="Structure Title"
                  value={structForm.title}
                  onChange={(e) => setStructForm({ ...structForm, title: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
                />
              </div>

              <div className="space-y-2">
                {data.feeCategories
                  .filter((c) => c.is_active)
                  .map((cat) => {
                    const draft = structItemsDraft.find((d) => d.categoryId === cat.id) || {
                      categoryId: cat.id,
                      amount: cat.default_amount,
                      frequency: 'Monthly' as FeeFrequency,
                      is_optional: false,
                      late_fee_per_day: 0,
                      enabled: true,
                    };
                    return (
                      <div
                        key={cat.id}
                        className="flex flex-wrap items-center gap-2 bg-white p-2.5 rounded-lg border border-[#0F294A]/10"
                      >
                        <label className="flex items-center gap-2 min-w-[140px] font-semibold text-[#0F294A]">
                          <input
                            type="checkbox"
                            checked={draft.enabled}
                            onChange={(e) =>
                              setStructItemsDraft((prev) =>
                                prev.some((p) => p.categoryId === cat.id)
                                  ? prev.map((p) =>
                                      p.categoryId === cat.id
                                        ? { ...p, enabled: e.target.checked }
                                        : p
                                    )
                                  : [...prev, { ...draft, enabled: e.target.checked }]
                              )
                            }
                          />
                          <span>{cat.name}</span>
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={draft.amount}
                          onChange={(e) =>
                            setStructItemsDraft((prev) =>
                              prev.map((p) =>
                                p.categoryId === cat.id
                                  ? { ...p, amount: Number(e.target.value) }
                                  : p
                              )
                            )
                          }
                          className="w-24 px-2 py-1 rounded border border-[#0F294A]/20 font-mono"
                        />
                        <select
                          value={draft.frequency}
                          onChange={(e) =>
                            setStructItemsDraft((prev) =>
                              prev.map((p) =>
                                p.categoryId === cat.id
                                  ? { ...p, frequency: e.target.value as FeeFrequency }
                                  : p
                              )
                            )
                          }
                          className="px-2 py-1 rounded border border-[#0F294A]/20 bg-white"
                        >
                          <option value="Monthly">Monthly</option>
                          <option value="Quarterly">Quarterly</option>
                          <option value="Half-Yearly">Half-Yearly</option>
                          <option value="Annual">Annual</option>
                        </select>
                      </div>
                    );
                  })}
              </div>

              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
              >
                Save Class Fee Structure
              </button>
            </form>
          )}

          <div className="space-y-2.5">
            {data.feeStructures.map((fs) => {
              const cls = data.classes.find((c) => c.id === fs.class_id);
              const total =
                fs.items && fs.items.length > 0
                  ? fs.items.reduce((s, i) => s + i.amount, 0)
                  : fs.tuition_fee + fs.transport_fee + fs.other_charges;
              return (
                <div
                  key={fs.id}
                  className="p-3.5 rounded-xl border border-[#0F294A]/12 bg-[#F7F6F1]/60 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-[#0F294A]">{fs.title}</p>
                    <span className="font-mono font-bold text-[#0F294A]">{formatINR(total)}</span>
                  </div>
                  <p className="text-[#525B66] flex items-center gap-1.5">
                    <span>
                      {cls?.name || fs.class_id} · {fs.frequency} · Due {fs.due_day}
                    </span>
                    {fs.is_locked && (
                      <span className="inline-flex items-center gap-1 text-[#B68F43] font-semibold">
                        · <Lock className="w-3 h-3" aria-hidden="true" /> Historical Locked
                      </span>
                    )}
                  </p>
                  {fs.items && fs.items.length > 0 && (
                    <p className="text-[11px] text-[#525B66]">
                      {fs.items.map((i) => `${i.component_name}: ${formatINR(i.amount)}`).join(' · ')}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Assign Fees + Discounts */}
        <div className="space-y-6">
          {canMutate && (
            <form
              onSubmit={handleAssignFees}
              className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3"
            >
              <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
                3. Assign Installments (Class-Wise or Individual)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={assignForm.mode}
                  onChange={(e) =>
                    setAssignForm({ ...assignForm, mode: e.target.value as 'class' | 'student' })
                  }
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
                >
                  <option value="class">Bulk Assign to Entire Class</option>
                  <option value="student">Assign to Individual Student</option>
                </select>
                {assignForm.mode === 'class' ? (
                  <select
                    value={assignForm.class_id}
                    onChange={(e) => setAssignForm({ ...assignForm, class_id: e.target.value })}
                    className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
                  >
                    {data.classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={assignForm.student_id}
                    onChange={(e) => setAssignForm({ ...assignForm, student_id: e.target.value })}
                    className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
                  >
                    {data.students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.full_name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={assignForm.fee_structure_id}
                  onChange={(e) =>
                    setAssignForm({ ...assignForm, fee_structure_id: e.target.value })
                  }
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
                >
                  {data.feeStructures.map((fs) => (
                    <option key={fs.id} value={fs.id}>
                      {fs.title}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Installment Label (e.g. Jan 2027)"
                  value={assignForm.installment_label}
                  onChange={(e) =>
                    setAssignForm({ ...assignForm, installment_label: e.target.value })
                  }
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20"
                />
                <input
                  type="date"
                  required
                  value={assignForm.due_date}
                  onChange={(e) => setAssignForm({ ...assignForm, due_date: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
                />
              </div>

              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#D4AD60] text-[#091B33] font-semibold cursor-pointer"
              >
                Assign Fee Components
              </button>
            </form>
          )}

          {canMutate && (
            <form
              onSubmit={handleApplyDiscount}
              className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3"
            >
              <h3 className="font-serif text-lg font-semibold text-[#0F294A] flex items-center gap-2">
                <Tag className="w-4 h-4 text-[#B68F43]" aria-hidden="true" />
                <span>4. Authorized Discounts &amp; Sibling Concessions</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={discountForm.student_id}
                  onChange={(e) =>
                    setDiscountForm({
                      ...discountForm,
                      student_id: e.target.value,
                      assignment_id: '',
                    })
                  }
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
                >
                  {data.students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name}
                    </option>
                  ))}
                </select>
                <select
                  value={discountForm.assignment_id || studentAssignmentsForDiscount[0]?.id || ''}
                  onChange={(e) =>
                    setDiscountForm({ ...discountForm, assignment_id: e.target.value })
                  }
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
                >
                  {studentAssignmentsForDiscount.length === 0 ? (
                    <option value="">No unpaid components</option>
                  ) : (
                    studentAssignmentsForDiscount.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.component_name} ({a.installment_label}) · Bal{' '}
                        {formatINR(getAssignmentRemaining(a))}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={discountForm.discount_type}
                  onChange={(e) =>
                    setDiscountForm({
                      ...discountForm,
                      discount_type: e.target.value as DiscountConcession['discount_type'],
                    })
                  }
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
                >
                  <option value="Sibling">Sibling Discount</option>
                  <option value="Merit">Merit Concession</option>
                  <option value="Staff">Staff Ward</option>
                  <option value="Financial Aid">Financial Aid</option>
                  <option value="Custom">Custom Authorized</option>
                </select>
                <input
                  type="number"
                  min={1}
                  required
                  value={discountForm.amount}
                  onChange={(e) =>
                    setDiscountForm({ ...discountForm, amount: Number(e.target.value) })
                  }
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
                />
                <input
                  type="text"
                  required
                  placeholder="Authorization Reason *"
                  value={discountForm.reason}
                  onChange={(e) => setDiscountForm({ ...discountForm, reason: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
              >
                Apply Concession
              </button>
            </form>
          )}
        </div>
      </div>

      {/* 5. Component-Wise Student Ledger & Late Fee / Reminders */}
      <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              Student Component-Wise Fee Ledger
            </h3>
            <p className="text-[#525B66]">
              Track paid, partially paid, pending, overdue, or carried-forward components with late
              fees and parent reminders.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F7F6F1] border-b border-[#0F294A]/12 text-[#525B66]">
                <th className="py-2.5 px-3">Student</th>
                <th className="py-2.5 px-3">Component / Installment</th>
                <th className="py-2.5 px-3">Base</th>
                <th className="py-2.5 px-3">Discount</th>
                <th className="py-2.5 px-3">Late Fee</th>
                <th className="py-2.5 px-3">Net</th>
                <th className="py-2.5 px-3">Paid</th>
                <th className="py-2.5 px-3">Balance</th>
                <th className="py-2.5 px-3">Due &amp; Status</th>
                {canMutate && <th className="py-2.5 px-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0F294A]/10">
              {ledgerAssignments.map((a) => {
                const stu = data.students.find((s) => s.id === a.student_id);
                const net = getAssignmentNetPayable(a);
                const rem = getAssignmentRemaining(a);
                const computedStatus = computeAssignmentStatus(a);
                const lateDraft = lateFeeEdit[a.id] ?? a.late_fee_amount;
                return (
                  <tr key={a.id}>
                    <td className="py-2.5 px-3 font-semibold text-[#0F294A]">
                      {stu?.full_name || a.student_id}
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-medium text-[#0F294A]">{a.component_name}</p>
                      <p className="text-[#525B66]">{a.installment_label}</p>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">{formatINR(a.base_amount)}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-emerald-700">
                      {a.discount_amount > 0 ? `-${formatINR(a.discount_amount)}` : '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      {canMutate && rem > 0 ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            value={lateDraft}
                            onChange={(e) =>
                              setLateFeeEdit({ ...lateFeeEdit, [a.id]: Number(e.target.value) })
                            }
                            className="w-16 px-1.5 py-1 rounded border border-[#0F294A]/20 font-mono"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              if (!user) return;
                              await applyLateFeeToAssignment(a.id, lateDraft, user.email, user.role);
                              notify('Late fee updated.');
                            }}
                            className="px-2 py-1 rounded bg-[#0F294A] text-white cursor-pointer"
                          >
                            Set
                          </button>
                        </div>
                      ) : (
                        <span className="font-mono tabular-nums">
                          {a.late_fee_amount > 0 ? formatINR(a.late_fee_amount) : '—'}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-semibold">
                      {formatINR(net)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-emerald-700">
                      {formatINR(a.amount_paid)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-[#0F294A]">
                      {formatINR(rem)}
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-mono text-[#525B66]">{a.due_date}</p>
                      <p
                        className={`font-semibold ${
                          computedStatus === 'Paid'
                            ? 'text-emerald-700'
                            : computedStatus === 'Overdue'
                            ? 'text-red-700'
                            : computedStatus === 'Partial'
                            ? 'text-amber-700'
                            : 'text-[#0F294A]'
                        }`}
                      >
                        {computedStatus}
                      </p>
                    </td>
                    {canMutate && (
                      <td className="py-2.5 px-3 text-right">
                        {rem > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setReminderModalStudent(a.student_id);
                              setReminderType(
                                computedStatus === 'Overdue' ? 'Overdue' : 'Upcoming'
                              );
                              setReminderMsg(
                                `Fee reminder for ${stu?.full_name}: ${a.component_name} (${a.installment_label}) balance of ${formatINR(rem)} is due on ${a.due_date}.`
                              );
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#0F294A]/20 text-[#0F294A] whitespace-nowrap cursor-pointer"
                          >
                            <Bell className="w-3 h-3" aria-hidden="true" />
                            <span>Remind</span>
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Send Fee Reminder Drawer */}
        {reminderModalStudent && canMutate && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!user) return;
              const rem = await sendFeeReminder({
                studentId: reminderModalStudent,
                reminderType,
                channel: reminderChannel,
                message: reminderMsg,
                actorEmail: user.email,
                actorRole: user.role,
              });
              setReminderModalStudent('');
              notify(`Reminder logged (${rem.channel}: ${rem.delivery_status}).`);
            }}
            className="p-4 rounded-xl bg-[#F7F6F1] border border-[#0F294A]/15 space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="font-semibold text-[#0F294A]">
                Dispatch Fee Reminder (Portal Notification + Channel Log)
              </p>
              <button
                type="button"
                onClick={() => setReminderModalStudent('')}
                className="text-[#525B66] underline cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={reminderType}
                onChange={(e) =>
                  setReminderType(e.target.value as FeeReminder['reminder_type'])
                }
                className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
              >
                <option value="Upcoming">Upcoming Due Reminder</option>
                <option value="Overdue">Overdue Alert</option>
                <option value="Installment">Installment Notice</option>
              </select>
              <select
                value={reminderChannel}
                onChange={(e) => setReminderChannel(e.target.value as FeeReminder['channel'])}
                className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
              >
                <option value="Portal">Parent Portal Notification (Active)</option>
                <option value="Email">Email</option>
                <option value="WhatsApp">WhatsApp (Requires Gateway)</option>
                <option value="SMS">SMS (Requires Gateway)</option>
              </select>
              <p className="text-[11px] text-[#525B66] self-center">
                SMS/WhatsApp providers require live API credentials before external dispatch.
              </p>
            </div>
            <textarea
              rows={2}
              required
              value={reminderMsg}
              onChange={(e) => setReminderMsg(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
            >
              Send Fee Reminder
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
