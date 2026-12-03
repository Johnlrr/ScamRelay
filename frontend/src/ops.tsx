import { Accordion } from './accordion';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { abbreviations } from '../../backend/data/abbreviations.json';
import { Link, useSearchParams } from 'react-router-dom';
import { dateTime, messageOf, modeLabels, money, provenanceLabels, type Schema } from './api';
import { PurposeChoices } from './purpose-question';
import { RuleStatsCard } from './rule-stats';
import { ErrorNotice, Notice, useWorkBlock, useWorkspace } from './workspace';
import { incidentTitle } from './incident-title';
import { DemoNext } from './demo-guide';
import { Icon } from './icon';
import { InfoHint } from './info-hint';
import { RegressionHero } from './regression-hero';
import { ArchitecturalBackground } from './architectural-background';
import { ResponsiveDetail, Surface, useMobileLayout } from './responsive-surface';

type Rule = Schema<'RuleView'>;
type Draft = Schema<'RelayRuleDraft'>;
type Stage = Schema<'RuleView'>['stage'];
type ApprovalStage = Schema<'ApproveRequest'>['stage'];
const root = '/v1/fraudops';
const rulePath = (id: string) => root + '/rules/' + encodeURIComponent(id);
const editable = (stage: Stage) => stage === 'SHADOW_LOG' || stage === 'DRAFT_INVALID';
const abbreviationMap: Record<string, string> = abbreviations;
const anchorKey = (phrase: string) => phrase.toLowerCase().normalize('NFD')
  .replace(/\p{Mn}/gu, '').replaceAll('đ', 'd').replace(/[^a-z0-9\s]/g, ' ')
  .trim().split(/\s+/).map((word) => Object.hasOwn(abbreviationMap, word) ? abbreviationMap[word] : word).join(' ');
const stageLabels: Record<Stage, string> = {
  DRAFT_INVALID: 'Bản nháp chưa hợp lệ', SHADOW_LOG: 'Bản nháp · chỉ ghi log',
  ASK_ONLY: 'Đang hỏi mục đích', ENFORCE_HOLD: 'Giữ khi khớp thủ đoạn',
  ROLLED_BACK: 'Đã thu hồi', EXPIRED: 'Đã hết hạn',
};

export function OpsPage() {
  const { session } = useWorkspace();
  return <div className="ops-page">
    <div className="page-intro">
      <h1 tabIndex={-1}>Quản trị viên</h1>
      <p>Kiểm thử, sửa và duyệt luật trước khi áp dụng trên ví.</p>
    </div>
    {session ? <OpsWorkspace /> : <div className="panel stack"><p>Đăng nhập để xem báo cáo và quản lý luật phòng vệ.</p><Link className="button primary self-start" to="/login?next=%2Fops">Đăng nhập</Link></div>}
  </div>;
}

function OpsWorkspace() {
  const [search] = useSearchParams();
  const { call, demo, setDemo } = useWorkspace();
  const mobile = useMobileLayout();
  const [incidents, setIncidents] = useState<Schema<'IncidentSummary'>[] | null>(null);
  const [rules, setRules] = useState<Schema<'RuleSummary'>[]>([]);
  const [incident, setIncident] = useState<Schema<'IncidentDetail'> | null>(null);
  const [rule, setRule] = useState<Rule | null>(null);
  const [previousRegression, setPreviousRegression] = useState<Schema<'RegressionResult'> | null>(null);
  const [suggestions, setSuggestions] = useState<Schema<'FixSuggestionsResponse'> | null>(null);
  const [clock, setClock] = useState<Schema<'ActivationClock'> | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [dirty, setDirty] = useState(false);
  const [phraseEntries, setPhraseEntries] = useState<Record<string, string>>({});
  const [override, setOverride] = useState('');
  const [approvalStage, setApprovalStage] = useState<ApprovalStage | null>(null);
  const [ttl, setTtl] = useState('24');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [rollbackConfirm, setRollbackConfirm] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [statsRevision, setStatsRevision] = useState(0);
  const [queueOpen, setQueueOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const locking = useRef(false);
  const pendingPhrase = Object.values(phraseEntries).some((value) => value.trim());
  const unsaved = dirty || pendingPhrase;
  useWorkBlock(Boolean(busy), unsaved);

  async function refresh() {
    const [queue, list] = await Promise.all([
      call<Schema<'IncidentSummary'>[]>(root + '/incidents'),
      call<Schema<'RuleSummary'>[]>(root + '/rules'),
    ]);
    setIncidents(queue);
    setRules(list);
  }

  useEffect(() => {
    void refresh().catch((cause) => setError(messageOf(cause)));
    if (demo?.incidentId) void inspectIncident(demo.incidentId);
    else if (search.get('rule')) void run('Đang mở luật…', async () => {
      const value = await call<Rule>(rulePath(search.get('rule')!));
      const detail = await call<Schema<'IncidentDetail'>>(root + '/incidents/' + encodeURIComponent(value.source_incident_id));
      setIncident(detail); loadRule(value); setClock(null);
    });
    // New workspace revisions remount this view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (demo?.step === 4 && rule?.stage === 'SHADOW_LOG') {
      setApprovalStage('ASK_ONLY'); setTtl('24');
      window.requestAnimationFrame(() => document.getElementById('approval-heading')?.focus());
    }
  }, [demo?.step, rule?.rule_id, rule?.stage]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  function loadRule(value: Rule | null) {
    setSuggestions(null);
    if (value?.rule_id !== rule?.rule_id) setPreviousRegression(null);
    else if (rule?.regression && value && value.version > rule.version) setPreviousRegression(rule.regression);
    setStatsRevision((current) => current + 1);
    setRule(value);
    setDraft(value?.draft ?? null);
    setTtl(String(value?.ttl_hours ?? 24));
    setDirty(false);
    setPhraseEntries({});
    setOverride('');
    // Từ nháp chỉ có một giai đoạn hợp lệ (Hỏi mục đích), nên chọn sẵn; điều kiện duyệt vẫn giữ nguyên.
    setApprovalStage(value?.stage === 'SHADOW_LOG' ? 'ASK_ONLY' : null);
    setRollbackConfirm(false);
  }

  async function run(label: string, action: () => Promise<void>) {
    if (locking.current) return;
    locking.current = true;
    setBusy(label);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      locking.current = false;
      setBusy('');
    }
  }

  async function inspectIncident(id: string) {
    await run('Đang mở hồ sơ…', async () => {
      const detail = await call<Schema<'IncidentDetail'>>(root + '/incidents/' + encodeURIComponent(id));
      const currentRule = detail.rule_id ? await call<Rule>(rulePath(detail.rule_id)) : null;
      setIncident(detail);
      loadRule(currentRule);
      setClock(null);
      setQueueOpen(false);
      window.requestAnimationFrame(() => document.querySelector<HTMLElement>('.case-masthead h1')?.focus({ preventScroll: true }));
    });
  }

  async function inspectRule(row: Schema<'RuleSummary'>) {
    await run('Đang mở luật…', async () => {
      const [detail, value] = await Promise.all([
        call<Schema<'IncidentDetail'>>(root + '/incidents/' + encodeURIComponent(row.source_incident_id)),
        call<Rule>(rulePath(row.rule_id)),
      ]);
      setIncident(detail);
      loadRule(value);
      setClock(null);
      setQueueOpen(false);
      window.requestAnimationFrame(() => document.querySelector<HTMLElement>('.case-masthead h1')?.focus({ preventScroll: true }));
    });
  }

  async function testRule(value: Rule) {
    const regression = await call<Schema<'RegressionResult'>>(rulePath(value.rule_id) + '/regression-test', { method: 'POST' });
    setRule((current) => current?.rule_id === value.rule_id && current.version === regression.rule_version
      ? { ...current, regression }
      : current);
    if (regression.rule_version === value.version && regression.benign_flagged === 0) {
      setDemo((current) => current?.ruleId === value.rule_id ? { ...current, savedVersion: value.version, completed: Math.max(3, current.completed) } : current);
    }
    await refresh();
  }

  async function compile() {
    if (!incident) return;
    await run('Đang biên dịch luật…', async () => {
      const body: Schema<'CompileRequest'> = { incident_id: incident.incident_id };
      const value = await call<Rule>(root + '/rules/compile', { method: 'POST', body });
      loadRule(value);
      if (demo?.incidentId === incident.incident_id) setDemo((current) => current ? { ...current, ruleId: value.rule_id, savedVersion: null } : null);
      setClock(null);
      if (value.stage === 'SHADOW_LOG') {
        setBusy('Đang chạy kiểm thử hồi quy…');
        await testRule(value);
      } else await refresh();
    });
  }

  async function save() {
    if (!rule || !draft || !dirty || pendingPhrase) return;
    await run('Đang lưu bản nháp…', async () => {
      const value = await call<Rule>(rulePath(rule.rule_id) + '/draft', { method: 'PUT', body: draft });
      loadRule(value);
      if (demo?.ruleId === value.rule_id) setDemo((current) => current ? { ...current, savedVersion: value.version, completed: 2 } : null);
      await refresh();
      setNotice('Đã lưu phiên bản ' + value.version + '. Chạy lại kiểm thử để có thể duyệt.');
    });
  }

  async function suggestFixes() {
    if (!rule || unsaved || !editable(rule.stage)) return;
    const checked = rule.regression?.benign_checked;
    await run(`Đang thử từng cách sửa trên ${checked ? checked.toLocaleString('vi-VN') + ' giao dịch sạch' : 'bản sao của luật'}. Có thể mất khoảng 20 giây.`, async () => {
      const result = await call<Schema<'FixSuggestionsResponse'>>(rulePath(rule.rule_id) + '/fix-suggestions', { method: 'POST' });
      if (result.rule_id === rule.rule_id && result.rule_version === rule.version) setSuggestions(result);
    });
  }

  function inspectSuggestion(suggestion: Schema<'FixSuggestion'>) {
    if (!rule || !suggestions || suggestions.rule_id !== rule.rule_id || suggestions.rule_version !== rule.version || unsaved) return;
    setDraft(suggestion.draft);
    setDirty(true);
    setPhraseEntries({});
    setSuggestions(null);
    setEditorOpen(true);
    if (demo) setDemo((current) => current ? { ...current, step: 3, completed: 2, savedVersion: null } : null);
  }

  async function saveAndTest() {
    if (!rule || !draft || pendingPhrase || (!dirty && rule.stage !== 'SHADOW_LOG')) return;
    await run(dirty ? 'Đang lưu và kiểm thử…' : 'Đang kiểm thử lại…', async () => {
      let current = rule;
      if (dirty) {
        current = await call<Rule>(rulePath(rule.rule_id) + '/draft', { method: 'PUT', body: draft });
        loadRule(current);
        if (demo?.ruleId === current.rule_id) setDemo((value) => value ? { ...value, savedVersion: current.version, completed: 2 } : null);
        setNotice('Đã lưu phiên bản ' + current.version + '.');
      }
      // Retry tests on the saved version; never create another version after a test failure.
      if (current.stage === 'SHADOW_LOG') {
        setBusy('Đang kiểm thử phiên bản ' + current.version + '…');
        await testRule(current);
        setEditorOpen(false);
      }
      await refresh();
    });
  }

  async function approve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rule || !approvalStage || !canApprove) return;
    const body: Schema<'ApproveRequest'> = {
      stage: approvalStage,
      ttl_hours: Number(ttl),
      override_reason: flags ? override.trim() : null,
    };
    await run('Đang duyệt luật…', async () => {
      const value = await call<Schema<'ApproveResponse'>>(rulePath(rule.rule_id) + '/approve', { method: 'POST', body });
      loadRule(value.rule);
      setClock(value.clock);
      if (demo?.step === 4 && demo.ruleId === value.rule.rule_id && value.rule.stage === 'ASK_ONLY') {
        setDemo((current) => current ? { ...current, completed: Math.max(4, current.completed) } : null);
      }
      await refresh();
      setNotice('Luật đã có hiệu lực. Mở Ví sandbox để chạy lại giao dịch.');
      window.requestAnimationFrame(() => {
        document.getElementById('activation-title')?.focus();
        if (mobile) window.scrollTo(0, 0);
      });
    });
  }

  async function rollback() {
    if (!rule || !rollbackConfirm) return;
    await run('Đang thu hồi luật…', async () => {
      loadRule(await call<Rule>(rulePath(rule.rule_id) + '/rollback', { method: 'POST' }));
      setClock(null);
      await refresh();
      setNotice('Đã thu hồi luật.');
    });
  }

  const regression = rule?.regression?.rule_version === rule?.version && !dirty ? rule?.regression : null;
  const flags = regression?.benign_flagged ?? 0;
  const askOnlyAllowed = rule?.stage === 'SHADOW_LOG';
  const enforceReason = rule?.stage !== 'ASK_ONLY'
    ? 'Luật phải được duyệt ở giai đoạn Hỏi mục đích trước.'
    : rule.corroboration_count < 2 ? `Cần ít nhất 2 báo cáo độc lập. Hiện có ${rule.corroboration_count}.` : '';
  const hasAvailableStage = askOnlyAllowed || !enforceReason;
  const validStage = approvalStage === 'ASK_ONLY' ? askOnlyAllowed : approvalStage === 'ENFORCE_HOLD' && !enforceReason;
  const guidedApprovalReady = !demo || (demo.step === 4 && demo.completed >= 3 && demo.ruleId === rule?.rule_id && demo.savedVersion === rule?.version && flags === 0 && approvalStage === 'ASK_ONLY' && ttl === '24');
  const canApprove = Boolean(!unsaved && regression && validStage && (!flags || override.trim().length >= 15) && guidedApprovalReady);
  const isLive = rule?.stage === 'ASK_ONLY' || rule?.stage === 'ENFORCE_HOLD';
  const question = rule?.rule?.jit_purpose_question;
  const approvalHint = unsaved ? 'Lưu bản sửa và chạy lại kiểm thử.'
    : !regression ? 'Chạy kiểm thử cho phiên bản hiện tại trước khi duyệt.'
    : flags > 0 && override.trim().length < 15
      ? demo ? 'Còn khớp nhầm. Sửa bản nháp và kiểm thử lại.' : 'Còn khớp nhầm. Sửa luật hoặc nhập lý do ghi đè ít nhất 15 ký tự.'
    : demo && !guidedApprovalReady
      ? demo.savedVersion !== rule?.version ? 'Lưu bản sửa và kiểm thử lại để tiếp tục.'
        : demo.step !== 4 ? 'Chuyển sang bước Mai duyệt để xác nhận phạm vi áp dụng.'
        : 'Chọn Hỏi mục đích với thời hạn 24 giờ.'
    : !validStage ? 'Chọn giai đoạn áp dụng.' : '';

  const caseTitle = incident ? familyLabels[incident.analysis.tactic_family] ?? 'Báo cáo cần kiểm duyệt' : '';
  const incidentPanel = incident && <section className="case-evidence stack ops-section">
        <h2>Tóm tắt báo cáo</h2>
        <p className="case-summary">{incidentTitle(incident.tactic_summary_vi)}</p>
        <ResponsiveDetail title="Phân tích và bằng chứng" trigger="Xem phân tích và bằng chứng" className="case-support stack">
        <section className="case-analysis stack" aria-label="Phân tích sự cố">
          <div className="analysis-heading"><h2>Kết quả phân tích</h2><small>{incident.degraded ? 'Phân tích dự phòng' : 'AI trích xuất từ báo cáo'}</small></div>
          <dl className="evidence-data">
            <div><dt>Thủ đoạn</dt><dd>{caseTitle}</dd></div>
            <div><dt>Đang bị yêu cầu</dt><dd>{incident.money_requested_vnd == null ? 'Chưa xác định' : money(incident.money_requested_vnd)}</dd></div>
            <div><dt>Đã mất theo báo cáo</dt><dd>{incident.money_lost_vnd == null ? 'Chưa xác định' : money(incident.money_lost_vnd)}</dd></div>
            <div><dt>Lộ OTP / mật khẩu</dt><dd>{incident.otp_or_password_disclosed === 'YES' ? 'Có' : incident.otp_or_password_disclosed === 'NO' ? 'Không' : 'Chưa rõ'}</dd></div>
            {incident.analysis.manipulation_cues.length > 0 && <div><dt>Dấu hiệu nhận diện</dt><dd className="evidence-cues">{incident.analysis.manipulation_cues.map((cue, index) => <span key={index}>{cue}</span>)}</dd></div>}
          </dl>
        </section>
        {incident.degraded && <Notice tone="warning">Phân tích sự cố dùng chế độ dự phòng.</Notice>}
        {incident.analysis.facts.length > 0 && <Accordion className="incident-facts" title={<>Tình tiết và nguồn thông tin ({incident.analysis.facts.length})</>}><ul className="clean-list fact-list">{incident.analysis.facts.map((fact, index) => <li key={index}><span>{fact.text}</span><small>{provenanceLabels[fact.provenance]}</small></li>)}</ul></Accordion>}
        </ResponsiveDetail>
        {(!rule || rule.stage === 'DRAFT_INVALID') && <button type="button" className="button primary self-start" disabled={Boolean(busy) || unsaved} onClick={compile}>
          {rule ? 'Biên dịch lại' : 'Biên dịch luật'}
        </button>}
      </section>;

  const draftActions = rule && draft && editable(rule.stage) ? (
            <div className="actions draft-actions">
              <button type="button" className="button primary" disabled={pendingPhrase || Boolean(busy) || (!dirty && rule.stage !== 'SHADOW_LOG')} onClick={saveAndTest}>{dirty ? 'Lưu và kiểm thử lại' : 'Kiểm thử lại bản đã lưu'}</button>
              <button type="button" className="button secondary desktop-only" disabled={!dirty || pendingPhrase || Boolean(busy)} onClick={save}>Lưu bản nháp</button>
              {rule.stage === 'SHADOW_LOG' && <button type="button" className="button secondary desktop-only" disabled={unsaved || Boolean(busy)} onClick={() => void run('Đang chạy kiểm thử hồi quy…', () => testRule(rule))}>Chạy kiểm thử</button>}
              {unsaved && <button type="button" className="text-button" disabled={Boolean(busy)} onClick={() => {
                loadRule(rule);
                if (demo && rule.edited_by_human) setDemo((current) => current ? { ...current, savedVersion: rule.version,
                  completed: rule.regression?.rule_version === rule.version && rule.regression.benign_flagged === 0 ? 3 : 2 } : null);
              }}>Bỏ thay đổi</button>}
            </div>
  ) : null;

  return <div className="ops-layout">
    <ResponsiveDetail title="Hàng đợi và luật phòng vệ" trigger="Mở hàng đợi và luật" inline={!incident} dialog={Boolean(incident)} open={queueOpen} onOpenChange={setQueueOpen} busy={Boolean(busy)}>
    <aside className="panel stack ops-sidebar">
      <div className="section-title"><h2>Hàng đợi sự cố</h2><button type="button" className="button secondary compact" disabled={Boolean(busy)} onClick={() => void run('Đang làm mới…', refresh)}>Làm mới</button></div>
      {!!incidents?.length && <div className="queue-table-header" aria-hidden="true"><span>Báo cáo / thủ đoạn</span><span>Thời gian gửi</span><span>Số tiền được yêu cầu</span></div>}
      {!incidents ? <p className="muted">Đang tải sự cố…</p> : incidents.length === 0 ? <p className="muted">Chưa có báo cáo đồng ý chia sẻ trong workspace.</p> :
        <ul className="clean-list selectable-list">{incidents.map((item) => <li key={item.incident_id}>
          <button type="button" className="list-item" disabled={Boolean(busy) || unsaved || Boolean(demo && item.incident_id !== demo.incidentId)} aria-pressed={incident?.incident_id === item.incident_id}
            onClick={() => void inspectIncident(item.incident_id)}>
            <strong>{incidentTitle(item.tactic_summary_vi)}<code className="queue-case-id">{item.incident_id}</code></strong><small>{dateTime(item.submitted_at)}</small><small>{item.money_requested_vnd == null ? 'Chưa xác định số tiền' : money(item.money_requested_vnd)}{item.degraded && ' · Phân tích dự phòng'}</small>
          </button>
        </li>)}</ul>}
      <hr />
      <h2>Luật phòng vệ</h2>
      {rules.length === 0 ? <p className="muted">Chưa có luật.</p> : <ul className="clean-list selectable-list">{rules.map((item) => <li key={item.rule_id}>
        <button type="button" className="list-item" disabled={Boolean(busy) || unsaved || Boolean(demo && item.rule_id !== demo.ruleId)} aria-pressed={rule?.rule_id === item.rule_id}
          onClick={() => void inspectRule(item)}>
          <strong>{stageLabels[item.stage]}</strong><small>{item.rule_id} · v{item.version}</small>
          {item.expires_at && ['ASK_ONLY', 'ENFORCE_HOLD'].includes(item.stage) && <small>{remaining(item.expires_at, now)}</small>}
        </button>
      </li>)}</ul>}
    </aside>
    </ResponsiveDetail>
    <div className={'stack ops-detail' + (incident ? ' ops-case-selected' : '')}>
      {busy && <Notice>{busy}</Notice>}
      {!rollbackConfirm && !editorOpen && <ErrorNotice error={error} />}
      {notice && !editorOpen && <Notice tone="success">{notice}</Notice>}
      {incident && <header className="case-masthead"><div className="case-eyebrow"><span>Hồ sơ kiểm duyệt</span><span aria-hidden="true">/</span><code>{incident.incident_id}</code><span>{dateTime(incident.submitted_at)}{incident.is_proxy ? ' · Người thân gửi' : ''}</span></div><h1 tabIndex={-1}>{caseTitle}</h1><p>{modeLabels[incident.mode]}{incident.money_requested_vnd != null ? ' · ' + money(incident.money_requested_vnd) : ''}</p></header>}
      {rule && ['ASK_ONLY', 'ENFORCE_HOLD'].includes(rule.stage) && <section className="activation-card" aria-labelledby="activation-title">
        <h2 id="activation-title" tabIndex={-1}>Luật phòng vệ đã có hiệu lực</h2>
        <p>{stageLabels[rule.stage]}{rule.expires_at ? ' · ' + remaining(rule.expires_at, now) : ''}</p>
        <div className="activation-line" aria-hidden="true"><i /><span /><i /><span /><i /></div>
        {clock ? <div className="activation-clock">
          <Stat label="AI" value={clock.ai_seconds.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' giây'} />
          <Stat label="Con người xem xét" value={Math.max(0, clock.human_seconds).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' giây'} />
          {clock.report_to_live_seconds != null && <p>Từ báo cáo đến hiệu lực: {clock.report_to_live_seconds.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} giây</p>}
        </div> : rule.activated_at && <p>Đã kích hoạt {dateTime(rule.activated_at)}</p>}
        {demo ? <DemoNext step={4} /> : <Link className="button primary" to="/wallet">Thử lại giao dịch</Link>}
      </section>}
      {!rule && incidentPanel}
      {rule && <>
        <div className="review-layout">
        {incidentPanel}
        <div className="ops-workbench">
        <ArchitecturalBackground variant="feature" className="workbench-architecture" />
        <div className="rule-workbench stack">
        <RegressionHero regression={regression} previousRegression={previousRegression} approvalHint={approvalHint} />
        {editable(rule.stage) && regression && flags > 0 && <section className="refinement-panel stack" aria-label="Cách sửa được kiểm thử">
          <div><h3>Giảm khớp nhầm trước khi duyệt</h3><p className="muted">Hệ thống thử các cách sửa trên bản sao. Bạn xem lại rồi mới lưu vào luật.</p></div>
          {!suggestions ? <button type="button" className="button primary" disabled={Boolean(busy) || unsaved} onClick={suggestFixes}>Đề xuất cách sửa</button>
            : suggestions.suggestions.length ? <div className="fix-options">{suggestions.suggestions.map((suggestion) => <article className="fix-option" key={suggestion.id}>
              <h3>{suggestion.title_vi}</h3><p>{suggestion.detail_vi}</p>
              <p className="fix-preview">Kiểm thử trên bản sao: <strong>{suggestion.regression.benign_flagged}/{suggestion.regression.benign_checked.toLocaleString('vi-VN')}</strong> khớp nhầm · <strong>{suggestion.regression.variants_triggered}/{suggestion.regression.variants_checked}</strong> biến thể khớp.</p>
              <button type="button" className="button secondary" disabled={Boolean(busy) || unsaved} onClick={() => inspectSuggestion(suggestion)}>Xem bản sửa</button>
            </article>)}</div> : <p className="muted">Chưa có cách sửa phù hợp. Mở bản nháp để chỉnh câu mẫu hoặc cụm loại trừ.</p>}
        </section>}
        {question && <ResponsiveDetail title="Xem trước câu hỏi" triggerClassName="question-trigger" dialog busy={Boolean(busy)}>
          <aside className="question-preview stack" aria-labelledby="question-preview-title">
            <h3 id="question-preview-title">Câu hỏi khi giao dịch khớp luật</h3>
            <div className="stack purpose-preview"><p><strong>{question.question_vi}</strong></p><PurposeChoices question={question} /></div>
          </aside>
        </ResponsiveDetail>}
        <DemoNext step={3} />
        </div>
        <div className="ops-aside stack">
        <section className="panel stack ops-section approval-panel">
          {rule.stage === 'ASK_ONLY' && enforceReason ? <div className="stack escalation-note">
            <h2 id="approval-heading" tabIndex={-1}>Nâng giai đoạn</h2>
            <p className="muted">Giữ giao dịch khi khớp thủ đoạn chưa mở được. {enforceReason}</p>
          </div> : <div className={'approval-lock' + (canApprove ? ' is-ready' : '')}><Icon name={canApprove ? 'unlock' : 'lock'} />{canApprove ? 'Đủ điều kiện duyệt' : 'Điều kiện duyệt'}</div>}
          {(rule.stage === 'SHADOW_LOG' || (rule.stage === 'ASK_ONLY' && !enforceReason)) && <form id="rule-approve" className="stack approve-form" onSubmit={approve}>
            <div className="heading-with-info"><h2 id="approval-heading" tabIndex={-1}>{rule.stage === 'ASK_ONLY' ? 'Nâng giai đoạn' : 'Duyệt luật'}</h2>
              <InfoHint label="Giải thích giai đoạn và thời hạn áp dụng">
                <strong>Hỏi mục đích</strong>
                <span>Đặt câu hỏi khi giao dịch khớp luật. Nếu người gửi tự nhận mục đích khớp thủ đoạn, giao dịch dừng mềm.</span>
                <strong>Giữ khi khớp thủ đoạn</strong>
                <span>Cùng câu hỏi, nhưng khi tự nhận khớp thì giữ tiền chờ xác minh qua kênh chính thức. Chỉ mở khi đủ điều kiện từ các báo cáo độc lập.</span>
                <strong>Thời hạn</strong>
                <span>Luật chỉ áp dụng sau khi duyệt và trong thời hạn đã chọn. Hết hạn hoặc thu hồi thì không phát câu hỏi mới từ luật này. Mọi câu trả lời vẫn qua các mức kiểm tra an toàn.</span>
              </InfoHint>
            </div>
            <Accordion className="approval-options" open={Boolean(regression && flags === 0)} title={<>Giai đoạn và thời hạn</>}><div className="stack">
            <fieldset className="stack approval-stages" disabled={Boolean(busy)}>
              <legend>Giai đoạn áp dụng</legend>
              <label className="check option"><input type="radio" name="approval-stage" checked={approvalStage === 'ASK_ONLY'}
                onChange={() => setApprovalStage('ASK_ONLY')} disabled={!askOnlyAllowed} />Hỏi mục đích</label>
              <label className="check option"><input type="radio" name="approval-stage" checked={approvalStage === 'ENFORCE_HOLD'}
                onChange={() => setApprovalStage('ENFORCE_HOLD')} disabled={Boolean(enforceReason) || Boolean(demo)}
                aria-describedby={enforceReason ? 'hold-stage-reason' : undefined} />Giữ khi khớp thủ đoạn</label>
              {enforceReason && <p id="hold-stage-reason" className="muted">{enforceReason}</p>}
            </fieldset>
            {hasAvailableStage && flags > 0 && !demo && <label>Lý do ghi đè nếu vẫn muốn duyệt<input value={override} onChange={(event) => setOverride(event.target.value)}
              minLength={15} maxLength={500} disabled={Boolean(busy)} placeholder="Ít nhất 15 ký tự" /></label>}
            {hasAvailableStage && <label>Thời hạn hiệu lực (giờ)<input type="number" min={1} max={72} value={ttl} required
              disabled={Boolean(busy) || Boolean(demo)} onChange={(event) => setTtl(event.target.value)} /></label>}
            </div></Accordion>
            <button className="button primary" disabled={!canApprove || Boolean(busy)}
              aria-describedby={hasAvailableStage ? 'approval-status' : 'hold-stage-reason'}>Duyệt luật</button>
            {hasAvailableStage && <div id="approval-status" className="muted stack" role="status">
              {approvalHint && <p>{approvalHint}</p>}
            </div>}
          </form>}
        </section>
        <ResponsiveDetail title="Sửa bản nháp" trigger={editable(rule.stage) ? 'Sửa bản nháp' : 'Xem phiên bản đã duyệt'} triggerClassName="editor-trigger" footer={draftActions} dialog open={editorOpen} onOpenChange={setEditorOpen} busy={Boolean(busy)}>
        <section id="rule-draft" className="panel stack ops-section">
          <div className="draft-meta"><span className="tag">v{rule.version} · {stageLabels[rule.stage]}</span>
            <small className="muted">Nguồn: {rule.source === 'LLM' ? 'LLM' : rule.source === 'CACHED_FALLBACK' ? 'Kết quả đã lưu' : 'Luật dựng sẵn'}</small></div>
          {rule.degraded && <Notice tone="warning">Một phần xử lý luật dùng chế độ dự phòng.</Notice>}
          {rule.validation?.errors.map((item, index) => <Notice key={index} tone="error">{item}</Notice>)}
          {rule.validation?.warnings.map((item, index) => <Notice key={index} tone="warning">{item}</Notice>)}
          {draft && editable(rule.stage) && <div className="stack draft-editor">
            {busy && <Notice>{busy}</Notice>}
            <ErrorNotice error={error} />
            {notice && <Notice tone="success">{notice}</Notice>}
            <DraftPhrases key={rule.rule_id + ':' + rule.version} draft={draft}
              entries={phraseEntries} onEntryChange={(key, value) => setPhraseEntries((current) => ({ ...current, [key]: value }))}
              flags={rule.regression?.flags_by_anchor ?? {}} disabled={Boolean(busy)} onChange={(value) => {
                setDraft(value); setDirty(true); setSuggestions(null);
                if (demo) setDemo((current) => current ? { ...current, step: 3, completed: 2, savedVersion: null } : null);
              }}
              examples={rule.regression?.flagged_examples ?? []} />
            {dirty && <p className="muted">Bản sửa chưa lưu.</p>}
            {pendingPhrase && <p className="muted">Bấm Thêm hoặc xóa cụm đang nhập để tiếp tục.</p>}

          </div>}
          {draft && <ResponsiveDetail title="Biến thể và tín hiệu tham khảo" busy={Boolean(busy)}><Accordion title={<>Biến thể và tín hiệu tham khảo</>}>
            {draft.variants.length > 0 && <ul>{draft.variants.map((item, index) => <li key={index}>
              {item.transfer_note} · {money(item.amount_vnd)}<br /><small className="muted">{item.manipulation_intent}</small>
            </li>)}</ul>}
            {draft.behavior_hints.length > 0 ? <ul>{draft.behavior_hints.map((hint, index) =>
              <li key={index}>{hint.field} · {hint.op} · {String(hint.value_int ?? hint.value_bool ?? hint.value_str_list ?? '')}</li>)}</ul> : <p>Không có tín hiệu bổ sung.</p>}
          </Accordion></ResponsiveDetail>}
        </section>
        </ResponsiveDetail>
        </div></div></div>
        {['ASK_ONLY', 'ENFORCE_HOLD'].includes(rule.stage) && <RuleStatsCard key={rule.rule_id + ':' + rule.stage + ':' + statsRevision} ruleId={rule.rule_id} />}
        {['DRAFT_INVALID', 'SHADOW_LOG', 'ASK_ONLY', 'ENFORCE_HOLD'].includes(rule.stage) && <section className="panel stack rule-lifecycle">
          {rule.expires_at && <p className="muted">Hết hạn {dateTime(rule.expires_at)}.</p>}
          <button type="button" className="button destructive self-start" disabled={Boolean(busy) || unsaved} onClick={() => setRollbackConfirm(true)}>{isLive ? 'Thu hồi luật' : 'Bỏ luật nháp'}</button>
          <Surface title={isLive ? 'Thu hồi luật' : 'Bỏ luật nháp'} open={rollbackConfirm} onOpenChange={setRollbackConfirm} busy={Boolean(busy)}>
            <p>{isLive ? 'Thu hồi sẽ ngừng áp dụng luật này cho giao dịch mới.' : 'Luật nháp chưa áp dụng cho giao dịch nào. Bỏ nháp sẽ đưa luật về trạng thái đã thu hồi.'}</p>
            <ErrorNotice error={error} />
            <div className="actions"><button type="button" className="button danger" disabled={Boolean(busy)} onClick={rollback}>{isLive ? 'Xác nhận thu hồi' : 'Xác nhận bỏ nháp'}</button>
            <button type="button" className="text-button" disabled={Boolean(busy)} onClick={() => setRollbackConfirm(false)}>Hủy</button></div>
          </Surface>
        </section>}
      </>}
    </div>
  </div>;
}

const familyLabels: Record<string, string> = {
  FAKE_HKD_TAX_VERIFICATION: 'Giả danh cơ quan thuế', RECOVERY_FEE_SCAM: 'Lừa thu hồi tiền',
  FAKE_SUPPORT_REMOTE_APP: 'Giả danh hỗ trợ kỹ thuật', IMPERSONATE_AUTHORITY: 'Giả danh cơ quan chức năng',
  JOB_TASK_SCAM: 'Lừa đảo việc làm', OTHER_NEW: 'Thủ đoạn cần xác minh',
};

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return <div><small>{label}</small><strong>{value}</strong></div>;
}

function remaining(value: string, now: number) {
  const seconds = Math.max(0, Math.floor((Date.parse(value) - now) / 1000));
  if (!seconds) return 'Đã hết hạn';
  return 'Còn ' + Math.floor(seconds / 3600) + 'g ' + Math.floor(seconds % 3600 / 60) + 'p ' + seconds % 60 + 's';
}

function DraftPhrases({ draft, flags, examples, disabled, onChange, entries, onEntryChange }: {
  draft: Draft;
  flags: Record<string, number>;
  examples: Schema<'FlaggedExample'>[];
  disabled: boolean;
  onChange: (draft: Draft) => void;
  entries: Record<string, string>;
  onEntryChange: (key: string, value: string) => void;
}) {
  const exclusionIndex = draft.conditions.findIndex((condition) => condition.field === 'transfer_note' && condition.op === 'NOT_CONTAINS_ANY');
  const noteConditions = draft.conditions.map((condition, index) => ({ condition, index }))
    .filter(({ condition }) => condition.field === 'transfer_note' && (condition.op === 'SEMANTIC_MATCH' || condition.op === 'CONTAINS_ANY'));

  function replaceCondition(index: number, phrases: string[], key: 'anchor_phrases' | 'value_str_list') {
    onChange({ ...draft, conditions: draft.conditions.map((condition, position) => position === index ? { ...condition, [key]: phrases } : condition) });
  }

  function updateExclusions(phrases: string[]) {
    if (!phrases.length) {
      onChange({ ...draft, conditions: draft.conditions.filter((_, index) => index !== exclusionIndex) });
    } else if (exclusionIndex === -1) {
      onChange({ ...draft, conditions: [...draft.conditions, { field: 'transfer_note', op: 'NOT_CONTAINS_ANY', value_str_list: phrases }] });
    } else replaceCondition(exclusionIndex, phrases, 'value_str_list');
  }

  return <>
    <ResponsiveDetail title="Câu mẫu nhận diện" trigger="Chỉnh câu mẫu" desktopDisclosure busy={disabled}>
    {noteConditions.map(({ condition, index }) => {
      const semantic = condition.op === 'SEMANTIC_MATCH';
      const key = semantic ? 'anchor_phrases' : 'value_str_list';
      return <PhraseList key={index} title={semantic ? 'Câu mẫu nhận diện' : 'Cụm từ phải có'} phrases={condition[key] ?? []}
        value={entries[String(index)] ?? ''} onValueChange={(value) => onEntryChange(String(index), value)}
        limit={12} maxLength={80} flags={flags} disabled={disabled} onChange={(phrases) => replaceCondition(index, phrases, key)} />;
    })}
    </ResponsiveDetail>
    <div className="exclusion-editor">
      {examples.length > 0 && <div className="example-list">
        <h3 id="flagged-examples">Ví dụ giao dịch sạch khớp nhầm</h3>
        <p className="muted">Ví dụ từ lần kiểm thử gần nhất.</p>
        <ul className="clean-list">{examples.map((example, index) => <li key={index}><strong>{example.transfer_note}</strong>
          <small>{money(example.amount_vnd)}{example.top_anchor ? ' · Câu mẫu khớp nhất: ' + example.top_anchor : ''}</small></li>)}</ul>
      </div>}
      <PhraseList title="Cụm loại trừ" phrases={draft.conditions[exclusionIndex]?.value_str_list ?? []} limit={10} maxLength={40}
        value={entries.exclusions ?? ''} onValueChange={(value) => onEntryChange('exclusions', value)}
        disabled={disabled} onChange={updateExclusions} />
    </div>
  </>;
}

function PhraseList({ title, phrases, limit, maxLength, flags, disabled, onChange, value, onValueChange }: {
  title: string;
  phrases: string[];
  limit: number;
  maxLength: number;
  flags?: Record<string, number>;
  disabled: boolean;
  onChange: (phrases: string[]) => void;
  value: string;
  onValueChange: (value: string) => void;
}) {
  const phrase = value.trim();
  const duplicate = phrases.some((entry) => anchorKey(entry) === anchorKey(phrase));
  const canAdd = phrase.length >= 3 && phrases.length < limit && !duplicate;
  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canAdd || disabled) return;
    onChange([...phrases, phrase]);
    onValueChange('');
  }
  return <div className="phrase-list stack">
    <div className="section-title"><h3>{title}</h3><small>{phrases.length}/{limit}</small></div>
    <form className="phrase-entry" onSubmit={add}>
      <input aria-label={title} value={value} onChange={(event) => onValueChange(event.target.value)}
        maxLength={maxLength} disabled={disabled || phrases.length >= limit} placeholder={title} />
      <button className="button secondary" disabled={disabled || !canAdd}>Thêm</button>
    </form>
    {phrases.length > 0 && <ul className="clean-list">{phrases.map((item, index) => {
      const count = flags?.[anchorKey(item)] ?? 0;
      return <li key={index} className={count ? 'phrase-flagged' : undefined}>
        <span>{item}{count > 0 && <a className="flag-link" href="#flagged-examples">{count} khớp nhầm · Xem ví dụ</a>}</span>
        <button type="button" className="text-button phrase-remove" aria-label={'Xóa ' + item} disabled={disabled}
          onClick={() => onChange(phrases.filter((_, position) => position !== index))}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        </button>
      </li>;
    })}</ul>}

  </div>;
}
