import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowRight, Eye, Lock, RefreshCw, X } from 'lucide-react';
import { apiService } from '../../services/apiService';

interface CategoryInfo { name: string; percentage: number }
interface StudentRow {
  regNo: string;
  name: string;
  resultStatus: string;
  categories: Record<string, number>;
  total: number;
  grade: string;
  gradePoints: number;
  clos: Record<string, number>;
}
interface CloRow {
  code: string;
  description: string;
  mappedGA: string;
  mappedGAName: string;
  studentsAttained: number;
  studentCount: number;
  percentAttained: number | null;
  attained: boolean;
}
interface CourseResults {
  courseId: string;
  code: string;
  title: string;
  academicYear: string;
  programCode: string;
  instructor: string;
  status: string;
  submittedAt: string | null;
  submissionWarnings: string[];
  closedAt: string | null;
  attainmentThreshold: number;
  categories: CategoryInfo[];
  students: StudentRow[];
  clos: CloRow[];
  summary: { students: number; graded: number; failed: number; average: number | null; grades: Record<string, number> };
}

interface Props {
  courseId: string;
  onClose: () => void;
  /** Shown only while the course is submitted and not yet closed. */
  onFinalize?: () => void;
  onSendBack?: () => void;
}

const GRADE_ORDER = ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F', 'W'];
const gradeRank = (g: string) => {
  const i = GRADE_ORDER.indexOf(g);
  return i === -1 ? GRADE_ORDER.length : i;
};
const fmtDate = (s: string | null) => (s ? new Date(s).toLocaleString() : '');

/** Read-only view of a course's results, for the department admin to review before finalizing. */
const CourseResultsModal: React.FC<Props> = ({ courseId, onClose, onFinalize, onSendBack }) => {
  const [data, setData] = useState<CourseResults | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'students' | 'clos'>('students');
  const [search, setSearch] = useState('');

  const load = () => {
    setError('');
    setData(null);
    apiService.getCourseResults(courseId).then(setData).catch((e: Error) => setError(e.message));
  };
  useEffect(load, [courseId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const isClosed = data?.status === 'closed';
  const isSubmitted = !!data && !isClosed && !!data.submittedAt;
  const q = search.trim().toLowerCase();
  const students = (data?.students || []).filter(s => !q || s.regNo.toLowerCase().includes(q) || s.name.toLowerCase().includes(q));
  const grades = data ? Object.entries(data.summary.grades).sort((a, b) => gradeRank(a[0]) - gradeRank(b[0])) : [];

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-label="Course results">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-6xl max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-100">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Eye className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-extrabold text-slate-900">
                {data ? `${data.code} · ${data.title}` : 'Course results'}
              </h3>
              {data && (
                <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${isClosed ? 'bg-emerald-50 text-emerald-700' : isSubmitted ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-600'}`}>
                  {isClosed ? 'Finalized' : isSubmitted ? 'Submitted' : 'Not submitted'}
                </span>
              )}
              <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">View only</span>
            </div>
            {data && (
              <p className="text-xs text-slate-500">
                {data.instructor} · {data.academicYear.replace(/-/g, ' ')}{data.programCode ? ` · ${data.programCode}` : ''}
                {isClosed && data.closedAt ? ` · finalized ${fmtDate(data.closedAt)}` : data.submittedAt ? ` · submitted ${fmtDate(data.submittedAt)}` : ''}
              </p>
            )}
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {error && (
            <div className="flex items-center gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span className="flex-1">{error}</span>
              <button onClick={load} className="font-semibold underline cursor-pointer">Retry</button>
            </div>
          )}
          {!data && !error && (
            <div className="flex items-center justify-center gap-2 py-16 text-xs text-slate-500">
              <RefreshCw className="h-4 w-4 animate-spin" /> Loading results…
            </div>
          )}

          {data && (
            <>
              {!isClosed && !data.submittedAt && (
                <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                  The teacher has not submitted this course yet. These are the marks entered so far and may still change.
                </div>
              )}
              {data.submissionWarnings.length > 0 && !isClosed && (
                <div className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 space-y-1">
                  <p className="font-bold">Warnings at submission</p>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {data.submissionWarnings.map((w, i) => <li key={i}>{w}</li>)}
                  </ul>
                </div>
              )}

              {/* Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Students', value: String(data.summary.students) },
                  { label: 'Class average', value: data.summary.average == null ? '—' : `${data.summary.average.toFixed(2)}%` },
                  { label: 'Failed (F)', value: String(data.summary.failed), tone: data.summary.failed > 0 ? 'text-rose-600' : '' },
                  { label: 'CLOs attained', value: `${data.clos.filter(c => c.attained).length} / ${data.clos.length}` },
                ].map(c => (
                  <div key={c.label} className="border border-slate-200 rounded-xl px-4 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{c.label}</p>
                    <p className={`text-lg font-extrabold text-slate-900 ${c.tone || ''}`}>{c.value}</p>
                  </div>
                ))}
              </div>
              {grades.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mr-1">Grades</span>
                  {grades.map(([g, n]) => (
                    <span key={g} className={`text-xs font-semibold px-2 py-0.5 rounded-md border ${g === 'F' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>
                      {g}: {n}
                    </span>
                  ))}
                </div>
              )}

              {/* Tabs */}
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                  {(['students', 'clos'] as const).map(t => (
                    <button key={t} onClick={() => setTab(t)}
                      className={`text-xs font-semibold px-3 py-1.5 rounded-md cursor-pointer ${tab === t ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-800'}`}>
                      {t === 'students' ? 'Student Results' : 'CLO Attainment'}
                    </button>
                  ))}
                </div>
                {tab === 'students' && (
                  <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search reg no or name"
                    className="text-xs border border-slate-200 rounded-lg px-3 py-1.5 w-56 focus:outline-none focus:ring-2 focus:ring-indigo-200" />
                )}
              </div>

              {tab === 'students' ? (
                <div className="border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="text-left font-bold px-3 py-2">#</th>
                        <th className="text-left font-bold px-3 py-2">Reg No</th>
                        <th className="text-left font-bold px-3 py-2">Name</th>
                        {data.categories.map(c => (
                          <th key={c.name} className="text-right font-bold px-3 py-2 whitespace-nowrap">{c.name} <span className="font-normal text-slate-400">/{c.percentage}</span></th>
                        ))}
                        <th className="text-right font-bold px-3 py-2">Total %</th>
                        <th className="text-center font-bold px-3 py-2">Grade</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {students.map((s, i) => {
                        const withdrawn = s.grade === 'W';
                        return (
                          <tr key={s.regNo} className={withdrawn ? 'text-slate-400' : 'text-slate-700'}>
                            <td className="px-3 py-1.5 text-slate-400">{i + 1}</td>
                            <td className="px-3 py-1.5 font-mono whitespace-nowrap">{s.regNo}</td>
                            <td className="px-3 py-1.5 whitespace-nowrap">
                              {s.name}
                              {s.resultStatus && (
                                <span className="ml-1.5 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">{s.resultStatus}</span>
                              )}
                            </td>
                            {data.categories.map(c => (
                              <td key={c.name} className="px-3 py-1.5 text-right tabular-nums">
                                {withdrawn || s.categories[c.name] == null ? '—' : s.categories[c.name].toFixed(2)}
                              </td>
                            ))}
                            <td className="px-3 py-1.5 text-right font-semibold tabular-nums">{withdrawn ? '—' : s.total.toFixed(2)}</td>
                            <td className="px-3 py-1.5 text-center">
                              <span className={`font-bold ${s.grade === 'F' ? 'text-rose-600' : withdrawn ? 'text-slate-400' : 'text-slate-900'}`}>{s.grade}</span>
                            </td>
                          </tr>
                        );
                      })}
                      {students.length === 0 && (
                        <tr><td colSpan={5 + data.categories.length} className="px-3 py-8 text-center text-slate-400">No students{q ? ' match the search' : ''}.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="text-left font-bold px-3 py-2">CLO</th>
                        <th className="text-left font-bold px-3 py-2">Description</th>
                        <th className="text-left font-bold px-3 py-2">GA</th>
                        <th className="text-right font-bold px-3 py-2 whitespace-nowrap">Students ≥ {data.attainmentThreshold}%</th>
                        <th className="text-right font-bold px-3 py-2">% Attained</th>
                        <th className="text-center font-bold px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {data.clos.map(c => (
                        <tr key={c.code}>
                          <td className="px-3 py-1.5 font-bold whitespace-nowrap">{c.code}</td>
                          <td className="px-3 py-1.5">{c.description || '—'}</td>
                          <td className="px-3 py-1.5 whitespace-nowrap" title={c.mappedGAName}>{c.mappedGA || '—'}</td>
                          <td className="px-3 py-1.5 text-right tabular-nums">{c.studentsAttained} / {c.studentCount}</td>
                          <td className="px-3 py-1.5 text-right tabular-nums">{c.percentAttained == null ? '—' : `${c.percentAttained.toFixed(1)}%`}</td>
                          <td className="px-3 py-1.5 text-center">
                            {c.percentAttained == null ? <span className="text-slate-400">No data</span> : (
                              <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${c.attained ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                                {c.attained ? 'Attained' : 'Not attained'}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                      {data.clos.length === 0 && (
                        <tr><td colSpan={6} className="px-3 py-8 text-center text-slate-400">No CLOs defined for this course.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-6 py-3 border-t border-slate-100">
          {isSubmitted && onSendBack && (
            <button onClick={onSendBack}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-amber-800 hover:bg-amber-50 px-3 py-2 rounded-lg cursor-pointer">
              <ArrowRight className="h-3.5 w-3.5 rotate-180" /> Send back
            </button>
          )}
          {isSubmitted && onFinalize && (
            <button onClick={onFinalize}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 px-3 py-2 rounded-lg cursor-pointer">
              <Lock className="h-3.5 w-3.5" /> Finalize
            </button>
          )}
          <button onClick={onClose} className="text-xs font-semibold text-slate-600 border border-slate-200 hover:bg-slate-50 px-3 py-2 rounded-lg cursor-pointer">
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default CourseResultsModal;
