import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Download, FileSpreadsheet, RefreshCw, X } from 'lucide-react';
import { apiService } from '../../services/apiService';
import { exportPagesToPdf } from '../../utils/pdfExport';
import { CqiCourse, CqiPage, formatTerm } from '../CloCqiReport';

/**
 * CLO CQI report for the teacher's active courses: per course, how many
 * students passed and failed each CLO, with the CLO descriptions. One page
 * per course; download one course or all of them as PDF.
 */
export default function InstructorCqiReport({ onClose, initialCourseCode }: { onClose: () => void; initialCourseCode?: string }) {
  const [courses, setCourses] = useState<CqiCourse[] | null>(null);
  const [threshold, setThreshold] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [shown, setShown] = useState('all');
  const [exporting, setExporting] = useState<{ done: number; total: number } | null>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  const load = () => {
    setError('');
    setCourses(null);
    apiService.getInstructorCqi()
      .then(res => {
        setCourses(res.courses || []);
        setThreshold(res.attainmentThreshold ?? null);
      })
      .catch((e: Error) => setError(e.message));
  };
  useEffect(load, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const visible = (courses || []).filter(c => shown === 'all' || String(c.id) === shown);

  // Open on the course the teacher is working on, if it is in the report.
  useEffect(() => {
    if (!courses || !initialCourseCode) return;
    const match = courses.filter(c => c.courseCode === initialCourseCode);
    if (match.length === 1) setShown(String(match[0].id));
  }, [courses, initialCourseCode]);

  const downloadPdf = async (only?: CqiCourse) => {
    const list = only ? [only] : visible;
    const els = list.map(c => pageRefs.current.get(c.id)).filter(Boolean) as HTMLDivElement[];
    if (!els.length) return;
    setExporting({ done: 0, total: els.length });
    try {
      const name = only ? `${only.courseCode}_${formatTerm(only.academicYear)}` : 'All_Active_Courses';
      await exportPagesToPdf(els, `CLO_CQI_${name}`.replace(/[^\w.-]+/g, '_') + '.pdf', {
        onProgress: (done, total) => setExporting({ done, total }),
      });
    } catch (e: any) {
      setError(`PDF export failed: ${e?.message || e}`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 z-50 font-sans print:hidden" role="dialog" aria-modal="true" aria-label="CLO CQI report">
      <div className="bg-slate-100 border border-slate-200 rounded-2xl w-full max-w-6xl h-[95vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="bg-white border-b border-slate-200 px-5 py-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-blue-50 rounded-lg border border-blue-100">
              <FileSpreadsheet className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 uppercase tracking-tight">CLO CQI Report</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Students passing and failing each CLO in your active courses
                {threshold != null ? ` (a student passes a CLO at ${threshold}% or more on its questions)` : ''}.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {courses && courses.length > 1 && (
              <select value={shown} onChange={e => setShown(e.target.value)}
                className="text-xs border border-slate-300 rounded-lg px-3 py-2 bg-white font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-100">
                <option value="all">All active courses ({courses.length})</option>
                {courses.map(c => (
                  <option key={c.id} value={String(c.id)}>{c.courseCode} · {c.programCode} · {formatTerm(c.academicYear)}</option>
                ))}
              </select>
            )}
            <button onClick={() => downloadPdf()} disabled={!!exporting || visible.length === 0}
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-4 py-2 rounded-lg shadow-sm transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed">
              {exporting
                ? <><RefreshCw className="w-4 h-4 animate-spin" /> {exporting.done}/{exporting.total}</>
                : <><Download className="w-4 h-4" /> Download{visible.length > 1 ? ' All' : ''}</>}
            </button>
            <button onClick={onClose}
              className="flex items-center gap-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold px-3 py-2 cursor-pointer">
              <X className="w-4 h-4" /> Close
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4 sm:p-6">
          {error && (
            <div className="max-w-3xl mx-auto mb-4 flex items-center gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span className="flex-1">{error}</span>
              <button onClick={load} className="font-semibold underline cursor-pointer">Retry</button>
            </div>
          )}
          {!courses && !error && (
            <div className="flex items-center justify-center gap-2 py-24 text-xs text-slate-500">
              <RefreshCw className="h-4 w-4 animate-spin" /> Building the report…
            </div>
          )}
          {courses && courses.length === 0 && (
            <p className="text-center text-xs text-slate-500 py-24">You have no active courses.</p>
          )}
          <div className="space-y-6 max-w-4xl mx-auto">
            {visible.map(c => (
              <div key={c.id} className="space-y-1.5">
                {visible.length > 1 && (
                  <div className="flex justify-end">
                    <button onClick={() => downloadPdf(c)} disabled={!!exporting}
                      className="flex items-center gap-1.5 px-3 py-1 border border-slate-300 bg-white rounded-lg text-[11px] font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-60 cursor-pointer">
                      <Download className="w-3 h-3" /> {c.courseCode} PDF
                    </button>
                  </div>
                )}
                <div className="overflow-x-auto">
                  <div className="min-w-[760px]">
                    <CqiPage course={c} pageRef={el => { if (el) pageRefs.current.set(c.id, el); else pageRefs.current.delete(c.id); }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
