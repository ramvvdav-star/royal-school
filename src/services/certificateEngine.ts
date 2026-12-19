import type {
  CertificateTemplate,
  CertificateType,
  EmployeeRecord,
  IssuedCertificate,
  SchoolClass,
  SchoolSection,
  StudentRecord,
} from '../types/school';

export interface CertificateRenderVariables {
  NAME: string;
  ADMISSION_NO: string;
  GUARDIAN: string;
  CLASS_OR_DEPT: string;
  DOB: string;
  PURPOSE: string;
  ISSUE_DATE: string;
  CERT_NO: string;
}

export function renderCertificateBody(
  bodyTemplate: string,
  vars: CertificateRenderVariables
): string {
  const safeReplace = (str: string, token: string, value: string) =>
    str.split(`{{${token}}}`).join(value || '—');

  let rendered = bodyTemplate;
  rendered = safeReplace(rendered, 'NAME', vars.NAME);
  rendered = safeReplace(rendered, 'ADMISSION_NO', vars.ADMISSION_NO);
  rendered = safeReplace(rendered, 'GUARDIAN', vars.GUARDIAN);
  rendered = safeReplace(rendered, 'CLASS_OR_DEPT', vars.CLASS_OR_DEPT);
  rendered = safeReplace(rendered, 'DOB', vars.DOB);
  rendered = safeReplace(rendered, 'PURPOSE', vars.PURPOSE);
  rendered = safeReplace(rendered, 'ISSUE_DATE', vars.ISSUE_DATE);
  rendered = safeReplace(rendered, 'CERT_NO', vars.CERT_NO);
  return rendered;
}

export function generateCertificateNumber(
  certificateType: CertificateType,
  existing: IssuedCertificate[]
): string {
  const prefixMap: Record<CertificateType, string> = {
    Bonafide: 'BON',
    Transfer: 'TC',
    Character: 'CHR',
    Identity: 'ID',
    'Employee Service': 'EMP',
  };
  const year = new Date().getFullYear();
  const prefix = `RIS/${prefixMap[certificateType]}/${year}/`;
  const count = existing.filter((c) => c.certificate_number.startsWith(prefix)).length + 1;
  return `${prefix}${String(count).padStart(4, '0')}`;
}

export function buildIssuedCertificate(params: {
  template: CertificateTemplate;
  existingCertificates: IssuedCertificate[];
  targetKind: 'student' | 'employee';
  student?: StudentRecord;
  employee?: EmployeeRecord;
  classes: SchoolClass[];
  sections: SchoolSection[];
  guardianName?: string;
  departmentName?: string;
  purpose: string;
  issueDate: string;
  approvedBy: string;
  status: IssuedCertificate['status'];
}): IssuedCertificate {
  const certNo = generateCertificateNumber(
    params.template.certificate_type,
    params.existingCertificates
  );

  let targetId = '';
  let targetName = '';
  let admissionOrCode = '';
  let classOrDept = '';
  let dob = 'On Record';

  if (params.targetKind === 'student' && params.student) {
    const cls = params.classes.find((c) => c.id === params.student!.class_id)?.name || '';
    const sec = params.sections.find((s) => s.id === params.student!.section_id)?.name || '';
    targetId = params.student.id;
    targetName = params.student.full_name;
    admissionOrCode = params.student.admission_number;
    classOrDept = `${cls}${sec ? ` (${sec})` : ''}`;
    dob = params.student.date_of_birth || 'On Record';
  } else if (params.targetKind === 'employee' && params.employee) {
    targetId = params.employee.id;
    targetName = params.employee.full_name;
    admissionOrCode = params.employee.employee_code;
    classOrDept = `${params.employee.designation}${params.departmentName ? ` • ${params.departmentName}` : ''}`;
  } else {
    throw new Error('Select a valid student or employee before generating a certificate.');
  }

  const renderedBody = renderCertificateBody(params.template.body_template, {
    NAME: targetName,
    ADMISSION_NO: admissionOrCode,
    GUARDIAN: params.guardianName || 'Parent / Guardian',
    CLASS_OR_DEPT: classOrDept,
    DOB: dob,
    PURPOSE: params.purpose.trim() || 'Official School Record',
    ISSUE_DATE: params.issueDate,
    CERT_NO: certNo,
  });

  return {
    id: `cert-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    certificate_number: certNo,
    certificate_type: params.template.certificate_type,
    target_kind: params.targetKind,
    target_id: targetId,
    target_name: targetName,
    class_or_dept: classOrDept,
    purpose: params.purpose.trim() || 'Official School Record',
    issue_date: params.issueDate,
    status: params.status,
    approved_by: params.approvedBy,
    rendered_body: renderedBody,
    created_at: new Date().toISOString(),
  };
}
