import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Archive, Eye, Lock, RefreshCw, Search } from 'lucide-react';
import { apiService, ClosedCourse } from '../../services/apiService';

interface Props {
  /** Opens the course on the teacher's screen, view-only. */
  onOpenCourse: (course: ClosedCourse) => void;
}

const fmtDate = (s: string | null) => (s ? new Date(s).toLocaleDateString() : '—');

/** The department's finalized courses. Each opens read-only with every page and report the teacher has. */
const ClosedCoursesTab: React.FC<Props> = ({ onOpenCourse }) => {
  const [courses, setCourses] = useState<ClosedCourse[] | null>(null);
  const [error, setError] = useState('');
  const [program, setProgram] = useState('all');
  const [term, setTerm] = useState('all');
  const [search, setSearch] = useState('');

  const load = () => {
    setError('');
    setCourses(null);
    apiService.getClosedCourses().then(setCourses).catch((e: Error) => setError(e.message));
  };
  useEffect(load, []);

  const programs = useMemo(() => [...new Set((courses || []).map(c => c.programCode).filter(Boolean))].sort(), [courses]);
  const terms = useMemo(() => [...new Set((courses || []).map(c => c.academicYear).filter(Boolean))], [courses]);

  const q = search.trim().toLowerCase();
  const shown = (courses || []).filter(c =>
    (program === 'all' || c.programCode === program) &&
    (term === 'all' || c.academicYear === term) &&
    (!q || c.code.toLowerCase().includes(q) || c.title.toLowerCase().includes(q) || c.instructor.toLowerCase().includes(q))
  );

  const selectClass = 'text-xs border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200';

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm">
      <div className="px-6 py-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Archive className="h-4 w-4 text-indigo-600" /> Closed Courses
          </h2>
          <p className="text-xs text-slate-500">
            Finalized courses. Open one to see everything the teacher sees: marks, CLOs, weightage, grading and every report. Nothing can be changed.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={program} onChange={e => setProgram(e.target.value)} className={selectClass} aria-label="Programme">
            <option value="all">All programmes</option>
            {programs.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
          <select value={term} onChange={e => setTerm(e.target.value)} className={selectClass} aria-label="Term">
            <option value="all">All terms</option>
            {terms.map(t => <option key={t} value={t}>{t.replace(/-/g, ' ')}</option>)}
          </select>
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Course or teacher"
              className="text-xs border border-slate-200 rounded-lg pl-8 pr-3 py-2 w-48 focus:outline-none focus:ring-2 focus:ring-indigo-200" />
          </div>
          <button onClick={load} title="Refresh" className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 cursor-pointer">
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {error && (
        <div className="m-6 flex items-center gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button onClick={load} className="font-semibold underline cursor-pointer">Retry</button>
        </div>
      )}
      {!courses && !error && (
        <div className="flex items-center justify-center gap-2 py-16 text-xs text-slate-500">
          <RefreshCw className="h-4 w-4 animate-spin" /> Loading closed courses…
        </div>
      )}

      {courses && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="text-left font-bold px-6 py-2.5">Course</th>
                <th className="text-left font-bold px-3 py-2.5">Programme</th>
                <th className="text-left font-bold px-3 py-2.5">Term</th>
                <th className="text-left font-bold px-3 py-2.5">Teacher</th>
                <th className="text-right font-bold px-3 py-2.5">Students</th>
                <th className="text-right font-bold px-3 py-2.5">Average</th>
                <th className="text-right font-bold px-3 py-2.5">Failed</th>
                <th className="text-left font-bold px-3 py-2.5">Finalized</th>
                <th className="px-6 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {shown.map(c => (
                <tr key={c.id} className="hover:bg-slate-50/60">
                  <td className="px-6 py-2.5">
                    <div className="font-bold text-slate-900">{c.code}</div>
                    <div className="text-slate-500">{c.title}</div>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{c.programCode || '—'}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    {c.academicYear.replace(/-/g, ' ')}
                    {c.isHistorical && <span className="ml-1.5 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">Past entry</span>}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{c.instructor}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{c.students}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{c.average == null ? '—' : `${c.average.toFixed(2)}%`}</td>
                  <td className={`px-3 py-2.5 text-right tabular-nums ${c.failed > 0 ? 'text-rose-600 font-semibold' : ''}`}>{c.failed}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 text-emerald-700"><Lock className="h-3 w-3" />{fmtDate(c.closedAt)}</span>
                  </td>
                  <td className="px-6 py-2.5 text-right">
                    <button onClick={() => onOpenCourse(c)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 px-2.5 py-1.5 rounded-lg cursor-pointer whitespace-nowrap">
                      <Eye className="h-3.5 w-3.5" /> Open
                    </button>
                  </td>
                </tr>
              ))}
              {shown.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-6 py-12 text-center text-slate-400">
                    {courses.length === 0 ? 'No course has been finalized yet.' : 'No closed course matches these filters.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default ClosedCoursesTab;
