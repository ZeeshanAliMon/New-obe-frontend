import { Fragment, useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Download, FileSpreadsheet, RefreshCw, Trash2 } from 'lucide-react';
import { apiService } from '../../services/apiService';
import { downloadUploadedResponses, type UploadDetail } from './surveyFiles';

/**
 * The uploaded response files. Clicking one shows its responses underneath;
 * each can be downloaded as Excel again, and QA can delete it.
 */

const th = 'px-3 py-2 font-semibold text-left';
const td = 'px-3 py-2';
const iconButton = 'p-1.5 rounded-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

const ratingClass = (v: number | undefined) =>
  v == null ? 'text-slate-300' : v >= 4 ? 'text-emerald-700 font-bold' : v === 3 ? 'text-slate-700 font-semibold' : 'text-rose-700 font-bold';

function ResponsesTable({ data }: { data: UploadDetail }) {
  // How many answers are rated 3 or above, per question: what the survey KPI counts.
  // Below half the answers, the question does not meet the KPI.
  const count = (no: number) => {
    const answers = data.rows.map(r => r.ratings[String(no)]).filter(v => v != null);
    return answers.length ? { ok: answers.filter(v => v >= 3).length, n: answers.length } : null;
  };
  return (
    <div className="space-y-3">
      <div className="max-h-[460px] overflow-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-[11px] text-slate-700 whitespace-nowrap">
          <thead className="sticky top-0 z-10 bg-slate-100 text-slate-600 text-[10px] uppercase tracking-wider">
            <tr>
              <th className={`${th} w-8`}>#</th>
              {data.details.map(d => <th key={d.key} className={th}>{d.label}</th>)}
              {data.questions.map(q => <th key={q.no} className={`${th} !text-center cursor-help`} title={q.text}>Q{q.no}</th>)}
              {data.hasComments && <th className={th}>Comment</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.rows.map((r, i) => (
              <tr key={i} className="hover:bg-indigo-50/40">
                <td className={`${td} text-slate-400`}>{i + 1}</td>
                {data.details.map(d => <td key={d.key} className={td}>{r[d.key] === '' || r[d.key] == null ? '—' : String(r[d.key])}</td>)}
                {data.questions.map(q => {
                  const v = r.ratings[String(q.no)];
                  return <td key={q.no} className={`${td} text-center ${ratingClass(v)}`}>{v ?? '—'}</td>;
                })}
                {data.hasComments && <td className={`${td} whitespace-normal min-w-[220px] text-slate-600`}>{r.comment || '—'}</td>}
              </tr>
            ))}
          </tbody>
          <tfoot className="sticky bottom-0 bg-indigo-50 text-indigo-900 font-semibold">
            <tr>
              <td className={td} colSpan={data.details.length + 1}>Rated 3 or above</td>
              {data.questions.map(q => {
                const c = count(q.no);
                return <td key={q.no} className={`${td} text-center ${c && c.ok * 2 < c.n ? 'text-rose-700' : ''}`}>{c == null ? '—' : c.ok}</td>;
              })}
              {data.hasComments && <td className={td} />}
            </tr>
          </tfoot>
        </table>
      </div>
      <details className="text-xs text-slate-600">
        <summary className="cursor-pointer font-semibold text-slate-700">Questions ({data.questions.length})</summary>
        <ol className="mt-2 grid gap-x-6 gap-y-1 md:grid-cols-2">
          {data.questions.map(q => <li key={q.no}><span className="font-bold text-slate-800">Q{q.no}.</span> {q.text}</li>)}
        </ol>
      </details>
    </div>
  );
}

export default function UploadedResponses({ uploads, onDelete }: { uploads: any[]; onDelete?: (u: any) => void }) {
  const [openId, setOpenId] = useState<number | null>(null);
  const [details, setDetails] = useState<Record<number, UploadDetail>>({});
  const [loading, setLoading] = useState<number | null>(null);
  const [error, setError] = useState<{ id: number; text: string } | null>(null);

  // A new upload replaces the responses of its years in older files, so read them again.
  useEffect(() => {
    setDetails({});
    setOpenId(prev => (prev != null && uploads.some(u => u.id === prev) ? prev : null));
  }, [uploads]);
  useEffect(() => {
    if (openId != null && !details[openId] && loading !== openId) load(openId);
  }, [details, openId]);

  const load = async (id: number) => {
    if (details[id]) return details[id];
    setLoading(id);
    setError(null);
    try {
      const data: UploadDetail = await apiService.getSurveyUpload(id);
      setDetails(prev => ({ ...prev, [id]: data }));
      return data;
    } catch (e: any) {
      setError({ id, text: e.message });
      return null;
    } finally {
      setLoading(null);
    }
  };

  const toggle = (id: number) => {
    if (openId === id) { setOpenId(null); return; }
    setOpenId(id);
    load(id);
  };

  const download = async (id: number) => {
    const data = await load(id);
    if (data) downloadUploadedResponses(data);
  };

  if (uploads.length === 0) return <p className="text-xs text-slate-500">Nothing has been uploaded yet.</p>;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs text-slate-700">
        <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
          <tr><th className={`${th} w-8`} /><th className={th}>Survey</th><th className={th}>Years</th><th className={th}>Responses</th><th className={th}>File</th><th className={th}>Uploaded</th><th className={`${th} text-right`}>Actions</th></tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {uploads.map(u => {
            const open = openId === u.id;
            const label = `${u.formTitle} ${(u.years || []).join(' ')}`;
            return (
              <Fragment key={u.id}>
                <tr onClick={() => toggle(u.id)} className={`cursor-pointer transition-colors ${open ? 'bg-indigo-50/70' : 'hover:bg-slate-50'}`}>
                  <td className={`${td} text-slate-400`}>{open ? <ChevronDown className="w-4 h-4 text-indigo-600" /> : <ChevronRight className="w-4 h-4" />}</td>
                  <td className={`${td} font-semibold`}>{u.formTitle}</td>
                  <td className={td}>{(u.years || []).join(', ')}</td>
                  <td className={td}>{u.responses}</td>
                  <td className={td}>
                    <button type="button" aria-expanded={open} aria-label={`Show the responses in ${u.fileName || label}`}
                      onClick={e => { e.stopPropagation(); toggle(u.id); }}
                      className="inline-flex items-center gap-1.5 font-semibold text-indigo-700 hover:underline cursor-pointer text-left">
                      <FileSpreadsheet className="w-3.5 h-3.5 shrink-0 text-emerald-600" /> {u.fileName || '—'}
                    </button>
                  </td>
                  <td className={td}>{new Date(u.uploadedAt).toLocaleDateString('en-GB')}{u.uploadedBy ? ` · ${u.uploadedBy}` : ''}</td>
                  <td className={`${td} text-right whitespace-nowrap`} onClick={e => e.stopPropagation()}>
                    <button type="button" title="Download as Excel" aria-label={`Download ${label}`} disabled={loading === u.id}
                      onClick={() => download(u.id)} className={`${iconButton} text-slate-500 hover:bg-indigo-50 hover:text-indigo-700`}>
                      {loading === u.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                    </button>
                    {onDelete && (
                      <button type="button" title="Delete" aria-label={`Delete ${label}`} onClick={() => onDelete(u)}
                        className={`${iconButton} ml-1 text-slate-500 hover:bg-rose-50 hover:text-rose-700`}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
                {open && (
                  <tr>
                    <td colSpan={7} className="bg-slate-50/70 px-3 py-4">
                      {error?.id === u.id ? <p className="text-xs font-semibold text-rose-700">{error.text}</p>
                        : !details[u.id] ? <p className="flex items-center gap-2 text-xs text-slate-500"><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Loading responses…</p>
                          : <ResponsesTable data={details[u.id]} />}
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
