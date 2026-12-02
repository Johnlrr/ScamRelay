import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { abbreviations } from '../../backend/data/abbreviations.json';
import { Link } from 'react-router-dom';
import { dateTime, messageOf, modeLabels, money, provenanceLabels, type Schema } from './api';
import { PurposeChoices } from './purpose-question';
import { RuleStatsCard } from './rule-stats';
import { ErrorNotice, Notice, useWorkBlock, useWorkspace } from './workspace';
import { incidentTitle } from './incident-title';
import { DemoNext } from './demo-guide';
import { Icon } from './icon';
import { RegressionHero } from './regression-hero';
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
      <h1 tabIndex={-1}>FraudOps</h1>
      <p>Kiểm thử, sửa và duyệt luật trước khi áp dụng trên ví.</p>
    </div>
    {session ? <OpsWorkspace /> : <div className="panel stack"><p>Đăng nhập để xem báo cáo và quản lý luật phòng vệ.</p><Link className="button primary self-start" to="/login?next=%2Fops">Đăng nhập</Link></div>}
  </div>;
}

function OpsWorkspace() {
  const { call, demo, setDemo } = useWorkspace();
  const mobile = useMobileLayout();
  const [incidents, setIncidents] = useState<Schema<'IncidentSummary'>[] | null>(null);
  const [rules, setRules] = useState<Schema<'RuleSummary'>[]>([]);
  const [incident, setIncident] = useState<Schema<'IncidentDetail'> | null>(null);
  const [rule, setRule] = useState<Rule | null>(null);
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
  const [currentSection, setCurrentSection] = useState('rule-draft');
  const [queueOpen, setQueueOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const sectionNav = useRef<HTMLElement>(null);
  const locking = useRef(false);
  const pendingPhrase = Object.values(phraseEntries).some((value) => value.trim());
  const unsaved = dirty || pendingPhrase;
  useWorkBlock(Boolean(busy), unsaved);

  useEffect(() => {
    const nav = sectionNav.current;
    if (!nav) return;
    const detail = nav.closest<HTMLElement>('.ops-detail');
    const context = nav.parentElement ?? nav;
    const updateSection = () => {
      const edge = context.getBoundingClientRect().bottom + 24;
      const sections = ['rule-draft', 'rule-test', 'rule-approve'].filter((id) => document.getElementById(id));
      setCurrentSection(sections.filter((id) => document.getElementById(id)!.getBoundingClientRect().top <= edge).at(-1) ?? sections[0]);
    };
    const resize = new ResizeObserver(() => {
      detail?.style.setProperty('--ops-nav-offset', context.getBoundingClientRect().height + 24 + 'px');
      updateSection();
    });
    resize.observe(context);
    window.addEventListener('scroll', updateSection, { passive: true });
    updateSection();
    return () => { resize.disconnect(); window.removeEventListener('scroll', updateSection); };
  }, [rule?.rule_id, rule?.stage]);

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
    setStatsRevision((current) => current + 1);
    setRule(value);
    setDraft(value?.draft ?? null);
    setTtl(String(value?.ttl_hours ?? 24));
    setDirty(false);
    setPhraseEntries({});
    setOverride('');
    setApprovalStage(demo?.step === 4 && value?.stage === 'SHADOW_LOG' ? 'ASK_ONLY' : null);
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

  const incidentPanel = incident && <ResponsiveDetail title="Thông tin hồ sơ" trigger="Xem hồ sơ và nguồn thông tin" inline={!rule} desktopDisclosure={Boolean(rule)} busy={Boolean(busy)}>
      <section className="panel stack ops-section">
        <div className="section-title"><h2>Chi tiết sự cố</h2><span className="tag">{incident.incident_id}</span></div>
        <p>{incidentTitle(incident.tactic_summary_vi)}</p>
        <div className="incident-stats">
          <Stat label="Đã mất" value={incident.money_lost_vnd == null ? 'Chưa rõ' : money(incident.money_lost_vnd)} />
          <Stat label="Đang bị yêu cầu" value={incident.money_requested_vnd == null ? 'Chưa rõ' : money(incident.money_requested_vnd)} />
          <Stat label="Khai đã lộ OTP/mật khẩu" value={incident.otp_or_password_disclosed === 'YES' ? 'Có' : incident.otp_or_password_disclosed === 'NO' ? 'Không' : 'Chưa rõ'} />
        </div>
        <p className="muted">{modeLabels[incident.mode]} · {dateTime(incident.submitted_at)}{incident.is_proxy ? ' · Người thân gửi' : ''}</p>
        {incident.degraded && <Notice tone="warning">Phân tích sự cố dùng chế độ dự phòng.</Notice>}
        {incident.analysis.facts.length > 0 && <details className="incident-facts"><summary>Tình tiết và nguồn thông tin ({incident.analysis.facts.length})</summary><ul className="clean-list fact-list">{incident.analysis.facts.map((fact, index) => <li key={index}><span>{fact.text}</span><small>{provenanceLabels[fact.provenance]}</small></li>)}</ul></details>}
        {(!rule || rule.stage === 'DRAFT_INVALID') && <button type="button" className="button primary self-start" disabled={Boolean(busy) || unsaved} onClick={compile}>
          {rule ? 'Biên dịch lại' : 'Biên dịch luật'}
        </button>}
      </section></ResponsiveDetail>;

  return <div className="ops-layout">
    <ResponsiveDetail title="Hàng đợi và luật phòng vệ" trigger="Mở hàng đợi và luật" inline={!incident} open={queueOpen} onOpenChange={setQueueOpen} busy={Boolean(busy)}>
    <aside className="panel stack ops-sidebar">
      <div className="section-title"><h2>Hàng đợi sự cố</h2><button type="button" className="text-button" disabled={Boolean(busy)} onClick={() => void run('Đang làm mới…', refresh)}>Làm mới</button></div>
      {!incidents ? <p className="muted">Đang tải sự cố…</p> : incidents.length === 0 ? <p className="muted">Chưa có báo cáo đồng ý chia sẻ trong workspace.</p> :
        <ul className="clean-list selectable-list">{incidents.map((item) => <li key={item.incident_id}>
          <button type="button" className="list-item" disabled={Boolean(busy) || unsaved || Boolean(demo && item.incident_id !== demo.incidentId)} aria-pressed={incident?.incident_id === item.incident_id}
            onClick={() => void inspectIncident(item.incident_id)}>
            <strong>{incidentTitle(item.tactic_summary_vi)}</strong><small>{dateTime(item.submitted_at)}</small>{item.degraded && <small>Phân tích dự phòng</small>}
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
      {!rollbackConfirm && !(mobile && editorOpen) && <ErrorNotice error={error} />}
      {notice && !(mobile && editorOpen) && <Notice tone="success">{notice}</Notice>}
      {!incident && <section className="panel stack"><h2>Chọn một hồ sơ</h2><p className="muted">{incidents?.length === 0 ? 'Chưa có hồ sơ. Gửi báo cáo và đồng ý chia sẻ trong Tin nhắn.' : 'Xem báo cáo và bằng chứng trước khi tạo luật.'}</p></section>}
      {rule && ['ASK_ONLY', 'ENFORCE_HOLD'].includes(rule.stage) && <section className="activation-card" aria-labelledby="activation-title">
        <Icon name="shield" /><h2 id="activation-title" tabIndex={-1}>Lá chắn đã bật</h2>
        <p>{stageLabels[rule.stage]}{rule.expires_at ? ' · ' + remaining(rule.expires_at, now) : ''}</p>
        <div className="activation-line" aria-hidden="true"><i /><span /><i /><span /><i /></div>
        {clock ? <div className="activation-clock">
          <Stat label="AI" value={clock.ai_seconds.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' giây'} />
          <Stat label="Con người xem xét" value={Math.max(0, clock.human_seconds).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' giây'} />
          {clock.report_to_live_seconds != null && <p>Từ báo cáo đến hiệu lực: {clock.report_to_live_seconds.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} giây</p>}
        </div> : rule.activated_at && <p>Đã kích hoạt {dateTime(rule.activated_at)}</p>}
        {demo ? <DemoNext step={4} /> : <Link className="button primary" to="/wallet">Thử lại giao dịch</Link>}
      </section>}
      <div className="ops-context-row">{incidentPanel}{rule && <nav ref={sectionNav} className="section-nav" aria-label="Các bước xử lý luật"><a href="#rule-draft" onClick={(event) => { if (mobile) { event.preventDefault(); setEditorOpen(true); } }} aria-current={currentSection === 'rule-draft' ? 'location' : undefined}>Soạn luật</a><a href="#rule-test" aria-current={currentSection === 'rule-test' ? 'location' : undefined}>Kiểm thử</a>{['SHADOW_LOG', 'ASK_ONLY'].includes(rule.stage) && <a href="#rule-approve" aria-current={currentSection === 'rule-approve' ? 'location' : undefined}>Duyệt</a>}</nav>}</div>
      {rule && <>
        <div className="ops-workbench">
        <div className="rule-workbench stack">
        <RegressionHero regression={regression} approvalHint={approvalHint} />
        {question && <ResponsiveDetail title="Xem trước câu hỏi" triggerClassName="question-trigger" busy={Boolean(busy)}>
          <aside className="question-preview stack" aria-labelledby="question-preview-title">
            <h3 id="question-preview-title">Câu hỏi khi giao dịch khớp luật</h3>
            <div className="stack purpose-preview"><p><strong>{question.question_vi}</strong></p><PurposeChoices question={question} /></div>
          </aside>
        </ResponsiveDetail>}
        <DemoNext step={3} />
        </div>
        <div className="ops-aside stack">
        <section className="panel stack ops-section approval-panel">
          <div className={'approval-lock' + (canApprove ? ' is-ready' : '')}><Icon name={canApprove ? 'unlock' : 'lock'} />{canApprove ? 'Đủ điều kiện duyệt' : 'Điều kiện duyệt'}</div>
          {(rule.stage === 'SHADOW_LOG' || rule.stage === 'ASK_ONLY') && <form id="rule-approve" className="stack approve-form" onSubmit={approve}>
            <h2 id="approval-heading" tabIndex={-1}>Duyệt luật</h2>
            <button className="button primary" disabled={!canApprove || Boolean(busy)}
              aria-describedby={hasAvailableStage ? 'approval-status' : 'hold-stage-reason'}>Duyệt luật</button>
            {hasAvailableStage && <div id="approval-status" className="muted stack" role="status">
              {approvalHint && <p>{approvalHint}</p>}
            </div>}
            <details className="approval-options" open={Boolean(regression && flags === 0)}><summary>Giai đoạn và thời hạn</summary><div className="stack">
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
            </div></details>
          </form>}
        </section>
        <ResponsiveDetail title="Sửa bản nháp" trigger={editable(rule.stage) ? 'Sửa bản nháp' : 'Xem phiên bản đã duyệt'} triggerClassName="editor-trigger" open={editorOpen} onOpenChange={setEditorOpen} busy={Boolean(busy)}>
        <section id="rule-draft" className="panel stack ops-section">
          <div className="section-title"><h2>Luật phòng vệ</h2><span className="tag">v{rule.version} · {stageLabels[rule.stage]}</span></div>
          <p className="muted">Nguồn: {rule.source === 'LLM' ? 'LLM' : rule.source === 'CACHED_FALLBACK' ? 'Kết quả đã lưu' : 'Luật dựng sẵn'}</p>
          {rule.degraded && <Notice tone="warning">Một phần xử lý luật dùng chế độ dự phòng.</Notice>}
          {rule.validation?.errors.map((item, index) => <Notice key={index} tone="error">{item}</Notice>)}
          {rule.validation?.warnings.map((item, index) => <Notice key={index} tone="warning">{item}</Notice>)}
          {draft && editable(rule.stage) && <div className="stack draft-editor">
            {mobile && <ErrorNotice error={error} />}
            {mobile && notice && <Notice tone="success">{notice}</Notice>}
            <DraftPhrases key={rule.rule_id + ':' + rule.version} draft={draft}
              entries={phraseEntries} onEntryChange={(key, value) => setPhraseEntries((current) => ({ ...current, [key]: value }))}
              flags={rule.regression?.flags_by_anchor ?? {}} disabled={Boolean(busy)} onChange={(value) => {
                setDraft(value); setDirty(true);
                if (demo) setDemo((current) => current ? { ...current, step: 3, completed: 2, savedVersion: null } : null);
              }}
              examples={rule.regression?.flagged_examples ?? []} />
            {dirty && <p className="muted">Bản sửa chưa lưu.</p>}
            {pendingPhrase && <p className="muted">Bấm Thêm hoặc xóa cụm đang nhập để tiếp tục.</p>}
            <div className="actions">
              <button type="button" className="button primary mobile-only" disabled={pendingPhrase || Boolean(busy) || (!dirty && rule.stage !== 'SHADOW_LOG')} onClick={saveAndTest}>{dirty ? 'Lưu và kiểm thử lại' : 'Kiểm thử lại bản đã lưu'}</button>
              <button type="button" className="button secondary desktop-only" disabled={!dirty || pendingPhrase || Boolean(busy)} onClick={save}>Lưu bản nháp</button>
              {rule.stage === 'SHADOW_LOG' && <button type="button" className="button secondary desktop-only" disabled={unsaved || Boolean(busy)} onClick={() => void run('Đang chạy kiểm thử hồi quy…', () => testRule(rule))}>Chạy kiểm thử</button>}
              {unsaved && <button type="button" className="text-button" disabled={Boolean(busy)} onClick={() => {
                loadRule(rule);
                if (demo && rule.edited_by_human) setDemo((current) => current ? { ...current, savedVersion: rule.version,
                  completed: rule.regression?.rule_version === rule.version && rule.regression.benign_flagged === 0 ? 3 : 2 } : null);
              }}>Bỏ thay đổi</button>}
            </div>
          </div>}
          {draft && <ResponsiveDetail title="Biến thể và tín hiệu tham khảo" busy={Boolean(busy)}><details><summary>Biến thể và tín hiệu tham khảo</summary>
            {draft.variants.length > 0 && <ul>{draft.variants.map((item, index) => <li key={index}>
              {item.transfer_note} · {money(item.amount_vnd)}<br /><small className="muted">{item.manipulation_intent}</small>
            </li>)}</ul>}
            {draft.behavior_hints.length > 0 ? <ul>{draft.behavior_hints.map((hint, index) =>
              <li key={index}>{hint.field} · {hint.op} · {String(hint.value_int ?? hint.value_bool ?? hint.value_str_list ?? '')}</li>)}</ul> : <p>Không có tín hiệu bổ sung.</p>}
          </details></ResponsiveDetail>}
        </section>
        </ResponsiveDetail>
        </div></div>
        {['ASK_ONLY', 'ENFORCE_HOLD'].includes(rule.stage) && <RuleStatsCard key={rule.rule_id + ':' + rule.stage + ':' + statsRevision} ruleId={rule.rule_id} />}
        {['DRAFT_INVALID', 'SHADOW_LOG', 'ASK_ONLY', 'ENFORCE_HOLD'].includes(rule.stage) && <section className="panel stack">
          {rule.expires_at && <p className="muted">Hết hạn {dateTime(rule.expires_at)}.</p>}
          <button type="button" className="button destructive self-start" disabled={Boolean(busy) || unsaved} onClick={() => setRollbackConfirm(true)}>Thu hồi luật</button>
          <Surface title="Thu hồi luật" open={rollbackConfirm} onOpenChange={setRollbackConfirm} busy={Boolean(busy)}>
            <p>Thu hồi sẽ ngừng áp dụng luật này cho giao dịch mới.</p>
            <ErrorNotice error={error} />
            <div className="actions"><button type="button" className="button danger" disabled={Boolean(busy)} onClick={rollback}>Xác nhận thu hồi</button>
            <button type="button" className="text-button" disabled={Boolean(busy)} onClick={() => setRollbackConfirm(false)}>Hủy</button></div>
          </Surface>
        </section>}
      </>}
    </div>
  </div>;
}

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
        <button type="button" className="text-button" aria-label={'Xóa ' + item} disabled={disabled}
          onClick={() => onChange(phrases.filter((_, position) => position !== index))}>Xóa</button>
      </li>;
    })}</ul>}

  </div>;
}
