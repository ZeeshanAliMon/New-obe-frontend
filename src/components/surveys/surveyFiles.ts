import * as XLSX from 'xlsx';

/**
 * Excel files for the surveys: a blank template for each form, and an uploaded
 * file's responses downloaded again. Column headings are the ones the Upload
 * Responses page recognises, so a filled-in template or a downloaded file can
 * be uploaded without choosing any columns.
 */

export interface SurveyQuestion { no: number; text: string }
/** A question in a template: its GA or PO label ("PO3") for the programme, if mapped. */
export interface TemplateQuestion extends SurveyQuestion { target: string; targetName: string }

/** "Q3 (PO2)": the template heading of a question. The upload page reads the number. */
export const templateHeading = (q: TemplateQuestion) => `Q${q.no}${q.target ? ` (${q.target})` : ''}`;

// The details each form asks for, before its questions, and its comment column.
const TEMPLATE_COLUMNS: Record<string, { details: string[]; comment: string }> = {
  internship: {
    details: ['Supervisor Name', 'Email', 'Designation', 'Organization', 'Organization Type', 'Employee Name', 'Reg No', 'Program', 'Internship Year'],
    comment: 'Comments',
  },
  exit: {
    details: ['Name', 'Email', 'Reg No', 'Program', 'Batch', 'Graduation Year'],
    comment: 'Suggestions for improvement',
  },
  alumni: {
    details: ['Name', 'Email', 'Reg No', 'Program', 'Batch', 'Graduation Year', 'Survey Year', 'Employment Status', 'Organization', 'Designation', 'Working Since'],
    comment: 'Comments',
  },
  employer: {
    details: ['Name', 'Email', 'Designation', 'Organization', 'Organization Type', 'Employee Name', 'Program', 'Graduation Year', 'Survey Year', 'Working Since'],
    comment: 'Comments',
  },
};

// What to write in each detail column, for the instructions sheet.
const DETAIL_HELP: Record<string, string> = {
  'Supervisor Name': "The intern's supervisor, who fills in the form",
  Name: 'The person filling in the form',
  Email: 'Optional',
  Designation: 'Job title',
  Organization: 'Company or organisation',
  'Organization Type': 'e.g. Software House, Bank, Government, Startup',
  'Employee Name': 'The graduate or intern being rated',
  'Reg No': 'e.g. SP23-BSCS-001',
  Program: 'The programme name or code, e.g. BSCS or BS Computer Science',
  'Internship Year': 'e.g. Summer 2026',
  Batch: 'e.g. Spring 2023 or SP23',
  'Graduation Year': 'e.g. 2026',
  'Survey Year': 'The year the survey was collected, e.g. 2026',
  'Employment Status': 'Employed, Freelancer, Entrepreneur or Unemployed',
  'Working Since': 'e.g. Jun 2025',
};

const width = (heading: string) => ({ wch: Math.min(45, Math.max(12, Math.round(heading.length * 0.9))) });

const save = (book: XLSX.WorkBook, fileName: string) => XLSX.writeFile(book, fileName.replace(/[\\/:*?"<>|]+/g, '_'));

export function downloadTemplate(formType: string, title: string, questions: TemplateQuestion[],
  program: { code: string; name: string }, usedFor: 'GA' | 'PO') {
  const columns = TEMPLATE_COLUMNS[formType];
  if (!columns) return;
  const headings = [...columns.details, ...questions.map(templateHeading), columns.comment];
  const sheet = XLSX.utils.aoa_to_sheet([headings]);
  sheet['!cols'] = headings.map(width);

  const help: (string | number)[][] = [
    [`${title}: how to fill in this template`],
    [`Programme: ${program.name ? `${program.name} (${program.code})` : program.code}. Each question heading shows the ${usedFor} it maps to for this programme, e.g. Q1 (${usedFor}1).`],
    [],
    ['1.', 'Enter one response per row in the Responses sheet. Keep the headings as they are.'],
    ['2.', 'Rate each question from 1 to 5: 5 = Excellent, 4 = Very Good, 3 = Good, 2 = Average, 1 = Fail. The words also work.'],
    ['3.', 'Leave a question blank if it was not answered.'],
    ['4.', 'Upload the file under Surveys > Upload Responses, choosing this survey.'],
    [],
    ['Column', 'What to write'],
    ...columns.details.map(d => [d, DETAIL_HELP[d] || '']),
    [],
    ['Question', 'Question asked', `${usedFor}`, `${usedFor} description`],
    ...questions.map(q => [templateHeading(q), q.text, q.target || 'Not mapped', q.targetName]),
    [columns.comment, 'Optional written comments'],
  ];
  const guide = XLSX.utils.aoa_to_sheet(help);
  guide['!cols'] = [{ wch: 22 }, { wch: 70 }, { wch: 12 }, { wch: 80 }];

  const book = XLSX.utils.book_new();
  // Responses first: the upload page reads the first sheet.
  XLSX.utils.book_append_sheet(book, sheet, 'Responses');
  XLSX.utils.book_append_sheet(book, guide, 'Instructions');
  save(book, `${title} Template ${program.code}.xlsx`);
}

export interface UploadDetail {
  id: number;
  formType: string;
  formTitle: string;
  fileName: string;
  years: number[];
  details: { key: string; label: string }[];
  questions: SurveyQuestion[];
  hasComments: boolean;
  rows: (Record<string, any> & { ratings: Record<string, number>; comment: string })[];
}

/** An uploaded file's responses as saved, in a file that can be uploaded again. */
export function downloadUploadedResponses(data: UploadDetail) {
  const commentHeading = TEMPLATE_COLUMNS[data.formType]?.comment || 'Comments';
  const headings = [...data.details.map(d => d.label), ...data.questions.map(q => q.text), ...(data.hasComments ? [commentHeading] : [])];
  const rows = data.rows.map(r => [
    ...data.details.map(d => r[d.key] ?? ''),
    ...data.questions.map(q => r.ratings[String(q.no)] ?? ''),
    ...(data.hasComments ? [r.comment || ''] : []),
  ]);
  const sheet = XLSX.utils.aoa_to_sheet([headings, ...rows]);
  sheet['!cols'] = headings.map(width);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Responses');
  const base = (data.fileName || `${data.formTitle} ${data.years.join(' ')}`).replace(/\.(xlsx|xls|csv)$/i, '');
  save(book, `${base}.xlsx`);
}
