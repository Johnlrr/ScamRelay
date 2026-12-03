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
      <section className="overview-queue stack"><div className="overview-section-heading"><h2>Cần xem xét</h2><Link className="button primary" to="/ops/review">Mở hàng chờ duyệt</Link></div>
        {pending.length ? <ul className="overview-pending clean-list">{pending.slice(0,4).map(row => <li key={row.case_id}><Link className="case-title-link" to={'/ops/cases/' + encodeURIComponent(row.case_id)}>{row.title_vi}</Link><p>{row.classification ? classificationLabels[row.classification] : 'Chưa có phân loại'}{row.is_seed && <span className="simulation-chip">Mô phỏng</span>}</p></li>)}</ul> : rows && <p>Không có hồ sơ chờ chuyên viên.</p>}
      </section>
      <section className="overview-breakdown stack"><h2>Phân loại hồ sơ</h2><dl className="overview-classifications">{Object.entries(classificationLabels).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{rows ? rows.filter(row => row.classification === key).length : '—'}</dd></div>)}</dl>
        <Accordion title="Chi tiết trạng thái"><dl className="overview-classifications">{Object.entries(caseStatusLabels).map(([key,label]) => <div key={key}><dt>{label}</dt><dd>{rows ? rows.filter(row => row.status === key).length : '—'}</dd></div>)}</dl></Accordion>
      </section>
    </div>
    <OverviewInsights />
    <Accordion title="Lượt chạy tác tử gần nhất" className="overview-recent">{runs.length ? <ul className="overview-runs clean-list">{runs.map(row => <li key={row.case_id}><Link className="case-title-link" to={'/ops/cases/' + encodeURIComponent(row.case_id)}>{row.title_vi}</Link><p>{row.run?.status === 'RUNNING' ? 'Đang chạy' : row.run?.status === 'DONE' ? 'Đã hoàn tất' : 'Cần xem xét'} · {row.run?.llm_calls} lần gọi mô hình · {row.run && dateTime(row.run.started_at)}</p></li>)}</ul> : <p>Chưa có lượt chạy thực tế. Hồ sơ mô phỏng không được tính.</p>}</Accordion>
  </section>;
}

// Số liệu xu hướng mô phỏng để dashboard demo có đủ ngữ cảnh. Không phải số đo thật.
const trend = [['T2', 4, 1], ['T3', 6, 2], ['T4', 5, 1], ['T5', 9, 3], ['T6', 7, 2], ['T7', 11, 4], ['CN', 8, 2]] as const;
const families = [['Mạo danh cơ quan thuế', 18], ['Đòi phí lấy lại tiền', 12], ['Việc làm online, nạp tiền làm nhiệm vụ', 9], ['Mạo danh cán bộ phường', 7], ['Hỗ trợ trợ cấp giả', 4]] as const;
function OverviewInsights() {
  const max = Math.max(...trend.map(([, total]) => total));
  const top = families[0][1];
  return <section className="overview-insights stack" aria-labelledby="insight-title">
    <div className="overview-section-heading"><h2 id="insight-title">Xu hướng 7 ngày</h2><span className="simulation-chip">Mô phỏng</span></div>
    <p className="muted">Số liệu mẫu để minh họa dashboard khi vận hành thật; không phải số đo của bản demo.</p>
    <div className="insight-grid">
      <figure className="insight-card"><figcaption>Báo cáo mỗi ngày · phần tô đậm là vụ dẫn tới luật mới</figcaption>
        <ol className="insight-bars clean-list">{trend.map(([day, total, rules]) => <li key={day} aria-label={day + ': ' + total + ' báo cáo, ' + rules + ' dẫn tới luật'}>
          <span className="insight-bar" style={{ height: (total / max) * 100 + '%' }}><span className="insight-bar-rule" style={{ height: (rules / total) * 100 + '%' }} /></span><span className="insight-value">{total}</span><span className="insight-day">{day}</span></li>)}</ol>
      </figure>
      <figure className="insight-card"><figcaption>Họ thủ đoạn được báo nhiều nhất</figcaption>
        <ol className="insight-families clean-list">{families.map(([name, count]) => <li key={name}><span>{name}</span><span className="insight-track"><span style={{ width: (count / top) * 100 + '%' }} /></span><strong>{count}</strong></li>)}</ol>
      </figure>
      <dl className="insight-card insight-kpis">
        <div><dt>Thời gian từ báo cáo đến luật được duyệt</dt><dd>~18 phút</dd></div>
        <div><dt>Giao dịch được hỏi lại nhờ luật mới</dt><dd>31</dd></div>
        <div><dt>Người dùng hủy sau khi được hỏi</dt><dd>22/31</dd></div>
      </dl>
    </div>
  </section>;
}
