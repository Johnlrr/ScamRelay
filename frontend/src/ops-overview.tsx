import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dateTime, messageOf, type Schema } from './api';
import { caseStatusLabels, classificationLabels, type CaseDetail, type CaseSummary } from './case-types';
import { useAgentApi } from './role-switch';
import { ErrorNotice, useWorkspace } from './workspace';
import { Accordion } from './accordion';

export function OpsOverview() {
  const api = useAgentApi();
  const { call, revision } = useWorkspace();
  const [rows, setRows] = useState<CaseSummary[] | null>(null);
  const [activeRules, setActiveRules] = useState<number | null>(null);
  const [runs, setRuns] = useState<CaseDetail[]>([]);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true; setRows(null); setActiveRules(null); setRuns([]); setError('');
    void (async () => {
      const [cases, rules] = await Promise.all([api.listCases(), call<Schema<'RuleSummary'>[]>('/v1/fraudops/rules')]);
      if (!active) return;
      setRows(cases); setActiveRules(rules.filter(rule => ['ASK_ONLY','ENFORCE_HOLD'].includes(rule.stage) && (rule.expires_at == null || Date.parse(rule.expires_at) > Date.now())).length);
      const details = await Promise.all(cases.filter(row => !row.is_seed).slice(0, 5).map(row => api.getCase(row.case_id)));
      if (active) setRuns(details.filter(row => row.run));
    })().catch(cause => { if (active) setError(messageOf(cause)); });
    return () => { active = false; };
  }, [revision, retry]);
  const pending = rows?.filter(row => row.status === 'NEEDS_REVIEW') ?? [];
  return <section className="task-page overview-page stack">
    <div className="overview-heading"><div className="page-intro"><h1 tabIndex={-1}>Tổng quan phòng vệ</h1><p>Hồ sơ cần xem xét và các luật đang bảo vệ giao dịch.</p></div><Link className="button secondary self-start" to="/ops">Quản lý luật</Link></div>
    <ErrorNotice error={error} />
    <dl className="overview-metrics">
      <div><dt>Chờ chuyên viên</dt><dd>{rows ? pending.length : '—'}</dd></div>
      <div><dt>Đang điều tra</dt><dd>{rows ? rows.filter(row => row.status === 'INVESTIGATING').length : '—'}</dd></div>
      <div><dt>Luật đang áp dụng</dt><dd>{activeRules ?? '—'}</dd></div>
    </dl>
    <div className="overview-scope"><p>Từ tối đa 100 hồ sơ gần nhất.</p><button className="button quiet compact" type="button" onClick={() => setRetry(value => value + 1)}>Làm mới</button></div>
    {!rows && !error && <p role="status">Đang tải hồ sơ…</p>}
    <div className="overview-body">
      <section className="overview-queue stack"><div className="overview-section-heading"><h2>Cần xem xét</h2><Link className="button primary" to="/ops/cases">Xem hồ sơ</Link></div>
        {pending.length ? <ul className="overview-pending clean-list">{pending.slice(0,4).map(row => <li key={row.case_id}><Link className="case-title-link" to={'/ops/cases/' + encodeURIComponent(row.case_id)}>{row.title_vi}</Link><p>{row.classification ? classificationLabels[row.classification] : 'Chưa có phân loại'}{row.is_seed && <span className="simulation-chip">Mô phỏng</span>}</p></li>)}</ul> : rows && <p>Không có hồ sơ chờ chuyên viên.</p>}
      </section>
      <section className="overview-breakdown stack"><h2>Phân loại hồ sơ</h2><dl className="overview-classifications">{Object.entries(classificationLabels).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{rows ? rows.filter(row => row.classification === key).length : '—'}</dd></div>)}</dl>
        <Accordion title="Chi tiết trạng thái"><dl className="overview-classifications">{Object.entries(caseStatusLabels).map(([key,label]) => <div key={key}><dt>{label}</dt><dd>{rows ? rows.filter(row => row.status === key).length : '—'}</dd></div>)}</dl></Accordion>
      </section>
    </div>
    <Accordion title="Lượt chạy tác tử gần nhất" className="overview-recent">{runs.length ? <ul className="overview-runs clean-list">{runs.map(row => <li key={row.case_id}><Link className="case-title-link" to={'/ops/cases/' + encodeURIComponent(row.case_id)}>{row.title_vi}</Link><p>{row.run?.status === 'RUNNING' ? 'Đang chạy' : row.run?.status === 'DONE' ? 'Đã hoàn tất' : 'Cần xem xét'} · {row.run?.llm_calls} lần gọi mô hình · {row.run && dateTime(row.run.started_at)}</p></li>)}</ul> : <p>Chưa có lượt chạy thực tế. Hồ sơ mô phỏng không được tính.</p>}</Accordion>
  </section>;
}
