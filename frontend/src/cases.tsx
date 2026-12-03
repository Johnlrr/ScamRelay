import { caseImage, chatForNote } from './demo-mocks';
import { chatArtifact } from './scenario-artifact';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { dateTime, messageOf, money } from './api';
import { caseStatusLabels, classificationLabels, noveltyLabels, type CaseDetail, type CaseSummary, type CaseDecision, type CaseStatus, type Classification } from './case-types';
import { useAgentApi } from './role-switch';
import { AgentTrace } from './agent-trace';
import { RegressionHero } from './regression-hero';
import { Accordion } from './accordion';
import { ErrorNotice, Notice, useWorkBlock, useWorkspace } from './workspace';
import { recordDefenseApproval } from './transfer-learning';

const text = (value: unknown) => typeof value === 'string' || typeof value === 'number' ? String(value) : '';
export function CasesPage({ pending = false }: { pending?: boolean } = {}) {
  const api = useAgentApi();
  const { revision } = useWorkspace();
  const [rows, setRows] = useState<CaseSummary[] | null>(null);
  const [classification, setClassification] = useState<Classification | ''>('');
  const [status, setStatus] = useState<CaseStatus | ''>(pending ? 'NEEDS_REVIEW' : '');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true; setRows(null); setError('');
    void api.listCases(classification, status).then(value => { if (active) setRows(value); }).catch(cause => { if (active) setError(messageOf(cause)); });
    return () => { active = false; };
  }, [classification, status, revision, retry]);
  return <section className="task-page cases-page stack">
    {pending ? <div className="page-intro"><h1 tabIndex={-1}>Chờ duyệt</h1><p>Tác tử đã điều tra và đề xuất xong. Các hồ sơ dưới đây dừng lại chờ chuyên viên quyết định: duyệt, sửa luật, từ chối hoặc yêu cầu thêm thông tin. Không luật nào được kích hoạt khi chưa có người duyệt.</p></div>
      : <div className="page-intro"><h1 tabIndex={-1}>Hồ sơ điều tra</h1><p>Báo cáo được xem xét, kiểm chứng và chờ quyết định của chuyên viên.</p></div>}
    <div className="case-filters"><div className="scenario-groups" aria-label="Lọc phân loại">
      <button type="button" aria-pressed={!classification} onClick={() => setClassification('')}>Tất cả</button>
      {Object.entries(classificationLabels).map(([key, label]) => <button type="button" key={key} aria-pressed={classification === key} onClick={() => setClassification(key as Classification)}>{label}</button>)}
    </div><label>Trạng thái<select value={status} onChange={event => setStatus(event.target.value as CaseStatus | '')}><option value="">Tất cả trạng thái</option>{Object.entries(caseStatusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label></div>
    <ErrorNotice error={error} />{error && <button className="button secondary self-start" type="button" onClick={() => setRetry(value => value + 1)}>Tải lại hồ sơ</button>}
    {!rows && !error && <p role="status">Đang tải hồ sơ…</p>}
    {rows?.length === 0 && <p className="muted">Chưa có hồ sơ phù hợp với bộ lọc.</p>}
    {rows && <div className="case-table" role="table" aria-label="Danh sách hồ sơ"><div role="row" className="case-table-head"><span role="columnheader">Hồ sơ</span><span role="columnheader">Phân loại</span><span role="columnheader">Số tiền</span><span role="columnheader">Trạng thái</span></div>
      {rows.map(row => <div role="row" className="case-table-row" key={row.case_id}>
        <div role="cell"><Link className="case-title-link" to={'/ops/cases/' + encodeURIComponent(row.case_id)}>{row.title_vi}</Link><small>{row.case_id} · {dateTime(row.created_at)}{row.is_seed && <span className="simulation-chip">Mô phỏng</span>}</small></div>
        <div role="cell">{row.classification ? classificationLabels[row.classification] : 'Đang điều tra'}</div>
        <div role="cell" className="financial-value">{row.amount_vnd == null ? '—' : money(row.amount_vnd)}</div>
        <div role="cell"><span className="case-state">{caseStatusLabels[row.status]}</span></div>
      </div>)}
    </div>}
    <Link className="button secondary self-start" to="/ops">Quản lý luật phòng vệ</Link>
  </section>;
}

export function CasePage() {
  const { id = '' } = useParams();
  const api = useAgentApi();
  const navigate = useNavigate();
  const { revision, workBlock, session } = useWorkspace();
  const [record, setRecord] = useState<CaseDetail | null>(null);
  const [error, setError] = useState('');
  const [decisionError, setDecisionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const [timedOut, setTimedOut] = useState(false);
  const [stage, setStage] = useState<'ASK_ONLY' | 'ENFORCE_HOLD'>('ASK_ONLY');
  const [applyFix, setApplyFix] = useState(true);
  const [ttl, setTtl] = useState('24');
  const [override, setOverride] = useState('');
  const [note, setNote] = useState('');
  const [target, setTarget] = useState('');
  const locking = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useWorkBlock(busy);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [record?.case_id]);
  useEffect(() => {
    if (record?.status === 'APPROVED' && session) recordDefenseApproval(session.workspace_id + ':' + revision, record.case_id, record.proposal?.rule_id ?? null, record.proposal?.action);
  }, [record?.status, record?.case_id, record?.proposal?.rule_id, session?.workspace_id, revision]);
  useEffect(() => { if (target && !busy && !workBlock) navigate(target); }, [target, busy, workBlock, navigate]);
  useEffect(() => {
    let active = true, timer: ReturnType<typeof setTimeout> | undefined;
    const started = Date.now(); setRecord(null); setError(''); setTimedOut(false); setStage('ASK_ONLY'); setApplyFix(true); setDecisionError(''); setOverride('');
    async function poll() {
      try {
        const value = await api.getCase(id); if (!active) return; setRecord(value); setError('');
        if (value.run?.status === 'RUNNING') {
          if (Date.now() - started >= 90000) setTimedOut(true); else timer = setTimeout(() => void poll(), 2000);
        }
      } catch (cause) { if (active) setError(messageOf(cause)); }
    }
    void poll(); return () => { active = false; if (timer) clearTimeout(timer); };
  }, [id, revision, retry]);
  async function decide(action: CaseDecision['action']) {
    if (!record || locking.current) return;
    locking.current = true; setBusy(true); setDecisionError('');
    try {
      const result = await api.decideCase(id, { action, stage, apply_fix: false, ttl_hours: Number(ttl), ...(action === 'APPROVE' ? { stage, apply_fix: Boolean(record.proposal?.fix_applied && applyFix), ttl_hours: Number(ttl), override_reason: override.trim() || null } : {}), note_vi: note.trim() });
      setRecord(result);
      if (action === 'APPROVE' && result.status === 'APPROVED' && session) recordDefenseApproval(session.workspace_id + ':' + revision, id, result.proposal?.rule_id ?? null, result.proposal?.action);
      if (action === 'REVISE' && record.proposal?.rule_id) setTarget('/ops?rule=' + encodeURIComponent(record.proposal.rule_id));
    } catch (cause) { setDecisionError(messageOf(cause)); }
    finally { locking.current = false; setBusy(false); }
  }
  const proposal = record?.proposal;
  const regression = proposal?.fix_applied && applyFix ? proposal.regression : proposal?.regression_before ?? proposal?.regression;
  const actionable = record?.status === 'NEEDS_REVIEW' && record.run?.status !== 'RUNNING';
  const reuse = proposal?.action === 'REUSE';
  return <section className="task-page case-page stack">
    <Link className="button quiet compact self-start" to="/ops/cases">← Hồ sơ điều tra</Link>
    <ErrorNotice error={error} />
    {(!record || error || timedOut) && <button className="button secondary self-start" type="button" onClick={() => setRetry(value => value + 1)}>Tải lại hồ sơ</button>}
    {!record && !error && <p role="status">Đang mở hồ sơ…</p>}
    {record && <>
      <header className="case-intro"><p className="muted">{record.case_id} · {dateTime(record.created_at)}{record.is_seed && <span className="simulation-chip">Mô phỏng</span>}</p><h1 ref={heading} tabIndex={-1}>{record.title_vi}</h1>
        <div className="case-labels"><span>{record.classification ? classificationLabels[record.classification] : 'Đang điều tra'}</span>{record.novelty && <span>{noveltyLabels[record.novelty]}</span>}<span>{caseStatusLabels[record.status]}</span></div>
      </header>
      <div className="case-detail-layout"><div className="case-evidence stack">
        <section className="case-section stack"><h2>Bằng chứng gốc</h2><blockquote className="case-quote">{text(record.evidence.text_masked) || 'Chưa có nội dung bằng chữ.'}</blockquote><CaseChatImage caseId={record.case_id} note={text(record.evidence.transfer_note)} />
          <dl className="case-facts">{['transfer_note','amount_vnd','to_account_id'].map(key => { const value = record.evidence[key]; return value == null || value === '' ? null : <div key={key}><dt>{key === 'transfer_note' ? 'Nội dung chuyển khoản' : key === 'amount_vnd' ? 'Số tiền' : 'Người nhận'}</dt><dd>{key === 'amount_vnd' && typeof value === 'number' ? money(value) : text(value)}</dd></div>; })}</dl>
        </section>
        <section className="case-section stack"><h2>Nhận định và căn cứ</h2><p>{record.explanation_vi || 'Đang tổng hợp căn cứ.'}</p>
          {record.missing_info_vi.length > 0 && <Accordion title="Thông tin còn thiếu" open><ul>{record.missing_info_vi.map((item, index) => <li key={index}>{item}</li>)}</ul></Accordion>}
          {record.analysis && <Accordion title="Phân tích từ nội dung báo cáo"><p>{record.analysis.tactic_summary_vi}</p></Accordion>}
        </section>
        {record.related.length > 0 && <section className="case-section stack"><h2>Vụ và luật liên quan</h2><ul className="related-list clean-list">{record.related.map(item => <li key={item.kind + item.id}>{item.kind === 'RULE' ? <Link className="button quiet" to={'/ops?rule=' + encodeURIComponent(item.id)}>{item.title_vi}</Link> : <p>{item.title_vi}</p>}<small>{item.method === 'EMBEDDING' ? 'Tương đồng ngữ nghĩa' : item.method === 'TRIGRAM' ? 'Tương đồng văn bản' : 'Cùng nhóm thủ đoạn'} · {Math.round(item.score * 100)}%</small></li>)}</ul></section>}
        {!(record.is_seed && !record.run) && <AgentTrace run={record.run} timedOut={timedOut} />}
      </div><div className="case-defense stack">
        <section className="case-section stack"><h2>Đề xuất phòng vệ</h2><p>{proposal?.reason_vi || 'Chưa có đề xuất phòng vệ. Xem căn cứ hoặc chờ lượt điều tra hoàn tất.'}</p>
          {proposal && <p className="muted">{({ REUSE: 'Dùng lại luật đang có', UPDATE: 'Cập nhật luật liên quan', NEW_RULE: 'Tạo luật phòng vệ', NONE: 'Chưa đề xuất luật' })[proposal.action]}</p>}
          {proposal?.fix_applied && <><label className="check"><input type="checkbox" checked={applyFix} disabled={busy || !actionable} onChange={event => setApplyFix(event.target.checked)} /> Áp phương án sửa đề xuất trước khi duyệt</label><p className="muted">Tác tử chỉ đề xuất; phương án được áp khi bạn duyệt.</p><p>{proposal.fix_applied.title_vi}</p></>}
        </section>
        {proposal && <div className="ops-workbench case-regression"><RegressionHero regression={regression} previousRegression={proposal.fix_applied && applyFix ? proposal.regression_before : null} approvalHint="Kết quả kiểm thử là căn cứ để chuyên viên xem xét." /></div>}
        <section className="case-decision stack" aria-labelledby="case-decision-title"><h2 id="case-decision-title">Quyết định của chuyên viên</h2>
          {reuse && <p>Phương án dùng lại luật đang có. Duyệt này xác nhận xử lý hồ sơ; không thay đổi giai đoạn hay thời hạn của luật.</p>}
          {!reuse && <><fieldset disabled={busy || !actionable} className="stack"><legend className="sr-only">Giai đoạn duyệt</legend>
            <label className="check"><input type="radio" name="case-stage" checked={stage === 'ASK_ONLY'} onChange={() => setStage('ASK_ONLY')} /> Hỏi mục đích</label>
            <label className="check"><input type="radio" name="case-stage" checked={stage === 'ENFORCE_HOLD'} onChange={() => setStage('ENFORCE_HOLD')} /> Giữ khi khớp thủ đoạn</label>
          </fieldset>
          <p className="muted">Giữ khi khớp thủ đoạn cần ít nhất 2 báo cáo độc lập cùng thủ đoạn và đủ điều kiện nâng giai đoạn.</p>
          <label>Thời hạn (giờ)<input type="number" min={1} max={72} value={ttl} disabled={busy || !actionable} onChange={event => setTtl(event.target.value)} /></label>
          </>}
          {(regression?.benign_flagged ?? 0) > 0 && <label>Lý do ghi đè khớp nhầm<textarea rows={2} value={override} disabled={busy || !actionable} onChange={event => setOverride(event.target.value)} /></label>}
          <label>Ghi chú quyết định (tùy chọn)<textarea rows={2} maxLength={2000} value={note} disabled={busy || !actionable} onChange={event => setNote(event.target.value)} /></label>
          <ErrorNotice error={decisionError} />
          <button className="button primary" type="button" disabled={busy || !actionable || !proposal || !ttl || Number(ttl) < 1 || Number(ttl) > 72} onClick={() => void decide('APPROVE')}>{busy ? 'Đang gửi quyết định…' : 'Duyệt'}</button>
          <div className="case-secondary-actions"><button className="button secondary" type="button" disabled={busy || !actionable || !proposal?.rule_id} onClick={() => void decide('REVISE')}>Sửa luật</button><button className="button quiet" type="button" disabled={busy || !actionable} onClick={() => void decide('REJECT')}>Từ chối</button><button className="button quiet" type="button" disabled={busy || !actionable} onClick={() => void decide('REQUEST_INFO')}>Yêu cầu thêm thông tin</button></div>
          {!actionable && <Notice>{record.run?.status === 'RUNNING' ? 'Đang chờ kết quả điều tra.' : 'Hồ sơ hiện không ở trạng thái chờ duyệt.'}</Notice>}
        </section>
      </div></div>
      {record.decisions.length > 0 && <Accordion title="Lịch sử quyết định"><ul className="clean-list">{record.decisions.map((item, index) => <li key={index}><strong>{({ APPROVE:'Duyệt', REJECT:'Từ chối', REQUEST_INFO:'Yêu cầu thêm', REVISE:'Sửa luật' } as Record<string,string>)[text(item.action)] || text(item.action)}</strong> · {text(item.by)}<p>{text(item.note_vi)}</p>{text(item.at) && <small>{dateTime(text(item.at))}</small>}</li>)}</ul></Accordion>}
    </>}
  </section>;
}

function CaseChatImage({ caseId, note }: { caseId: string; note?: string | null }) {
  const own = caseImage(caseId);
  const chat = own ? null : chatForNote(note);
  if (!own && !chat) return null;
  return <figure className="case-chat-image"><img src={'data:image/jpeg;base64,' + (own ?? chatArtifact(chat!))} alt="Ảnh chụp đoạn chat kèm hồ sơ" />
    <figcaption>{own ? 'Ảnh người báo cáo gửi kèm.' : 'Ảnh chat mô phỏng của tình huống có cùng nội dung chuyển khoản.'} <span className="simulation-chip">Mô phỏng</span></figcaption></figure>;
}
