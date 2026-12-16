import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardList, CloudUpload, Download, FileSpreadsheet, FileUp, Pencil, RefreshCw, Save, X } from 'lucide-react';
import * as XLSX from 'xlsx';
import { apiService } from '../../services/apiService';
import SurveyAnalysisReport from './SurveyAnalysisReport';
import AlumniSurveyReport from './AlumniSurveyReport';
import UploadedResponses from './UploadedResponses';
import { downloadTemplate } from './surveyFiles';

/**
 * The four NCEAC surveys. The forms run in Microsoft Forms; QA uploads the
 * downloaded responses here and manages the question mappings. Department
 * admins see the same results, read-only.
 */

interface ProgramOption { id: string; code?: string; name: string }
interface FormQuestion { no: number; text: string; target: string }
interface SurveyForm { formType: string; title: string; usedFor: 'GA' | 'PO'; targets: { id: string; name: string }[]; questions: FormQuestion[] }

const FORM_TYPES = [
  { id: 'internship', title: 'Internship Feedback' },
  { id: 'exit', title: 'Graduating (Exit) Survey' },
  { id: 'alumni', title: 'Alumni Survey' },
  { id: 'employer', title: 'Employer Survey' },
];

// Details a form may ask for, and the words that identify their column in the file.
const DETAIL_FIELDS: { key: string; label: string; match: string[] }[] = [
  { key: 'program', label: 'Program', match: ['program', 'programme', 'degree'] },
  // "=" means the column name must be exactly that word.
  { key: 'year', label: 'Year (e.g. Summer 2026)', match: ['internship year', 'survey year', 'year collected', 'academic year', 'session', '=year'] },
  { key: 'regNo', label: 'Reg No', match: ['reg no', 'registration', 'roll no', 'reg number'] },
  { key: 'batch', label: 'Batch', match: ['batch'] },
  { key: 'section', label: 'Section', match: ['section'] },
  { key: 'graduationYear', label: 'Graduation Year', match: ['graduation year', 'graduating year', 'year of graduation'] },
  { key: 'respondentName', label: 'Respondent Name', match: ['name', 'your name', 'employer name', 'alumni name'] },
  { key: 'respondentEmail', label: 'Respondent Email', match: ['email', 'e-mail'] },
  { key: 'supervisorName', label: 'Supervisor Name', match: ['supervisor'] },
  { key: 'employeeName', label: 'Employee Name', match: ['employee name', 'employee'] },
  { key: 'designation', label: 'Designation', match: ['designation'] },
  { key: 'organization', label: 'Organization', match: ['organization', 'organisation', 'company', 'working at'] },
  { key: 'organizationType', label: 'Organization Type', match: ['organization type', 'organisation type'] },
  { key: 'workingSince', label: 'Working Since', match: ['working since'] },
  { key: 'employmentStatus', label: 'Employment Status', match: ['employment status', 'employment', 'job status', 'currently employed'] },
  { key: 'comment', label: 'Comments', match: ['comment', 'suggestion'] },
  { key: 'submittedAt', label: 'Submitted At', match: ['completion time', 'submitted', 'timestamp'] },
];

const words = (s: string) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const wordSet = (s: string) => new Set(words(s).split(' ').filter(w => w.length > 2));

const similarity = (a: string, b: string) => {
  const A = wordSet(a), B = wordSet(b);
  if (!A.size || !B.size) return 0;
  const shared = [...A].filter(w => B.has(w)).length;
  return shared / new Set([...A, ...B]).size;
};

/** The file column of each question: its best match, used once, if it is clearly the same text. */
const matchQuestions = (questions: FormQuestion[], columns: string[]) => {
  const pairs = questions.flatMap(q => columns.map(c => ({ no: q.no, column: c, score: similarity(q.text, c) })))
    .filter(p => p.score >= 0.5).sort((a, b) => b.score - a.score);
  const out: Record<number, string> = {};
  const used = new Set<string>();
  pairs.forEach(p => {
    if (out[p.no] === undefined && !used.has(p.column)) { out[p.no] = p.column; used.add(p.column); }
  });
  return out;
};

const matchDetails = (columns: string[], questionColumns: Set<string>) => {
  const out: Record<string, string> = {};
  const free = columns.filter(c => !questionColumns.has(c));
  // Longest phrase first, so "Organization Type" is not taken by "Organization".
  const wanted = DETAIL_FIELDS.flatMap(f => f.match.map(m => ({ key: f.key, phrase: m }))).sort((a, b) => b.phrase.length - a.phrase.length);
  const used = new Set<string>();
  wanted.forEach(({ key, phrase }) => {
    if (out[key]) return;
    const exact = phrase.startsWith('=');
    const p = exact ? phrase.slice(1) : phrase;
    const hit = free.find(c => !used.has(c) && words(c) === p) || (exact ? undefined : free.find(c => !used.has(c) && words(c).includes(p)));
    if (hit) { out[key] = hit; used.add(hit); }
  });
  return out;
};

const labelOfTarget = (target: string) => {
  if (!target) return '—';
  if (/^PO/i.test(target)) return target;
  const m = target.match(/(\d+)(?!.*\d)/);
  return m ? `GA${m[1]}` : target;
};

const panel = 'bg-white border border-slate-200 rounded-2xl p-5 shadow-sm';
const input = 'bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500';
const label = 'text-[10px] text-slate-500 font-bold uppercase tracking-wider';
const primary = 'flex items-center gap-1.5 px-4 py-2 bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold rounded-xl shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed';
const th = 'px-3 py-2 font-semibold text-left';
const td = 'px-3 py-2';
const QUESTION_MAX_LENGTH = 500;
const rowButton = 'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

const Notice = ({ error, children }: { error?: boolean; children: ReactNode }) => (
  <p className={`rounded-xl px-3 py-2 text-xs flex items-start gap-1.5 border ${error ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
    {error ? <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" /> : <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
    <span>{children}</span>
  </p>
);

function FormsAndMapping({ programs, canEdit }: { programs: ProgramOption[]; canEdit: boolean }) {
  const [programId, setProgramId] = useState(programs[0]?.id || '');
  const [forms, setForms] = useState<SurveyForm[]>([]);
  const [edits, setEdits] = useState<Record<string, Record<number, string>>>({});
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editingQuestion, setEditingQuestion] = useState<{ formType: string; no: number; text: string; error?: string } | null>(null);
  const [savingQuestion, setSavingQuestion] = useState(false);
  const [savedQuestion, setSavedQuestion] = useState<string | null>(null);

  useEffect(() => {
    if (!programId) return;
    setEdits({});
    setEditingQuestion(null);
    setSavedQuestion(null);
    apiService.getSurveyForms(programId).then(d => setForms(d.forms)).catch((e: any) => setMessage({ text: e.message, error: true }));
  }, [programId]);

  const save = async (form: SurveyForm) => {
    setBusy(form.formType);
    setMessage(null);
    try {
      await apiService.saveSurveyMapping(programId, form.formType, edits[form.formType] || {});
      const fresh = await apiService.getSurveyForms(programId);
      setForms(fresh.forms);
      setEdits(prev => ({ ...prev, [form.formType]: {} }));
      setMessage({ text: `${form.title} mapping saved. Results already uploaded keep the mapping they were uploaded with.` });
    } catch (e: any) {
      setMessage({ text: e.message, error: true });
    } finally {
      setBusy(null);
    }
  };

  const saveQuestion = async () => {
    if (!editingQuestion) return;
    const { formType, no, text } = editingQuestion;
    setSavingQuestion(true);
    try {
      const saved = await apiService.saveSurveyQuestion(programId, formType, no, text);
      setForms(prev => prev.map(f => (f.formType !== formType ? f : {
        ...f, questions: f.questions.map(q => (q.no === no ? { ...q, text: saved.text } : q)),
      })));
      setEditingQuestion(null);
      setSavedQuestion(`${formType}-${no}`);
    } catch (e: any) {
      setEditingQuestion(prev => (prev ? { ...prev, error: e.message } : prev));
    } finally {
      setSavingQuestion(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className={panel}>
        <div className="flex flex-col gap-1 w-64">
          <label className={label}>Programme</label>
          <select aria-label="Programme" className={input} value={programId} onChange={e => setProgramId(e.target.value)}>
            {programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <p className="text-xs text-slate-500 mt-3">Use these questions in Microsoft Forms, each with answers from 1 to 5 (5 Excellent, 4 Very Good, 3 Good, 2 Average, 1 Fail). Also ask for the Program, and the Batch or Graduation Year.</p>
      </div>
      {message && <Notice error={message.error}>{message.text}</Notice>}
      {forms.map(form => {
        const changed = Object.keys(edits[form.formType] || {}).length > 0;
        return (
          <div key={form.formType} className={panel}>
            <div className="flex items-center justify-between gap-3 mb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{form.title}</h3>
                <p className="text-xs text-slate-500">{form.questions.length} questions · reviews {form.usedFor}</p>
              </div>
              {canEdit && (
                <button onClick={() => save(form)} disabled={!changed || busy === form.formType} className={primary}>
                  <Save className="w-3.5 h-3.5" /> Save Mapping
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-slate-700">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className={`${th} w-12`}>No.</th>
                    <th className={th}>Question</th>
                    <th className={`${th} w-44`}>Maps to</th>
                    {canEdit && <th className={`${th} w-40`}>Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {form.questions.map(q => {
                    const value = edits[form.formType]?.[q.no] ?? q.target;
                    const questionKey = `${form.formType}-${q.no}`;
                    const isEditing = editingQuestion?.formType === form.formType && editingQuestion.no === q.no;
                    const draft = isEditing ? editingQuestion.text.trim() : '';
                    return (
                      <tr key={q.no}>
                        <td className={td}>{q.no}</td>
                        <td className={td}>
                          {isEditing ? (
                            <div className="space-y-1.5">
                              <textarea
                                aria-label={`${form.title} question ${q.no} text`}
                                autoFocus
                                rows={2}
                                maxLength={QUESTION_MAX_LENGTH}
                                className="w-full bg-white border border-indigo-300 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                value={editingQuestion.text}
                                onChange={e => setEditingQuestion({ formType: form.formType, no: q.no, text: e.target.value })}
                                onKeyDown={e => { if (e.key === 'Escape' && !savingQuestion) setEditingQuestion(null); }}
                              />
                              {editingQuestion.error && <p role="alert" className="text-[11px] font-semibold text-rose-700">{editingQuestion.error}</p>}
                              <p className="text-[11px] text-slate-500">This wording applies to every programme in the department.</p>
                            </div>
                          ) : q.text}
                        </td>
                        <td className={td}>
                          {canEdit ? (
                            <select aria-label={`${form.title} question ${q.no} maps to`} className={`${input} w-full`} value={value}
                              onChange={e => setEdits(prev => ({ ...prev, [form.formType]: { ...(prev[form.formType] || {}), [q.no]: e.target.value } }))}>
                              <option value="">Choose {form.usedFor}</option>
                              {form.targets.map(t => <option key={t.id} value={t.id}>{labelOfTarget(t.id)} — {t.name.slice(0, 40)}</option>)}
                            </select>
                          ) : <span className="font-semibold">{labelOfTarget(value)}</span>}
                        </td>
                        {canEdit && (
                          <td className={td}>
                            {isEditing ? (
                              <div className="flex items-center gap-1.5">
                                <button type="button" onClick={saveQuestion} disabled={savingQuestion || !draft || draft === q.text} className={`${rowButton} bg-indigo-700 hover:bg-indigo-800 text-white`}>
                                  {savingQuestion ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />} Save
                                </button>
                                <button type="button" onClick={() => setEditingQuestion(null)} disabled={savingQuestion} className={`${rowButton} border border-slate-300 text-slate-600 hover:bg-slate-50`}>
                                  <X className="w-3 h-3" /> Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  aria-label={`Edit ${form.title} question ${q.no}`}
                                  onClick={() => { setSavedQuestion(null); setEditingQuestion({ formType: form.formType, no: q.no, text: q.text }); }}
                                  disabled={!!editingQuestion}
                                  className={`${rowButton} border border-slate-300 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700`}
                                >
                                  <Pencil className="w-3 h-3" /> Edit
                                </button>
                                {savedQuestion === questionKey && (
                                  <span role="status" className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700"><CheckCircle2 className="w-3 h-3" /> Saved</span>
                                )}
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function UploadResponses({ programs }: { programs: ProgramOption[] }) {
  const [formType, setFormType] = useState('internship');
  const [year, setYear] = useState('');
  const [defaultProgram, setDefaultProgram] = useState('');
  const [defaultBatch, setDefaultBatch] = useState('');
  const [questions, setQuestions] = useState<FormQuestion[]>([]);
  const [fileName, setFileName] = useState('');
  const [columns, setColumns] = useState<string[]>([]);
  const [fileRows, setFileRows] = useState<Record<string, any>[]>([]);
  const [questionColumns, setQuestionColumns] = useState<Record<number, string>>({});
  const [detailColumns, setDetailColumns] = useState<Record<string, string>>({});
  const [check, setCheck] = useState<any>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploads, setUploads] = useState<any[]>([]);
  const [dragging, setDragging] = useState(false);

  const loadUploads = () => apiService.getSurveyUploads().then(setUploads).catch(() => setUploads([]));
  useEffect(() => { loadUploads(); }, []);

  useEffect(() => {
    if (!programs[0]) return;
    apiService.getSurveyForms(programs[0].id).then(d => {
      setQuestions((d.forms.find((f: SurveyForm) => f.formType === formType) || { questions: [] }).questions);
    }).catch(() => setQuestions([]));
  }, [formType, programs[0]?.id]);

  const applyColumns = (cols: string[]) => {
    const matched = matchQuestions(questions, cols);
    setQuestionColumns(matched);
    setDetailColumns(matchDetails(cols, new Set(Object.values(matched))));
  };

  // A different form has different questions, so match the file's columns again.
  useEffect(() => {
    setCheck(null);
    if (columns.length) applyColumns(columns);
  }, [questions]);

  const onFile = async (file?: File) => {
    setCheck(null);
    setMessage(null);
    if (!file) return;
    try {
      const book = XLSX.read(await file.arrayBuffer(), { cellDates: false });
      const rows = XLSX.utils.sheet_to_json<Record<string, any>>(book.Sheets[book.SheetNames[0]], { defval: '', raw: false });
      if (!rows.length) throw new Error('The file has no responses.');
      const cols = Object.keys(rows[0]);
      setFileName(file.name);
      setFileRows(rows);
      setColumns(cols);
      applyColumns(cols);
    } catch (e: any) {
      setFileRows([]);
      setColumns([]);
      setMessage({ text: e.message || 'That file could not be read. Download it again from Microsoft Forms as Excel.', error: true });
    }
  };

  const payloadRows = useMemo(() => fileRows.map(row => {
    const out: Record<string, any> = { ratings: {} };
    Object.keys(detailColumns).forEach(key => { if (detailColumns[key]) out[key] = row[detailColumns[key]]; });
    questions.forEach(q => { if (questionColumns[q.no]) out.ratings[q.no] = row[questionColumns[q.no]]; });
    return out;
  }), [fileRows, detailColumns, questionColumns, questions]);

  const matchedCount = questions.filter(q => questionColumns[q.no]).length;
  const programMissing = !detailColumns.program && !defaultProgram;
  const yearMissing = !detailColumns.year && !detailColumns.graduationYear && !/^\d{4}$/.test(year.trim());

  const formTitle = FORM_TYPES.find(f => f.id === formType)?.title || 'Survey';

  const clearFile = () => {
    setCheck(null);
    setMessage(null);
    setFileRows([]);
    setColumns([]);
    setFileName('');
  };

  const send = async (dryRun: boolean) => {
    setBusy(true);
    setMessage(null);
    try {
      const result = await apiService.uploadSurveyResponses({ formType, year, fileName, defaultProgramId: defaultProgram, defaultBatch, rows: payloadRows, dryRun });
      if (dryRun) {
        setCheck(result);
      } else {
        setMessage({ text: `${result.accepted} responses saved${result.skipped ? `, ${result.skipped} left out` : ''}.` });
        setYear('');
        setCheck(null);
        setFileRows([]);
        setColumns([]);
        setFileName('');
        loadUploads();
      }
    } catch (e: any) {
      setMessage({ text: e.message, error: true });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (u: any) => {
    if (!window.confirm(`Delete this ${u.formTitle} file (${(u.years || []).join(', ')}) and its ${u.responses} responses?`)) return;
    try {
      await apiService.deleteSurveyUpload(u.id);
      loadUploads();
    } catch (e: any) {
      setMessage({ text: e.message, error: true });
    }
  };

  const columnSelect = (aria: string, value: string, onChange: (v: string) => void) => (
    <select aria-label={aria} className={`${input} w-full font-medium`} value={value || ''} onChange={e => { setCheck(null); onChange(e.target.value); }}>
      <option value="">Not in this file</option>
      {columns.map(c => <option key={c} value={c}>{c.slice(0, 70)}</option>)}
    </select>
  );

  return (
    <div className="space-y-4">
      <div className={panel}>
        <div className="grid gap-5 md:grid-cols-[minmax(220px,280px)_1fr]">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <label className={label} htmlFor="survey-form">Survey</label>
              <select id="survey-form" aria-label="Survey" className={`${input} w-full`} value={formType} onChange={e => setFormType(e.target.value)}>
                {FORM_TYPES.map(f => <option key={f.id} value={f.id}>{f.title}</option>)}
              </select>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 space-y-2">
              <p className="text-[11px] text-emerald-900 leading-snug">No Microsoft Forms file? Download the template, enter the responses, and upload it here.</p>
              <button type="button" disabled={!questions.length}
                onClick={() => downloadTemplate(formType, formTitle, questions)}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-800 text-xs font-bold rounded-xl cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed">
                <FileSpreadsheet className="w-3.5 h-3.5" /> Download {formTitle} Template
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <span className={label}>Response File</span>
            <label
              onDragOver={e => { e.preventDefault(); setDragging(true); }}
              onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
              onDrop={e => { e.preventDefault(); setDragging(false); onFile(e.dataTransfer.files?.[0]); }}
              className={`relative flex-1 min-h-[150px] flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-6 text-center cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-indigo-500 ${
                dragging ? 'border-indigo-500 bg-indigo-50' : fileName ? 'border-emerald-300 bg-emerald-50/50 hover:border-emerald-400' : 'border-slate-300 bg-slate-50 hover:border-indigo-400 hover:bg-indigo-50/40'}`}>
              <input aria-label="Response file" type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={e => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
              {fileName ? (
                <>
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><FileSpreadsheet className="w-5 h-5" /></span>
                  <span className="text-sm font-bold text-slate-800 break-all">{fileName}</span>
                  <span className="text-xs text-slate-500">{fileRows.length} responses read · click or drop to choose another file</span>
                  <button type="button" aria-label="Remove the file" title="Remove the file"
                    onClick={e => { e.preventDefault(); e.stopPropagation(); clearFile(); }}
                    className="absolute top-2 right-2 p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  <span className={`flex h-11 w-11 items-center justify-center rounded-full ${dragging ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-700'}`}><CloudUpload className="w-5 h-5" /></span>
                  <span className="text-sm font-bold text-slate-800">{dragging ? 'Drop the file here' : 'Drag and drop the response file here'}</span>
                  <span className="text-xs text-slate-500">or <span className="font-bold text-indigo-700 underline underline-offset-2">browse your computer</span></span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Excel (.xlsx, .xls) or CSV</span>
                </>
              )}
            </label>
          </div>
        </div>
        <p className="text-xs text-slate-500 mt-4">In Microsoft Forms, open Responses and choose Open results in Excel. Each response keeps its own year, from a column like Internship Year. Saving replaces the responses already saved for the years in the file, so a file with every year can be uploaded again without counting anything twice.</p>
      </div>

      {message && <Notice error={message.error}>{message.text}</Notice>}

      {fileRows.length > 0 && (
        <div className={`${panel} space-y-4`}>
          <div>
            <h3 className="text-sm font-bold text-slate-900">{fileName}</h3>
            <p className="text-xs text-slate-500">{fileRows.length} responses · {matchedCount} of {questions.length} questions matched. Please check the columns below.</p>
          </div>
          {!detailColumns.year && (
            <div className="flex flex-col gap-1 w-72">
              <label className={label}>{detailColumns.graduationYear ? 'Year for rows without a graduation year (optional):' : 'This file has no year column. Its responses are from:'}</label>
              <input aria-label="Year of all responses" placeholder="e.g. 2026" className={`${input} w-28`} value={year} onChange={e => { setCheck(null); setYear(e.target.value); }} />
            </div>
          )}
          <div className="flex flex-col gap-1 w-72">
            <label className={label}>Batch for rows whose batch can't be read (e.g. "2022")</label>
            <input aria-label="Batch for unreadable rows" placeholder="e.g. FA22 (optional)" className={`${input} w-40`} value={defaultBatch} onChange={e => { setCheck(null); setDefaultBatch(e.target.value); }} />
          </div>
          {!detailColumns.program && (
            <div className="flex flex-col gap-1 w-72">
              <label className={label}>This file has no Program column. All its responses are for:</label>
              <select aria-label="Programme of all responses" className={input} value={defaultProgram} onChange={e => { setCheck(null); setDefaultProgram(e.target.value); }}>
                <option value="">Choose a programme</option>
                {programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          )}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-2">
              <h4 className={label}>Questions</h4>
              {questions.map(q => (
                <div key={q.no} className="grid grid-cols-2 gap-2 items-center text-xs text-slate-700">
                  <span className={questionColumns[q.no] ? '' : 'text-rose-700 font-semibold'}>{q.no}. {q.text}</span>
                  {columnSelect(`Column for question ${q.no}`, questionColumns[q.no], v => setQuestionColumns(prev => ({ ...prev, [q.no]: v })))}
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <h4 className={label}>Details</h4>
              {DETAIL_FIELDS.map(f => (
                <div key={f.key} className="grid grid-cols-2 gap-2 items-center text-xs text-slate-700">
                  <span>{f.label}</span>
                  {columnSelect(`Column for ${f.label}`, detailColumns[f.key], v => setDetailColumns(prev => ({ ...prev, [f.key]: v })))}
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button className={primary} disabled={busy || !matchedCount || programMissing || yearMissing} onClick={() => send(true)}>
              {busy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ClipboardList className="w-3.5 h-3.5" />} Check File
            </button>
            {check && check.accepted > 0 && (
              <button className={primary} disabled={busy} onClick={() => send(false)}>
                <FileUp className="w-3.5 h-3.5" /> Save {check.accepted} Responses
              </button>
            )}
          </div>

          {check && (
            <div className="space-y-2 text-xs">
              <Notice error={check.accepted === 0}>
                {check.accepted} of {fileRows.length} responses are ready. Programmes: {Object.entries(check.programs).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}. Years: {Object.entries(check.years || {}).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}.
                {' '}Batches: {Object.entries(check.batches || {}).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}.
                {check.replaces != null && ` This replaces the ${check.replaces} responses already saved for ${Object.keys(check.years || {}).join(', ')}.`}
              </Notice>
              {Object.keys(check.unrecognizedPrograms || {}).length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-amber-900">
                  These Program answers name no programme, so their responses count as "Not specified": {Object.entries(check.unrecognizedPrograms).map(([k, v]) => `"${k}" ${v}`).join(', ')}. They count in batch totals but in no programme's results.
                </div>
              )}
              {check.skipped > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-amber-900">
                  <p className="font-bold">{check.skipped} response{check.skipped === 1 ? '' : 's'} will be left out</p>
                  <ul className="list-disc pl-4 mt-1 space-y-0.5">
                    {check.errors.map((e: any) => <li key={e.row}>Row {e.row}: {e.error}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className={panel}>
        <div className="mb-3">
          <h3 className="text-sm font-bold text-slate-900">Uploaded Responses</h3>
          <p className="text-xs text-slate-500">Click a file to see its responses. Download it as Excel with <Download className="inline w-3 h-3 -mt-0.5" />.</p>
        </div>
        <UploadedResponses uploads={uploads} onDelete={remove} />
      </div>
    </div>
  );
}

function SurveyResults({ programs }: { programs: ProgramOption[] }) {
  const [programId, setProgramId] = useState(programs[0]?.id || '');
  const [formType, setFormType] = useState('internship');
  const [year, setYear] = useState('');
  const [batch, setBatch] = useState('');
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!programId) return;
    setError(null);
    apiService.getSurveyResults(programId, formType, year, batch)
      .then(setData)
      .catch((e: any) => { setData(null); setError(e.message); });
  }, [programId, formType, year, batch]);

  return (
    <div className="space-y-4">
      <div className={`${panel} flex flex-wrap gap-4 items-end`}>
        <div className="flex flex-col gap-1">
          <label className={label}>Programme</label>
          <select aria-label="Results programme" className={input} value={programId} onChange={e => { setProgramId(e.target.value); setYear(''); setBatch(''); }}>
            {programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className={label}>Survey</label>
          <select aria-label="Results survey" className={input} value={formType} onChange={e => { setFormType(e.target.value); setYear(''); setBatch(''); }}>
            {FORM_TYPES.map(f => <option key={f.id} value={f.id}>{f.title}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className={label}>Year</label>
          <select aria-label="Results year" className={input} value={year} onChange={e => setYear(e.target.value)}>
            <option value="">All years</option>
            {(data?.years || []).map((y: number) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className={label}>Batch</label>
          <select aria-label="Results batch" className={input} value={batch} onChange={e => setBatch(e.target.value)}>
            <option value="">All batches</option>
            {(data?.batches || []).map((b: string) => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>
      </div>

      {error && <Notice error>{error}</Notice>}

      {data && (data.responseCount === 0 ? (
        <div className={panel}><p className="text-xs text-slate-500">No responses for this survey{year || batch ? ' with these filters' : ' and programme'}.</p></div>
      ) : (
        <>
          <div className={panel}>
            <h3 className="text-sm font-bold text-slate-900">{data.formTitle}: {data.programName}{data.year ? `, ${data.year}` : ''}{data.batch ? `, batch ${data.batch}` : ''}</h3>
            <p className="text-xs text-slate-500 mb-3">{data.responseCount} response{data.responseCount === 1 ? '' : 's'}. KPI: at least {data.kpi}% of responses must score 3 or above on each question.</p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-slate-700">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className={`${th} w-10`}>No.</th><th className={th}>Question</th><th className={th}>Maps to</th>
                    {[5, 4, 3, 2, 1].map(r => <th key={r} className={`${th} text-center`}>{r}</th>)}
                    <th className={`${th} text-center`}>Responses</th><th className={`${th} text-center`}>3 or above %</th><th className={`${th} text-center`}>KPI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.questions.map((q: any) => (
                    <tr key={`${q.questionNo}-${q.target}`}>
                      <td className={td}>{q.questionNo}</td>
                      <td className={td}>{q.text}</td>
                      <td className={`${td} font-semibold`}>{labelOfTarget(q.target)}</td>
                      {[5, 4, 3, 2, 1].map(r => <td key={r} className={`${td} text-center`}>{q.counts[r]}</td>)}
                      <td className={`${td} text-center`}>{q.responses}</td>
                      <td className={`${td} text-center font-semibold`}>{Number(q.percent).toFixed(1)}</td>
                      <td className={`${td} text-center font-semibold ${q.kpiMet ? 'text-green-700' : 'text-red-700'}`}>{q.kpiMet ? 'Met' : 'Not Met'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className={panel}>
            <h3 className="text-sm font-bold text-slate-900 mb-2">Comments ({data.comments.length})</h3>
            {data.comments.length === 0 ? <p className="text-xs text-slate-500">No comments.</p> : (
              <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700">{data.comments.map((c: string, i: number) => <li key={i}>{c}</li>)}</ul>
            )}
          </div>

          <details className={panel}>
            <summary className="text-sm font-bold text-slate-900 cursor-pointer">Responses ({data.responses.length})</summary>
            <div className="overflow-x-auto mt-3">
              <table className="w-full text-xs text-slate-700">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
                  <tr><th className={th}>Name</th><th className={th}>Reg No / Employee</th><th className={th}>Batch</th><th className={th}>Graduation</th><th className={th}>Organization</th><th className={th}>Period</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.responses.map((r: any, i: number) => (
                    <tr key={i}>
                      <td className={td}>{r.name || r.supervisor || '—'}</td>
                      <td className={td}>{r.regNo || r.employee || '—'}</td>
                      <td className={td}>{r.batch || '—'}</td>
                      <td className={td}>{r.graduationYear || '—'}</td>
                      <td className={td}>{r.organization || '—'}</td>
                      <td className={td}>{r.period || r.year}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      ))}
    </div>
  );
}

function AnalysisReport({ programs, canEdit }: { programs: ProgramOption[]; canEdit: boolean }) {
  const [formType, setFormType] = useState('exit');
  // The alumni report is the university's per-programme, per-admission-batch format.
  const alumni = formType === 'alumni';
  const [programId, setProgramId] = useState(programs[0]?.id || '');
  const [year, setYear] = useState('');
  const [years, setYears] = useState<number[]>([]);
  const [available, setAvailable] = useState<string[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [data, setData] = useState<any>(null);
  const [sentTo, setSentTo] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setData(null);
    setChosen([]);
    setYear('');
    setError(null);
    const load = alumni ? apiService.getAlumniReport(programId) : apiService.getSurveyAnalysis(formType);
    load.then(d => { setAvailable(d.available); setYears(d.years || []); }).catch((e: any) => setError(e.message));
  }, [formType, programId, alumni]);

  const changeYear = (value: string) => {
    setYear(value);
    setData(null);
    setChosen([]);
    apiService.getSurveyAnalysis(formType, [], value).then(d => setAvailable(d.available)).catch((e: any) => setError(e.message));
  };

  const generate = async () => {
    setBusy(true);
    setError(null);
    try {
      const d = alumni ? await apiService.getAlumniReport(programId, chosen) : await apiService.getSurveyAnalysis(formType, chosen, year);
      setData(d);
      setSentTo(Object.fromEntries(d.groups.map((g: any) => [g.key, g.populationSource === 'entered' ? String(g.population) : ''])));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const saveSentTo = async () => {
    setBusy(true);
    setError(null);
    try {
      for (const g of data.groups) {
        const entered = g.populationSource === 'entered' ? String(g.population) : '';
        if ((sentTo[g.key] || '').trim() !== entered) await apiService.setSurveyRecipients(formType, g.recipientsKey || g.key, (sentTo[g.key] || '').trim());
      }
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
      return;
    }
    await generate();
  };
  const groupLabel = formType === 'exit' ? 'Graduating Batches' : formType === 'internship' ? 'Programs' : alumni ? 'Batches' : 'Graduation Years';
  const sentToWord = formType === 'exit' || alumni ? 'students of the batch' : formType === 'internship' ? "students of the interns' batches" : '';
  const responsesOf = (g: any) => (g.stats ? g.stats.responses : g.responses);

  return (
    <div className="space-y-4">
      <div className={`${panel} flex flex-wrap gap-4 items-end`}>
        <div className="flex flex-col gap-1">
          <label className={label}>Survey</label>
          <select aria-label="Analysis survey" className={input} value={formType} onChange={e => setFormType(e.target.value)}>
            {FORM_TYPES.map(f => <option key={f.id} value={f.id}>{f.title}</option>)}
          </select>
        </div>
        {alumni ? (
          <div className="flex flex-col gap-1">
            <label className={label}>Program</label>
            <select aria-label="Analysis program" className={input} value={programId} onChange={e => setProgramId(e.target.value)}>
              {programs.map(p => <option key={p.id} value={p.id}>{p.code || p.id.toUpperCase()} - {p.name}</option>)}
            </select>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <label className={label}>{formType === 'internship' ? 'Internship Year' : 'Year'}</label>
            <select aria-label="Analysis year" className={input} value={year} onChange={e => changeYear(e.target.value)}>
              <option value="">All years</option>
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        )}
        <div className="flex flex-col gap-1">
          <label className={label}>{groupLabel} (none ticked = all)</label>
          <div className="flex flex-wrap gap-3 text-xs text-slate-700 min-h-[34px] items-center">
            {available.length === 0 && <span className="text-slate-500">No responses uploaded yet.</span>}
            {available.map(g => (
              <label key={g} className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" aria-label={`Include ${g}`} checked={chosen.includes(g)}
                  onChange={e => setChosen(prev => (e.target.checked ? [...prev, g] : prev.filter(x => x !== g)))} />
                {g}
              </label>
            ))}
          </div>
        </div>
        <button className={primary} disabled={busy || available.length === 0} onClick={generate}>
          {busy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ClipboardList className="w-3.5 h-3.5" />} Generate Report
        </button>
      </div>
      {error && <Notice error>{error}</Notice>}
      {data && data.groups.length > 0 && (
        <div className={`${panel} space-y-2 print:hidden`}>
          <h3 className="text-sm font-bold text-slate-900">{alumni ? 'Total alumni of each batch' : 'Responded out of how many'}</h3>
          <p className="text-xs text-slate-500">
            Only some people fill in a survey. {canEdit ? 'Enter how many people each survey was sent to' : 'QA enters how many people each survey was sent to'}
            {sentToWord ? `; left blank, the report counts the ${sentToWord} from admissions.` : '; there is no admissions count for employers, so it must be entered.'}
          </p>
          <table className="text-xs">
            <thead><tr className="text-left text-slate-500"><th className="pr-6 py-1">{groupLabel.replace(/s$/, '')}</th><th className="pr-6">Responded</th><th className="pr-6">Sent to</th><th>Response rate</th></tr></thead>
            <tbody>
              {data.groups.map((g: any) => (
                <tr key={g.key}>
                  <td className="pr-6 py-1 font-semibold">{g.key}</td>
                  <td className="pr-6">{responsesOf(g)}</td>
                  <td className="pr-6">
                    {canEdit ? (
                      <input aria-label={`Sent to for ${g.key}`} className={`${input} w-24 py-1`} inputMode="numeric"
                        placeholder={g.countedStudents ? String(g.countedStudents) : 'Not entered'} value={sentTo[g.key] ?? ''}
                        onChange={e => setSentTo(prev => ({ ...prev, [g.key]: e.target.value.replace(/[^\d]/g, '') }))} />
                    ) : (g.population ?? 'Not entered')}
                  </td>
                  <td>
                    {g.population && g.population >= responsesOf(g) ? `${Math.round((responsesOf(g) / g.population) * 100)}%`
                      : g.population ? <span className="text-red-600 font-semibold">Fewer than responded, please check</span> : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {canEdit && (
            <button className={primary} disabled={busy} onClick={saveSentTo}><Save className="w-3.5 h-3.5" /> Save and Update Report</button>
          )}
        </div>
      )}
      {data && <div className={`${panel} qa-print-area`}>{data.program ? <AlumniSurveyReport data={data} /> : <SurveyAnalysisReport data={data} />}</div>}
    </div>
  );
}

export default function SurveyManager({ programs, canEdit }: { programs: ProgramOption[]; canEdit: boolean }) {
  const tabs = [
    ...(canEdit ? [{ id: 'upload', label: 'Upload Responses' }] : []),
    { id: 'results', label: 'Survey Results' },
    { id: 'analysis', label: 'Analysis Report' },
    { id: 'forms', label: canEdit ? 'Forms & Mapping' : 'Forms' },
  ];
  const [tab, setTab] = useState(tabs[0].id);

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      <div className={panel}>
        <h2 className="text-lg font-bold text-slate-900">Surveys</h2>
        <p className="text-xs text-slate-500">Internship and exit surveys review GA; alumni and employer surveys review PO. Only QA and department administrators can see this.</p>
        <div className="flex flex-wrap gap-1.5 mt-3">
          {tabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${tab === t.id ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-indigo-50'}`}>
              {t.label}
            </button>
          ))}
        </div>
      </div>
      {programs.length === 0 ? <p className="text-xs text-slate-500">No programmes found.</p> : (
        <>
          {tab === 'upload' && <UploadResponses programs={programs} />}
          {tab === 'results' && <SurveyResults programs={programs} />}
          {tab === 'analysis' && <AnalysisReport programs={programs} canEdit={canEdit} />}
          {tab === 'forms' && <FormsAndMapping programs={programs} canEdit={canEdit} />}
        </>
      )}
    </div>
  );
}
