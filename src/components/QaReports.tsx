import ReportDocument, { reportTd as td, reportTh as th } from './ReportDocument';
import ReportChartBlock from './ReportChartBlock';
import { ReportBarChart, ReportGroupedBarChart, RC } from './ReportBarCharts';

/**
 * Printable QA reports: Cohort Level GA Attainment, GA by Course, CO Attainment Summary, PO
 * Attainment, At-Risk Students and Curriculum Gap Analysis.
 * Each is a ReportDocument (downloadable PDF) with tables and a
 * chart that appears once and also downloads on its own.
 */

export interface ReportContext {
  departmentName?: string;
  programName?: string;
  programCode?: string;
  gaLabel: (id: string) => string;
}

const num = (v: any) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const pct1 = (v: any) => `${num(v).toFixed(1)}`;
const termLabel = (t: string) => String(t || '').replace(/[-_]/g, ' ');
const lastNum = (s: string) => { const m = String(s).match(/(\d+)(?!.*\d)/); return m ? parseInt(m[1], 10) : 9999; };
const progLabel = (ctx: ReportContext, fallback?: string) =>
  ctx.programName ? `${ctx.programName}${ctx.programCode ? ` (${ctx.programCode})` : ''}` : (fallback || '—').toUpperCase();
const subtitleOf = (ctx: ReportContext) => [ctx.departmentName, ctx.programCode ? `(${ctx.programCode})` : ''].filter(Boolean).join(' ');
const statusCls = (ok: boolean) => `font-semibold ${ok ? 'text-green-700' : 'text-red-700'}`;

/* ─────────────────────────── CO Attainment Summary ─────────────────────────── */

/* ─────────────────────────── Cohort Level GA Attainment ─────────────────────── */

export function CohortLevelGaReport({ data, ctx, threshold }: { data: any; ctx: ReportContext; threshold: number }) {
  const gas: any[] = [...(data.attributes || [])].sort((a, b) => lastNum(a.id) - lastNum(b.id));
  const batches: string[] = data.graduatedBatches || [];
  const shown = (v: any) => (v == null ? '—' : pct1(v));
  const counts = data.responseCounts || {};
  const fileBase = `Cohort_Level_GA_${data.programCode || data.programId || ''}`;
  const directWeight = num(data.directWeight);
  const indirectWeight = num(data.indirectWeight);
  const SERIES = ['Direct', 'Indirect', 'Combined'];
  const seriesKey: Record<string, string> = { Direct: 'direct', Indirect: 'indirect', Combined: 'combined' };

  return (
    <ReportDocument
      title="Cohort Level GA Attainment"
      subtitle={`${data.departmentName || ''}${data.programCode ? ` (${data.programCode})` : ''}`}
      fileBase={fileBase}
      kpi={threshold.toFixed(1)}
      canExport={batches.length > 0}
      info={[
        ['Programme', `${data.programName}${data.programCode ? ` (${data.programCode})` : ''}`],
        ['Graduated Batches', batches.join(', ') || 'None yet'],
        ['Students', data.studentCount ?? 0],
        ['Survey Responses', `Internship ${counts.internship ?? 0}, Exit ${counts.exit ?? 0}`],
        ['Weights', `${directWeight}% direct, ${indirectWeight}% indirect`],
      ]}
      notes={[
        `Direct: the average of the GA's course scores, a course's score being the percentage of its students who attain the GA. The direct KPI is met when at least ${threshold}% of the mapped courses attain it.`,
        `Indirect: the percentage of responses scoring 3 or above on the internship and exit surveys, which count equally. The indirect KPI is met at ${threshold}% or above.`,
        `Combined: ${directWeight}% direct + ${indirectWeight}% indirect, attained at ${threshold}% or above.`,
      ]}
    >
      {batches.length === 0 ? <p className="text-sm text-red-600 font-bold text-center py-6">No batch of this programme has graduated yet. A batch graduates when all its 8th semester courses are finalized.</p> : (
        <>
          <table className="w-full border-collapse text-[11.5px]">
            <thead>
              <tr className="bg-slate-300">
                <th className={`${th} w-14`}>GA</th>
                <th className={th}>Title</th>
                <th className={`${th} w-16 text-center`}>Direct %</th>
                <th className={`${th} w-20 text-center`}>Courses Attained</th>
                <th className={`${th} w-16 text-center`}>Direct KPI</th>
                <th className={`${th} w-20 text-center`}>Internship %</th>
                <th className={`${th} w-16 text-center`}>Exit %</th>
                <th className={`${th} w-16 text-center`}>Indirect %</th>
                <th className={`${th} w-16 text-center`}>Indirect KPI</th>
                <th className={`${th} w-20 text-center`}>Combined %</th>
                <th className={`${th} w-24 text-center`}>Status</th>
              </tr>
            </thead>
            <tbody>
              {gas.map(g => (
                <tr key={g.id}>
                  <td className={`${td} font-semibold`}>{ctx.gaLabel(g.id)}</td>
                  <td className={td}>{g.title}</td>
                  <td className={`${td} text-center`}>{shown(g.direct)}</td>
                  <td className={`${td} text-center`}>{g.coursesAttained} / {g.mappedCourses}</td>
                  <td className={`${td} text-center ${statusCls(g.directKpiMet)}`}>{g.directKpiMet ? 'Met' : 'Not Met'}</td>
                  <td className={`${td} text-center`}>{shown(g.internship)}</td>
                  <td className={`${td} text-center`}>{shown(g.exit)}</td>
                  <td className={`${td} text-center`}>{shown(g.indirect)}</td>
                  <td className={`${td} text-center ${g.indirect == null ? '' : statusCls(g.indirectKpiMet)}`}>{g.indirect == null ? '—' : g.indirectKpiMet ? 'Met' : 'Not Met'}</td>
                  <td className={`${td} text-center font-bold`}>{shown(g.combined)}</td>
                  <td className={`${td} text-center ${g.combined == null ? 'text-slate-500' : statusCls(g.attained)}`}>{g.combined == null ? 'No survey data' : g.attained ? 'Attained' : 'Not Attained'}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <ReportChartBlock title="Direct, Indirect and Combined by GA" subtitle={`${data.programName} — graduated batches ${batches.join(', ')}`} fileBase={fileBase}>
            <ReportGroupedBarChart
              categories={gas.map(g => ctx.gaLabel(g.id))}
              series={SERIES}
              threshold={threshold}
              value={(cat, s) => { const g = gas[gas.map(x => ctx.gaLabel(x.id)).indexOf(cat)]; const v = g?.[seriesKey[s]]; return v == null ? null : num(v); }}
            />
          </ReportChartBlock>
        </>
      )}
    </ReportDocument>
  );
}

export function CoSummaryReport({ data, ctx, threshold }: { data: any; ctx: ReportContext; threshold: number }) {
  const courses: any[] = data.courses || [];
  const cloPct = (c: any) => num(c.attainmentPercent ?? c.attainmentPercentage);
  const met = (c: any) => cloPct(c) >= threshold;
  const allClos = courses.flatMap(c => c.clos || []);
  // A course is Met when every one of its CLOs is attained.
  const metOf = (c: any) => { const cs = c.clos || []; return cs.length ? { met: cs.filter(met).length, total: cs.length } : null; };
  // Across several terms one bar per course is unreadable, so the chart goes by term.
  const byTerm: Record<string, { all: number; n: number }> = {};
  courses.forEach(c => { const m = metOf(c); if (!m) return; const t = byTerm[c.academicYear || ''] ||= { all: 0, n: 0 }; t.n++; if (m.met === m.total) t.all++; });
  const termKey = (t: string) => { const m = /^(Spring|Fall)-(\d{4})$/.exec(t); return m ? Number(m[2]) * 2 + (m[1] === 'Fall' ? 1 : 0) : 0; };
  const terms = Object.entries(byTerm).sort((a, b) => termKey(a[0]) - termKey(b[0]));
  const fileBase = `CO_Attainment_Summary_${ctx.programCode || data.programId || ''}_${data.semester || 'all'}`;

  return (
    <ReportDocument
      title="Course Outcome (CO) Attainment Summary"
      subtitle={subtitleOf(ctx)}
      fileBase={fileBase}
      kpi={threshold.toFixed(1)}
      canExport={courses.length > 0}
      info={[
        ['Programme', progLabel(ctx, data.programId)],
        ['Semester', data.semester && data.semester !== 'all' ? `${data.semester} Semester` : 'All Semesters'],
        ['Courses', courses.length],
        ['CLOs Met', `${allClos.filter(met).length} / ${allClos.length}`],
      ]}
      notes={[`Attainment % is the percentage of students who attain the CLO, by scoring at least ${threshold}% on its questions. A CLO is Met at ${threshold}% or above. A course is Met when all its CLOs are Met.`]}
    >
      {courses.length === 0 ? <p className="text-sm text-red-600 font-bold text-center py-6">No course offerings found.</p> : (
        <>
          <table className="w-full border-collapse text-[11.5px]">
            <thead>
              <tr className="bg-slate-300">
                <th className={`${th} w-20`}>CLO</th>
                <th className={th}>Description</th>
                <th className={`${th} w-16 text-center`}>GA</th>
                <th className={`${th} w-24 text-center`}>Attainment %</th>
                <th className={`${th} w-20 text-center`}>Status</th>
              </tr>
            </thead>
            {courses.map((c, i) => (
              <tbody key={`${c.courseCode}-${c.academicYear}-${i}`}>
                <tr className="bg-slate-100 font-bold">
                  <td className={td}>{c.courseCode}</td>
                  <td className={td} colSpan={4}>{c.courseTitle}{c.academicYear ? ` — ${termLabel(c.academicYear)}` : ''}{c.semester ? ` (${c.semester} Sem)` : ''}</td>
                </tr>
                {(c.clos || []).length === 0 ? (
                  <tr><td className={`${td} italic text-slate-500`} colSpan={5}>No CLOs defined.</td></tr>
                ) : (c.clos || []).map((clo: any) => (
                  <tr key={clo.code}>
                    <td className={td}>{clo.code}</td>
                    <td className={td}>{clo.description || '—'}</td>
                    <td className={`${td} text-center`}>{clo.mappedGA ? ctx.gaLabel(clo.mappedGA) : '—'}</td>
                    <td className={`${td} text-center`}>{pct1(cloPct(clo))}</td>
                    <td className={`${td} text-center ${statusCls(met(clo))}`}>{met(clo) ? 'Met' : 'Not Met'}</td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>

          <div data-pdf-block className="space-y-2 pt-2">
            <h3 className="text-base font-bold">Summary</h3>
            <table className="w-full border-collapse text-[11.5px]">
              <thead>
                <tr className="bg-slate-300">
                  <th className={`${th} w-24`}>Course</th>
                  <th className={th}>Title</th>
                  <th className={`${th} w-20 text-center`}>CLOs Met</th>
                  <th className={`${th} w-20 text-center`}>Status</th>
                </tr>
              </thead>
              <tbody>
                {courses.map((c, i) => {
                  const m = metOf(c);
                  return (
                    <tr key={i}>
                      <td className={`${td} font-semibold`}>{c.courseCode}</td>
                      <td className={td}>{c.courseTitle}{c.academicYear ? ` — ${termLabel(c.academicYear)}` : ''}</td>
                      <td className={`${td} text-center`}>{(c.clos || []).filter(met).length} / {(c.clos || []).length}</td>
                      <td className={`${td} text-center ${statusCls(!!m && m.met === m.total)}`}>{!m ? '—' : m.met === m.total ? 'Met' : 'Not Met'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {terms.length > 1 ? (
            <ReportChartBlock title="Courses with All CLOs Met, by Term" subtitle={`${progLabel(ctx, data.programId)} — share of each term's courses with every CLO attained at the ${threshold}% KPI`} fileBase={fileBase}>
              <ReportBarChart
                threshold={threshold}
                legend={[{ color: RC.good, label: `${threshold}% or more of courses` }, { color: RC.bad, label: `Below ${threshold}%` }]}
                items={terms.map(([term, { all, n }]) => { const v = all / n * 100; return { label: termLabel(term), value: v, color: v >= threshold ? RC.good : RC.bad, title: `${termLabel(term)}: ${all} of ${n} courses` }; })}
              />
            </ReportChartBlock>
          ) : (
            <ReportChartBlock title="CLOs Met by Course" subtitle={`${progLabel(ctx, data.programId)} — share of each course's CLOs attained at the ${threshold}% KPI`} fileBase={fileBase}>
              <ReportBarChart
                legend={[{ color: RC.good, label: 'All CLOs met' }, { color: RC.bad, label: 'Some CLOs not met' }]}
                items={courses.map(c => { const m = metOf(c); return { label: c.courseCode, value: m ? m.met / m.total * 100 : null, color: m && m.met === m.total ? RC.good : RC.bad, title: `${c.courseCode} — ${c.courseTitle}` }; })}
              />
            </ReportChartBlock>
          )}
        </>
      )}
    </ReportDocument>
  );
}

/* ─────────────────────────────── PO Attainment ─────────────────────────────── */

export function PoAttainmentReport({ data, ctx, threshold }: { data: any; ctx: ReportContext; threshold: number }) {
  const pos: any[] = [...(data.pos || [])].sort((a, b) => lastNum(a.id) - lastNum(b.id));
  const clsOf = (st: string) => statusCls(st === 'Met');
  const count = (key: string, st: string) => pos.filter(p => p[key] === st).length;
  const counts = data.responseCounts || {};
  const fileBase = `PO_Attainment_${ctx.programCode || data.programId || ''}${data.graduationYear ? `_${data.graduationYear}` : ''}`;
  const hasSurveys = pos.some(p => p.indirectPercent != null);

  return (
    <ReportDocument
      title="Programme Outcome (PO) Attainment Report — HEC Compliance"
      subtitle={subtitleOf(ctx)}
      fileBase={fileBase}
      kpi={`Met ≥ ${threshold}%`}
      canExport={pos.length > 0}
      info={[
        ['Programme', data.programName ? `${data.programName}${ctx.programCode ? ` (${ctx.programCode})` : ''}` : progLabel(ctx, data.programId)],
        ['Total POs', pos.length],
        ['Direct Met', `${count('directStatus', 'Met')} / ${pos.length}`],
        ['Indirect Met', hasSurveys ? `${count('indirectStatus', 'Met')} / ${pos.length}` : 'No survey data'],
        ['Graduates', data.graduationYear ? `Graduated ${data.graduationYear}` : 'All graduation years'],
        ['Survey Responses', `Alumni ${counts.alumni ?? 0}, Employer ${counts.employer ?? 0}`],
      ]}
      notes={[
        `Direct: the average of the direct results of the GAs mapped to the PO.`,
        `Indirect: the alumni and employer surveys, the average of the percentage of responses scoring 3 or above on each question mapped to the PO. The two figures are shown separately and are not combined.`,
      ]}
    >
      {pos.length === 0 ? <p className="text-sm text-red-600 font-bold text-center py-6">No programme outcomes defined.</p> : (
        <>
          <table className="w-full border-collapse text-[11.5px]">
            <thead>
              <tr className="bg-slate-300">
                <th className={`${th} w-16`}>PO</th>
                <th className={th}>Description</th>
                <th className={`${th} w-44`}>Contributing GAs</th>
                <th className={`${th} w-16 text-center`}>Direct %</th>
                <th className={`${th} w-20 text-center`}>Direct Status</th>
                <th className={`${th} w-16 text-center`}>Indirect %</th>
                <th className={`${th} w-20 text-center`}>Indirect Status</th>
              </tr>
            </thead>
            <tbody>
              {pos.map(po => (
                <tr key={po.id} className="align-top">
                  <td className={`${td} font-semibold`}>{po.id}</td>
                  <td className={td}>{po.text}</td>
                  <td className={td}>{(po.contributingGAs || []).length ? (po.contributingGAs || []).map((g: any) => `${ctx.gaLabel(g.gaId)} (${num(g.attainmentPercent).toFixed(0)}%)`).join(', ') : '—'}</td>
                  <td className={`${td} text-center`}>{pct1(po.directPercent)}</td>
                  <td className={`${td} text-center ${clsOf(po.directStatus)}`}>{po.directStatus}</td>
                  <td className={`${td} text-center`}>{po.indirectPercent == null ? '—' : pct1(po.indirectPercent)}</td>
                  <td className={`${td} text-center ${po.indirectStatus ? clsOf(po.indirectStatus) : ''}`}>{po.indirectStatus || 'No survey data'}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <ReportChartBlock title="PO Attainment Chart" subtitle={`${data.programName || progLabel(ctx, data.programId)} — direct and indirect by programme outcome`} fileBase={fileBase}>
            <ReportGroupedBarChart
              categories={pos.map(p => String(p.id))}
              series={['Direct', 'Indirect']}
              threshold={threshold}
              value={(cat, s) => { const p = pos.find(x => String(x.id) === cat); const v = s === 'Direct' ? p?.directPercent : p?.indirectPercent; return v == null ? null : num(v); }}
            />
          </ReportChartBlock>
        </>
      )}
    </ReportDocument>
  );
}

/* ─────────────────────────── Direct PO Attainment ─────────────────────────── */

export function PoDirectReport({ data, ctx, threshold }: { data: any; ctx: ReportContext; threshold: number }) {
  const pos: any[] = [...(data.pos || [])].sort((a, b) => lastNum(a.id) - lastNum(b.id));
  const met = pos.filter(p => p.directStatus === 'Met').length;
  const fileBase = `Direct_PO_Attainment_${ctx.programCode || data.programId || ''}`;

  return (
    <ReportDocument
      title="Direct PO Attainment"
      subtitle={subtitleOf(ctx)}
      fileBase={fileBase}
      kpi={`Met ≥ ${threshold}%`}
      canExport={pos.length > 0}
      info={[
        ['Programme', data.programName ? `${data.programName}${ctx.programCode ? ` (${ctx.programCode})` : ''}` : progLabel(ctx, data.programId)],
        ['Total POs', pos.length],
        ['POs Met', `${met} / ${pos.length}`],
        ['Assessment', 'Direct: course marks, through the GAs mapped to each PO'],
      ]}
      notes={[
        `A GA's direct result is the average of its course scores, a course's score being the percentage of its students who attain the GA.`,
        `A PO's direct result is the average of the direct results of the GAs mapped to it (GA to PO mapping). It is Met at ${threshold}% or above.`,
      ]}
    >
      {pos.length === 0 ? <p className="text-sm text-red-600 font-bold text-center py-6">No programme outcomes defined.</p> : (
        <>
          <table className="w-full border-collapse text-[11.5px]">
            <thead>
              <tr className="bg-slate-300">
                <th className={`${th} w-14`}>PO</th>
                <th className={th}>Description</th>
                <th className={`${th} w-14`}>GA</th>
                <th className={th}>GA Title</th>
                <th className={`${th} w-20 text-center`}>Courses Attained</th>
                <th className={`${th} w-16 text-center`}>GA Direct %</th>
                <th className={`${th} w-16 text-center`}>PO Direct %</th>
                <th className={`${th} w-20 text-center`}>Status</th>
              </tr>
            </thead>
            <tbody>
              {pos.map(po => {
                const gas: any[] = po.contributingGAs || [];
                const span = Math.max(1, gas.length);
                const poCells = (
                  <>
                    <td className={`${td} font-semibold align-top`} rowSpan={span}>{po.id}</td>
                    <td className={`${td} align-top`} rowSpan={span}>{po.text}</td>
                  </>
                );
                const resultCells = (
                  <>
                    <td className={`${td} text-center font-bold align-middle`} rowSpan={span}>{pct1(po.directPercent)}</td>
                    <td className={`${td} text-center align-middle ${statusCls(po.directStatus === 'Met')}`} rowSpan={span}>{po.directStatus}</td>
                  </>
                );
                if (gas.length === 0) {
                  return (
                    <tr key={po.id}>{poCells}<td className={`${td} text-slate-500`} colSpan={4}>No GA is mapped to this PO.</td>{resultCells}</tr>
                  );
                }
                return gas.map((g, i) => (
                  <tr key={`${po.id}-${g.gaId}`}>
                    {i === 0 && poCells}
                    <td className={`${td} font-semibold`}>{ctx.gaLabel(g.gaId)}</td>
                    <td className={td}>{g.gaName}</td>
                    <td className={`${td} text-center`}>{g.mappedCourses ? `${g.coursesAttained ?? 0} / ${g.mappedCourses}` : '—'}</td>
                    <td className={`${td} text-center`}>{g.mappedCourses ? pct1(g.attainmentPercent) : '—'}</td>
                    {i === 0 && resultCells}
                  </tr>
                ));
              })}
            </tbody>
          </table>

          <ReportChartBlock title="Direct Attainment by PO" subtitle={`${data.programName || progLabel(ctx, data.programId)} — direct result of each programme outcome`} fileBase={fileBase}>
            <ReportGroupedBarChart
              categories={pos.map(p => String(p.id))}
              series={['Direct']}
              threshold={threshold}
              showValues
              value={cat => { const p = pos.find(x => String(x.id) === cat); return p ? num(p.directPercent) : null; }}
            />
          </ReportChartBlock>
        </>
      )}
    </ReportDocument>
  );
}

/* ────────────────────────── Indirect PO Attainment ────────────────────────── */

const SURVEY_NAMES: Record<string, string> = { alumni: 'Alumni', employer: 'Employer' };

export function PoIndirectReport({ data, ctx, threshold }: { data: any; ctx: ReportContext; threshold: number }) {
  const pos: any[] = [...(data.pos || [])].sort((a, b) => lastNum(a.id) - lastNum(b.id));
  const counts = data.responseCounts || {};
  const withSurvey = pos.filter(p => p.indirectPercent != null);
  const met = withSurvey.filter(p => p.indirectStatus === 'Met').length;
  const shown = (v: any) => (v == null ? '—' : pct1(v));
  const fileBase = `Indirect_PO_Attainment_${ctx.programCode || data.programId || ''}${data.graduationYear ? `_${data.graduationYear}` : ''}`;
  const SERIES = ['Alumni', 'Employer', 'Indirect'];
  const key: Record<string, string> = { Alumni: 'alumniPercent', Employer: 'employerPercent', Indirect: 'indirectPercent' };

  return (
    <ReportDocument
      title="Indirect PO Attainment"
      subtitle={subtitleOf(ctx)}
      fileBase={fileBase}
      kpi={`Met ≥ ${threshold}%`}
      canExport={withSurvey.length > 0}
      info={[
        ['Programme', data.programName ? `${data.programName}${ctx.programCode ? ` (${ctx.programCode})` : ''}` : progLabel(ctx, data.programId)],
        ['Graduates', data.graduationYear ? `Graduated ${data.graduationYear}` : 'All graduation years'],
        ['Survey Responses', `Alumni ${counts.alumni ?? 0}, Employer ${counts.employer ?? 0}`],
        ['POs Met', withSurvey.length ? `${met} / ${withSurvey.length} with survey data` : 'No survey data'],
      ]}
      notes={[
        'Indirect assessment uses the alumni and employer surveys, the tools the framework lists for POs. Each question is mapped to a PO under Surveys > Forms & Mapping.',
        `A question's score is the percentage of its responses rated 3 (Good) or above. Alumni % and Employer % average that survey's questions for the PO; Indirect % averages all of them. Met at ${threshold}% or above.`,
      ]}
    >
      {withSurvey.length === 0 ? <p className="text-sm text-red-600 font-bold text-center py-6">No alumni or employer survey responses{data.graduationYear ? ` from graduates of ${data.graduationYear}` : ''}. Upload them under Surveys.</p> : (
        <>
          <table className="w-full border-collapse text-[11.5px]">
            <thead>
              <tr className="bg-slate-300">
                <th className={`${th} w-14`}>PO</th>
                <th className={th}>Description</th>
                <th className={`${th} w-20 text-center`}>Questions</th>
                <th className={`${th} w-16 text-center`}>Alumni %</th>
                <th className={`${th} w-16 text-center`}>Employer %</th>
                <th className={`${th} w-16 text-center`}>Indirect %</th>
                <th className={`${th} w-24 text-center`}>Status</th>
              </tr>
            </thead>
            <tbody>
              {pos.map(po => (
                <tr key={po.id} className="align-top">
                  <td className={`${td} font-semibold`}>{po.id}</td>
                  <td className={td}>{po.text}</td>
                  <td className={`${td} text-center`}>{(po.questions || []).length || '—'}</td>
                  <td className={`${td} text-center`}>{shown(po.alumniPercent)}</td>
                  <td className={`${td} text-center`}>{shown(po.employerPercent)}</td>
                  <td className={`${td} text-center font-bold`}>{shown(po.indirectPercent)}</td>
                  <td className={`${td} text-center ${po.indirectStatus ? statusCls(po.indirectStatus === 'Met') : 'text-slate-500'}`}>{po.indirectStatus || 'No survey data'}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <ReportChartBlock title="Indirect Attainment by PO" subtitle={`${data.programName || progLabel(ctx, data.programId)} — alumni, employer and indirect`} fileBase={fileBase}>
            <ReportGroupedBarChart
              categories={pos.map(p => String(p.id))}
              series={SERIES}
              threshold={threshold}
              value={(cat, s) => { const p = pos.find(x => String(x.id) === cat); const v = p?.[key[s]]; return v == null ? null : num(v); }}
            />
          </ReportChartBlock>

          <div data-pdf-block className="space-y-2">
            <h3 className="text-sm font-bold text-[#1f3864]">Survey Questions by PO</h3>
            <table className="w-full border-collapse text-[11.5px]">
              <thead>
                <tr className="bg-slate-300">
                  <th className={`${th} w-14`}>PO</th>
                  <th className={`${th} w-20`}>Survey</th>
                  <th className={`${th} w-10 text-center`}>Q</th>
                  <th className={th}>Question</th>
                  <th className={`${th} w-20 text-center`}>Responses</th>
                  <th className={`${th} w-20 text-center`}>Rated 3+ %</th>
                </tr>
              </thead>
              <tbody>
                {withSurvey.flatMap(po => [...(po.questions || [])]
                  .sort((a: any, b: any) => (a.formType === b.formType ? a.questionNo - b.questionNo : a.formType === 'alumni' ? -1 : 1))
                  .map((q: any, i: number, all: any[]) => (
                    <tr key={`${po.id}-${q.formType}-${q.questionNo}`}>
                      {i === 0 && <td className={`${td} font-semibold align-top`} rowSpan={all.length}>{po.id}</td>}
                      <td className={td}>{SURVEY_NAMES[q.formType] || q.formType}</td>
                      <td className={`${td} text-center`}>{q.questionNo}</td>
                      <td className={td}>{q.text}</td>
                      <td className={`${td} text-center`}>{q.responses}</td>
                      <td className={`${td} text-center font-semibold ${num(q.percent) < threshold ? 'text-red-700' : ''}`}>{pct1(q.percent)}</td>
                    </tr>
                  )))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </ReportDocument>
  );
}

/* ──────────────────────── Cohort Level PO Attainment ──────────────────────── */

export function CohortLevelPoReport({ data, ctx, threshold }: { data: any; ctx: ReportContext; threshold: number }) {
  const pos: any[] = [...(data.pos || [])].sort((a, b) => lastNum(a.id) - lastNum(b.id));
  const batches: string[] = data.graduatedBatches || [];
  const years: number[] = data.graduationYears || [];
  const counts = data.responseCounts || {};
  const shown = (v: any) => (v == null ? '—' : pct1(v));
  const directWeight = num(data.directWeight);
  const indirectWeight = num(data.indirectWeight);
  const noSurveys = !pos.some(p => p.indirect != null);
  const surveyYears: number[] = data.surveyGraduationYears || [];
  const usesLatest = data.surveySource === 'latest';
  const surveyGraduates = surveyYears.length ? `Graduates of ${surveyYears.join(', ')}${usesLatest ? ' (latest surveys)' : ''}` : 'None uploaded';
  const fileBase = `Cohort_Level_PO_${data.programCode || data.programId || ''}`;
  const SERIES = ['Direct', 'Indirect', 'Combined'];
  const key: Record<string, string> = { Direct: 'direct', Indirect: 'indirect', Combined: 'combined' };

  return (
    <ReportDocument
      title="Cohort Level PO Attainment"
      subtitle={`${data.departmentName || ''}${data.programCode ? ` (${data.programCode})` : ''}`}
      fileBase={fileBase}
      kpi={threshold.toFixed(1)}
      canExport={batches.length > 0}
      info={[
        ['Programme', `${data.programName}${data.programCode ? ` (${data.programCode})` : ''}`],
        ['Graduated Batches', batches.join(', ') || 'None yet'],
        ['Students', data.studentCount ?? 0],
        ['Graduation Years', years.join(', ') || '—'],
        ['Survey Responses', `Alumni ${counts.alumni ?? 0}, Employer ${counts.employer ?? 0}`],
        ['Surveys From', surveyGraduates],
        ['Weights', `${directWeight}% direct, ${indirectWeight}% indirect`],
      ]}
      notes={[
        `Direct: the average of the graduated students' direct GA results for the GAs mapped to the PO (GAs with no assessed course are left out).`,
        `Indirect: the alumni and employer surveys, the percentage of responses rated 3 or above. Met at ${threshold}% or above. ${usesLatest
          ? `Alumni and employers are surveyed a year or more after graduation, so graduates of ${years.join(', ')} have no surveys yet; the latest surveys, of graduates of ${surveyYears.join(', ')}, are used until theirs are uploaded.`
          : `The surveys are those of graduates of ${surveyYears.join(', ') || years.join(', ') || 'the years these batches graduated'}.`}`,
        `Combined: ${directWeight}% direct + ${indirectWeight}% indirect, attained at ${threshold}% or above. The weights are the department's, set under Cohort Level GA Attainment.`,
      ]}
    >
      {batches.length === 0 ? <p className="text-sm text-red-600 font-bold text-center py-6">No batch of this programme has graduated yet. A batch graduates when all its 8th semester courses are finalized.</p> : (
        <>
          {noSurveys && indirectWeight > 0 && (
            <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3 print:hidden">
              No alumni or employer survey responses have been uploaded for this programme, so the combined result is not available. Upload them under Surveys.
            </p>
          )}
          {usesLatest && !noSurveys && (
            <p className="text-xs text-sky-900 bg-sky-50 border border-sky-200 rounded-lg px-3 py-2 mb-3 print:hidden">
              Graduates of {years.join(', ')} have not been surveyed yet (alumni and employers are surveyed a year or more after graduation), so the indirect result uses the latest surveys: graduates of {surveyYears.join(', ')}. It switches to this cohort's own surveys once they are uploaded.
            </p>
          )}
          <table className="w-full border-collapse text-[11.5px]">
            <thead>
              <tr className="bg-slate-300">
                <th className={`${th} w-12`}>PO</th>
                <th className={th}>Description</th>
                <th className={`${th} w-40`}>Contributing GAs</th>
                <th className={`${th} w-14 text-center`}>Direct %</th>
                <th className={`${th} w-14 text-center`}>Direct KPI</th>
                <th className={`${th} w-14 text-center`}>Alumni %</th>
                <th className={`${th} w-16 text-center`}>Employer %</th>
                <th className={`${th} w-14 text-center`}>Indirect %</th>
                <th className={`${th} w-16 text-center`}>Indirect KPI</th>
                <th className={`${th} w-16 text-center`}>Combined %</th>
                <th className={`${th} w-24 text-center`}>Status</th>
              </tr>
            </thead>
            <tbody>
              {pos.map(po => (
                <tr key={po.id} className="align-top">
                  <td className={`${td} font-semibold`}>{po.id}</td>
                  <td className={td}>{po.text}</td>
                  <td className={td}>{(po.contributingGAs || []).length
                    ? (po.contributingGAs || []).map((g: any) => `${ctx.gaLabel(g.gaId)} (${g.direct == null ? '—' : `${num(g.direct).toFixed(0)}%`})`).join(', ') : '—'}</td>
                  <td className={`${td} text-center`}>{shown(po.direct)}</td>
                  <td className={`${td} text-center ${po.direct == null ? '' : statusCls(po.directMet)}`}>{po.direct == null ? '—' : po.directMet ? 'Met' : 'Not Met'}</td>
                  <td className={`${td} text-center`}>{shown(po.alumni)}</td>
                  <td className={`${td} text-center`}>{shown(po.employer)}</td>
                  <td className={`${td} text-center`}>{shown(po.indirect)}</td>
                  <td className={`${td} text-center ${po.indirect == null ? '' : statusCls(po.indirectMet)}`}>{po.indirect == null ? '—' : po.indirectMet ? 'Met' : 'Not Met'}</td>
                  <td className={`${td} text-center font-bold`}>{shown(po.combined)}</td>
                  <td className={`${td} text-center ${po.combined == null ? 'text-slate-500' : statusCls(po.attained)}`}>{po.combined == null ? (po.direct == null ? 'No direct data' : 'No survey data') : po.attained ? 'Attained' : 'Not Attained'}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <ReportChartBlock title="Direct, Indirect and Combined by PO" subtitle={`${data.programName} — graduated batches ${batches.join(', ')}`} fileBase={fileBase}>
            <ReportGroupedBarChart
              categories={pos.map(p => String(p.id))}
              series={SERIES}
              threshold={threshold}
              value={(cat, s) => { const p = pos.find(x => String(x.id) === cat); const v = p?.[key[s]]; return v == null ? null : num(v); }}
            />
          </ReportChartBlock>
        </>
      )}
    </ReportDocument>
  );
}

/* ───────────────────────────── At-Risk Students ───────────────────────────── */

export function AtRiskReport({ data, ctx, threshold }: { data: any; ctx: ReportContext; threshold: number }) {
  const students: any[] = [...(data.students || [])].sort((a, b) => (b.failedCLOs || []).length - (a.failedCLOs || []).length || String(a.regNo).localeCompare(String(b.regNo)));
  const perCourse: Record<string, number> = {};
  students.forEach(st => Array.from(new Set<string>((st.failedCLOs || []).map((f: any) => String(f.courseCode)))).forEach(code => { perCourse[code] = (perCourse[code] || 0) + 1; }));
  const courseRows = Object.entries(perCourse).sort((a, b) => b[1] - a[1]);
  const fileBase = `At_Risk_Students_${ctx.programCode || data.programId || ''}_${data.semester || 'all'}`;

  return (
    <ReportDocument
      title="At-Risk Students Report"
      subtitle={subtitleOf(ctx)}
      fileBase={fileBase}
      kpi={threshold.toFixed(1)}
      canExport={students.length > 0}
      info={[
        ['Programme', progLabel(ctx, data.programId)],
        ['Semester', data.semester && data.semester !== 'all' ? `${data.semester} Semester` : 'All Semesters'],
        ['At-Risk Students', data.atRiskCount ?? students.length],
        ['Courses Affected', courseRows.length],
      ]}
      notes={[`A student is at risk when they score below ${threshold}% on two or more CLOs. Students are listed by number of failed CLOs.`]}
    >
      {students.length === 0 ? <p className="text-sm text-green-700 font-bold text-center py-6">No at-risk students for the selected filters.</p> : (
        <>
          <table className="w-full border-collapse text-[11.5px]">
            <thead>
              <tr className="bg-slate-300">
                <th className={`${th} w-10 text-center`}>#</th>
                <th className={`${th} w-32`}>Reg No</th>
                <th className={`${th} w-40`}>Name</th>
                <th className={`${th} w-20 text-center`}>Failed CLOs</th>
                <th className={th}>Failed CLO Details</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s, i) => {
                const f: any[] = s.failedCLOs || [];
                return (
                  <tr key={s.regNo} className="align-top">
                    <td className={`${td} text-center`}>{i + 1}</td>
                    <td className={td}>{s.regNo}</td>
                    <td className={`${td} uppercase`}>{s.name}</td>
                    <td className={`${td} text-center font-bold text-red-700`}>{f.length}</td>
                    <td className={td}>{f.map(x => `${x.courseCode} ${x.cloCode} (${num(x.attainment).toFixed(0)}%)`).join(', ') || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <ReportChartBlock title="At-Risk Students per Course" subtitle="Students with at least one failed CLO in each course" fileBase={fileBase}>
            <ReportBarChart percent={false} yLabel="Students" items={courseRows.map(([code, n]) => ({ label: code, value: n, color: RC.bad }))} />
          </ReportChartBlock>
        </>
      )}
    </ReportDocument>
  );
}

/* ─────────────────────────── Curriculum Gap Analysis ─────────────────────────── */

export function GapAnalysisReport({ data, ctx }: { data: any; ctx: ReportContext }) {
  const atts: any[] = [...(data.attributes || [])].sort((a, b) => lastNum(a.gaId) - lastNum(b.gaId));
  const kind = (st: string) => (st === 'No Coverage' ? 'none' : (st === 'Partial Coverage' || st === 'Mapped but No CLOs' || st === 'Low Attainment') ? 'partial' : 'ok');
  const colorOf = (st: string) => ({ none: RC.bad, partial: RC.warning, ok: RC.good } as Record<string, string>)[kind(st)];
  const clsOf = (st: string) => `font-semibold ${({ none: 'text-red-700', partial: 'text-amber-700', ok: 'text-green-700' } as Record<string, string>)[kind(st)]}`;
  const fileBase = `Curriculum_Gap_Analysis_${ctx.programCode || data.programId || ''}`;

  return (
    <ReportDocument
      title="Curriculum Gap Analysis"
      subtitle={subtitleOf(ctx)}
      fileBase={fileBase}
      canExport={atts.length > 0}
      info={[
        ['Programme', data.programName ? `${data.programName}${ctx.programCode ? ` (${ctx.programCode})` : ''}` : progLabel(ctx, data.programId)],
        ['Total GAs', data.totalGAs ?? atts.length],
        ['Covered', atts.filter(g => kind(g.status) === 'ok').length],
        ['Critical Gaps', data.criticalGaps ?? atts.filter(g => kind(g.status) === 'none').length],
      ]}
      notes={['Shows how well each GA is covered by the curriculum: number of courses mapped to it, CLOs assessing it, and its direct attainment. "No Coverage" GAs need courses mapped to them.']}
    >
      {atts.length === 0 ? <p className="text-sm text-red-600 font-bold text-center py-6">No graduate attributes defined.</p> : (
        <>
          <table className="w-full border-collapse text-[11.5px]">
            <thead>
              <tr className="bg-slate-300">
                <th className={`${th} w-16`}>GA</th>
                <th className={th}>Name</th>
                <th className={`${th} w-24 text-center`}>Mapped Courses</th>
                <th className={`${th} w-24 text-center`}>Active CLOs</th>
                <th className={`${th} w-24 text-center`}>Direct Attainment %</th>
                <th className={`${th} w-32 text-center`}>Status</th>
              </tr>
            </thead>
            <tbody>
              {atts.map(g => (
                <tr key={g.gaId}>
                  <td className={`${td} font-semibold`}>{ctx.gaLabel(g.gaId)}</td>
                  <td className={td}>{g.gaName}</td>
                  <td className={`${td} text-center`}>{g.mappedCoursesCount ?? 0}</td>
                  <td className={`${td} text-center`}>{g.activeCLOsCount ?? 0}</td>
                  <td className={`${td} text-center`}>{g.avgAttainment != null ? pct1(g.avgAttainment) : '—'}</td>
                  <td className={`${td} text-center ${clsOf(g.status)}`}>{g.status}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <ReportChartBlock title="Course Coverage by GA" subtitle="Number of courses mapped to each GA; colour shows coverage status" fileBase={fileBase}>
            <ReportBarChart
              percent={false}
              yLabel="Courses"
              legend={[{ color: RC.good, label: 'Covered' }, { color: RC.warning, label: 'Partial / Low' }, { color: RC.bad, label: 'No Coverage' }]}
              items={atts.map(g => ({ label: ctx.gaLabel(g.gaId), value: num(g.mappedCoursesCount), color: colorOf(g.status), title: `${ctx.gaLabel(g.gaId)} — ${g.gaName}: ${g.status}` }))}
            />
          </ReportChartBlock>
        </>
      )}
    </ReportDocument>
  );
}

/* ─────────────────────── Direct Assessment of GA by Course ─────────────────── */

export function GaCourseReport({ data, ctx, offeringIdx, onOfferingChange }: {
  data: any; ctx: ReportContext; offeringIdx: number; onOfferingChange: (idx: number) => void;
}) {
  const offerings: any[] = data.offerings || [];
  if (offerings.length === 0) {
    return <p className="text-xs text-slate-500">No students are enrolled in {data.courseCode} yet.</p>;
  }

  const activeIdx = Math.min(offeringIdx, offerings.length - 1);
  const offering = offerings[activeIdx];
  const gas: any[] = offering.gas || [];
  const assessed = gas.filter(g => g.questionCount > 0);
  const students: any[] = offering.students || [];
  const threshold = num(data.gaAttainmentThreshold ?? 50);
  const questionThreshold = num(data.questionPassThreshold ?? 50);
  const classAttains = (g: any) => num(g.percentStudentsAttained) >= threshold;
  const attainedCount = assessed.filter(classAttains).length;
  const term = termLabel(offering.academicYear) || '—';
  const fileBase = `GA_by_Course_${data.courseCode || ''}_${offering.academicYear || ''}`;

  const notes: string[] = [
    `A student passes a question at ${questionThreshold}% of its marks and attains a GA by passing at least ${threshold}% of the questions mapped to it through their CLOs. A GA is attained for the course when at least ${threshold}% of the class attains it.`,
    'Student figures are the percentage of the GA\'s questions passed. Shaded cells are not attained.',
  ];
  if (offering.unmappedQuestionCount > 0) {
    notes.push(`${offering.unmappedQuestionCount} of ${offering.questionCount} graded questions are mapped to a CLO that has no GA (or to no CLO), so they are not counted in any GA.`);
  }

  return (
    <div className="space-y-4">
      {offerings.length > 1 && (
        <div className="flex flex-wrap gap-1.5 print:hidden">
          {offerings.map((o, i) => (
            <button
              key={o.id}
              type="button"
              aria-pressed={i === activeIdx}
              onClick={() => onOfferingChange(i)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${i === activeIdx ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300'}`}
            >
              {termLabel(o.academicYear) || 'No term'} · {o.instructor}{o.status === 'closed' ? ' (closed)' : ''}
            </button>
          ))}
        </div>
      )}

      <ReportDocument
        title="Direct Assessment of GA by Course"
        subtitle={subtitleOf(ctx)}
        fileBase={fileBase}
        kpi={threshold.toFixed(1)}
        canExport={assessed.length > 0}
        info={[
          ['Programme', progLabel(ctx, data.programId)],
          ['Course', `${data.courseCode} — ${data.courseTitle}`],
          ['Term', term],
          ['Instructor', offering.instructor],
          ['Students', offering.studentCount],
          ['Graded Questions', offering.questionCount],
          ['GAs Attained', `${attainedCount} / ${assessed.length}`],
          ['Course Status', offering.status === 'closed' ? 'Closed' : 'Active'],
        ]}
        notes={notes}
      >
        {assessed.length === 0 ? <p className="text-sm text-red-600 font-bold text-center py-6">No questions of this course are mapped to a GA yet.</p> : (
          <>
            <table className="w-full border-collapse text-[11.5px]">
              <thead>
                <tr className="bg-slate-300">
                  <th className={`${th} w-14`}>GA</th>
                  <th className={th}>Title</th>
                  <th className={`${th} w-28 !text-center`}>CLOs</th>
                  <th className={`${th} w-20 !text-center`}>Questions</th>
                  <th className={`${th} w-20 !text-center`}>Students Attained</th>
                  <th className={`${th} w-20 !text-center`}>% Attained</th>
                  <th className={`${th} w-24 !text-center`}>Status</th>
                </tr>
              </thead>
              <tbody>
                {gas.map(g => {
                  const hasQuestions = g.questionCount > 0;
                  return (
                    <tr key={g.id}>
                      <td className={`${td} font-semibold`}>{ctx.gaLabel(g.id)}</td>
                      <td className={td}>{g.title}</td>
                      <td className={`${td} text-center`}>{(g.clos || []).join(', ') || '—'}</td>
                      <td className={`${td} text-center`}>{g.questionCount}</td>
                      <td className={`${td} text-center`}>{hasQuestions ? `${g.studentsAttained} / ${g.studentCount}` : '—'}</td>
                      <td className={`${td} text-center font-bold`}>{hasQuestions ? pct1(g.percentStudentsAttained) : '—'}</td>
                      <td className={`${td} text-center ${hasQuestions ? statusCls(classAttains(g)) : 'text-slate-500'}`}>
                        {hasQuestions ? (classAttains(g) ? 'Attained' : 'Not Attained') : 'No Questions'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <h3 className="text-base font-bold pt-2">Student-wise Direct Assessment of GA</h3>
            <table className="w-full border-collapse text-[11.5px]">
              <thead>
                <tr className="bg-slate-300">
                  <th className={`${th} w-10 !text-center`}>S.No</th>
                  <th className={`${th} w-36`}>Reg No</th>
                  <th className={th}>Student Name</th>
                  {assessed.map(g => <th key={g.id} className={`${th} w-16 !text-center`}>{ctx.gaLabel(g.id)}</th>)}
                  <th className={`${th} w-20 !text-center`}>GAs Attained</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s, i) => (
                  <tr key={s.regNo}>
                    <td className={`${td} text-center`}>{i + 1}</td>
                    <td className={td}>{s.regNo}</td>
                    <td className={td}>{s.name}</td>
                    {assessed.map(g => {
                      const result = s.gas?.[g.id];
                      return (
                        <td
                          key={g.id}
                          title={result ? `${result.passed} of ${result.total} questions passed` : undefined}
                          className={`${td} text-center ${result && !result.attained ? 'bg-slate-200' : ''}`}
                        >
                          {result ? pct1(result.percent) : '—'}
                        </td>
                      );
                    })}
                    <td className={`${td} text-center font-semibold`}>{assessed.filter(g => s.gas?.[g.id]?.attained).length} / {assessed.length}</td>
                  </tr>
                ))}
                <tr className="bg-slate-100 font-bold">
                  <td className={td} colSpan={3}>Students Attained (out of {offering.studentCount})</td>
                  {assessed.map(g => <td key={g.id} className={`${td} text-center`}>{g.studentsAttained}</td>)}
                  <td className={td}></td>
                </tr>
              </tbody>
            </table>

            <ReportChartBlock
              title="Students Attaining Each GA"
              subtitle={`${data.courseCode} — ${data.courseTitle}, ${term}: percentage of the class attaining each GA, against the ${threshold}% KPI`}
              fileBase={fileBase}
            >
              <ReportBarChart
                threshold={threshold}
                yLabel="Students Attained (%)"
                legend={[{ color: RC.good, label: 'Attained' }, { color: RC.bad, label: 'Not Attained' }]}
                items={assessed.map(g => ({
                  label: ctx.gaLabel(g.id),
                  value: num(g.percentStudentsAttained),
                  color: classAttains(g) ? RC.good : RC.bad,
                  title: `${ctx.gaLabel(g.id)} — ${g.title}: ${g.studentsAttained} of ${g.studentCount} students`,
                }))}
              />
            </ReportChartBlock>
          </>
        )}
      </ReportDocument>
    </div>
  );
}
