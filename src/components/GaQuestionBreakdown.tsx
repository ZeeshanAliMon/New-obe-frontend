import { PDF_EXCLUDE_CLASS } from '../utils/pdfExport';

export interface GaQuestionScore {
  assessment: string;
  question: string;
  clo: string;
  obtained: number;
  maxMarks: number;
  percent: number;
  passed: boolean;
}

/**
 * The marks behind one course's GA status: every question of the course that
 * assesses the GA, the student's mark, and whether it passed. Rendered as a
 * table row under the course row; never part of a PDF export.
 */
export default function GaQuestionBreakdown({ questions, passed, total, percent, threshold, colSpan }: {
  questions: GaQuestionScore[];
  passed: number;
  total: number;
  percent: number;
  threshold: number;
  colSpan: number;
}) {
  const th = 'px-2 py-1 text-left font-semibold text-slate-600';
  const td = 'px-2 py-1';
  return (
    <tr className={`${PDF_EXCLUDE_CLASS} print:hidden`}>
      <td colSpan={colSpan} className="px-2 pb-3 pt-1">
        <div className="ml-6 border border-slate-200 rounded-lg bg-slate-50 p-3 space-y-2">
          <p className="text-[11px] text-slate-600">
            Passed <b>{passed}</b> of <b>{total}</b> question{total === 1 ? '' : 's'} for this GA (<b>{percent.toFixed(1)}%</b>).
            A question is passed at {threshold}% of its marks; the course is Attained for the GA at {threshold}% of questions passed.
          </p>
          {questions.length === 0 ? (
            <p className="text-[11px] text-slate-500">No question-level marks are available for this course.</p>
          ) : (
            <table className="w-full border-collapse text-[11px] bg-white border border-slate-200">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200">
                  <th className={th}>Assessment</th>
                  <th className={th}>Question</th>
                  <th className={th}>CLO</th>
                  <th className={`${th} text-right`}>Marks</th>
                  <th className={`${th} text-right`}>%</th>
                  <th className={`${th} text-center`}>Result</th>
                </tr>
              </thead>
              <tbody>
                {questions.map((q, i) => (
                  <tr key={i} className="border-t border-slate-100">
                    <td className={td}>{q.assessment}</td>
                    <td className={td}>{q.question || '—'}</td>
                    <td className={td}>{q.clo || '—'}</td>
                    <td className={`${td} text-right tabular-nums`}>{q.obtained} / {q.maxMarks}</td>
                    <td className={`${td} text-right tabular-nums`}>{q.percent.toFixed(1)}</td>
                    <td className={`${td} text-center font-semibold ${q.passed ? 'text-green-700' : 'text-red-700'}`}>{q.passed ? 'Passed' : 'Not passed'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </td>
    </tr>
  );
}
