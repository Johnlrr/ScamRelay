import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { messageOf, modeLabels, money, provenanceLabels, type Schema } from './api';
import { contactHref, emptyReport, ErrorNotice, LoginForm, Notice, useWorkBlock, useWorkspace } from './workspace';
import { incidentTitle, unclassifiedIncidentTitle } from './incident-title';

const demoWallets = [
  { id: 'W-LAN', label: 'Ví cô Lan' },
  { id: 'W-HUNG', label: 'Ví chú Hùng' },
];

function Consent({ checked, onChange, disabled }: { checked: boolean; onChange: (value: boolean) => void; disabled: boolean }) {
  const termsId = useId();
  return <div className="choice-box">
    <label className="check"><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} disabled={disabled}
      aria-describedby={termsId} /> Tôi đồng ý chia sẻ với đội chống gian lận</label>
    <ul id={termsId} className="consent-terms">
      <li>Chia sẻ tóm tắt thủ đoạn và thông tin giao dịch đã che định danh.</li>
      <li>Dùng để tạo luật bảo vệ người khác.</li>
      <li>Trong workspace demo, hồ sơ được xóa khi đặt lại.</li>
    </ul>
  </div>;
}

function plainMarkdown(value: string) {
  const escaped = value.replace(/\s+/g, ' ').trim().replace(/[\\`*_{}\[\]()<>#+!|]/g, '\\$&');
  return escaped.replace(/https?:\/\//gi, (prefix) => prefix.replace(':', '\\:'));
}

function exportReport(result: Schema<'AnalyzeResponse'>) {
  const { analysis } = result;
  const facts = analysis.facts.map((fact) => '- ' + plainMarkdown(fact.text) + ' (' + provenanceLabels[fact.provenance] + ')');
  const moneyLine = (label: string, value: number | null | undefined) => '- ' + label + ': ' + (value == null ? 'Chưa rõ' : money(value));
  const content = [
    '# Hồ sơ sự cố · ' + plainMarkdown(result.incident_id),
    '',
    '## 1. Tóm tắt dành cho ví hoặc ngân hàng',
    plainMarkdown(analysis.tactic_summary_vi),
    '- Đánh giá ban đầu: ' + modeLabels[result.mode],
    moneyLine('Số tiền được yêu cầu', analysis.money_requested_vnd),
    moneyLine('Số tiền đã mất theo phân tích', analysis.money_lost_vnd),
    ...result.actions.map((item) => {
      const contact = item.verified ? contactHref(item) : null;
      return '- ' + plainMarkdown(item.title_vi) + (contact ? ' · ' + plainMarkdown(contact) : '');
    }),
    '',
    '## 2. Dòng thời gian để trình báo',
    ...(facts.length > 0 ? facts : ['- Chưa có tình tiết được trích xuất.']),
    '',
    '## 3. Danh mục chứng từ để đối chiếu bảo hiểm',
    '- Tin nhắn gốc và các mốc thời gian bạn ghi nhận được.',
    '- Biên lai giao dịch hoặc xác nhận từ đơn vị thanh toán, nếu có.',
    '- Xác nhận trình báo hoặc xác nhận đã liên hệ đơn vị hỗ trợ, nếu có.',
    '',
    'Chỉ hỗ trợ chuẩn bị hồ sơ, không kết luận quyền bồi thường.',
  ].join('\n');
  const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'hoso-' + result.incident_id + '.md';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function HelpPage() {
  const { call, session, report, setReport, demo, setDemo } = useWorkspace();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const view = search.get('view');
  const inMessages = view === 'messages' || view === 'assistant';
  const assistantTab = view === 'assistant';
  const { evidence, followup, messages, proxy, wallet, consent, result } = report;
  const update = (patch: Partial<typeof report>) => setReport((current) => ({ ...current, ...patch }));
  const [showLogin, setShowLogin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pageHeading = useRef<HTMLHeadingElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const evidenceField = useRef<HTMLTextAreaElement>(null);
  const submitting = useRef(false);
  const sameWorkspace = report.workspaceId === (session?.workspace_id ?? null);
  useWorkBlock(busy);

  useEffect(() => { pageHeading.current?.focus({ preventScroll: true }); }, [view]);

  async function analyze(event: FormEvent<HTMLFormElement>, reshare = false) {
    event.preventDefault();
    const message = (reshare ? messages.join('\n') : result ? followup : evidence).trim();
    if (submitting.current || !message) return;
    const share = Boolean(session && consent);
    if (reshare && !share) return;
    const body: Schema<'AnalyzeRequest'> = result && sameWorkspace && !reshare
      ? { text: '', is_proxy: proxy, incident_id: result.incident_id, followup_text: message, consent_handoff: share }
      : { text: result && !reshare ? [...messages, message].join('\n') : message, is_proxy: proxy, protect_wallet_id: session && wallet ? wallet : null, consent_handoff: share };
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      const value = await call<Schema<'AnalyzeResponse'>>('/v1/incidents/analyze', { method: 'POST', body });
      update({ result: value, workspaceId: session?.workspace_id ?? null,
        messages: reshare ? messages : [...messages, message], followup: '', evidence: '' });
      if (demo?.step === 1 && session && value.consent_handoff && value.protective_hold && proxy && wallet === 'W-LAN') {
        setDemo((current) => current ? { ...current, completed: Math.max(1, current.completed), incidentId: value.incident_id } : null);
      }
      window.requestAnimationFrame(() => resultHeading.current?.focus());
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  function restart() {
    setReport(emptyReport);
    setError('');
    if (inMessages) navigate('/help');
    else window.requestAnimationFrame(() => evidenceField.current?.focus());
  }

  if (inMessages) return <section className="phone-frame inbox">
    <div className="app-page-heading">
      <Link className="app-back" to="/" aria-label="Về trang chủ ví" />
      <div><p className="eyebrow">VietWallet Sandbox</p><h1 ref={pageHeading} tabIndex={-1}>Tin nhắn</h1></div>
    </div>
    <nav className="inbox-tabs" aria-label="Mục tin nhắn">
      <Link to="/help?view=messages" aria-current={assistantTab ? undefined : 'page'}>Tất cả</Link>
      <Link to="/help?view=assistant" aria-current={assistantTab ? 'page' : undefined}>Trợ lí</Link>
    </nav>
    <div className="phone-body stack">
      <div className="inbox-assistant"><h2>Trợ lí ScamRelay</h2><p className="muted">Kiểm tra tin nhắn đáng ngờ</p></div>
      {result || evidence ? <ul className="clean-list conversation-list"><li>
        <Link className="conversation-row" to="/help"><strong>{result ? incidentTitle(result.analysis.tactic_summary_vi) : 'Bản nháp'}</strong><p>{messages.at(-1) || evidence}</p>{result?.degraded && <small className="muted">Phân tích dùng chế độ dự phòng</small>}<span className="support-link">Mở lại cuộc trò chuyện</span></Link>
      </li></ul> : <div className="empty-state stack"><h2>Chưa có cuộc trò chuyện</h2><p className="muted">Dán tin nhắn đáng ngờ để nhận hướng dẫn bước tiếp theo.</p></div>}
      <button type="button" className="button primary" onClick={restart} disabled={busy}>{result || evidence ? 'Trò chuyện mới' : 'Kiểm tra tin nhắn'}</button>
    </div>
  </section>;

  return <section className="phone-frame conversation">
    <div className="app-page-heading">
      <Link className="app-back" to="/help?view=assistant" aria-label="Về mục Trợ lí trong Tin nhắn" />
      <div><p className="eyebrow">Kiểm tra tin nhắn</p><h1 ref={pageHeading} tabIndex={-1}>Trợ lí ScamRelay</h1></div>
    </div>
    <div className="phone-body stack">
      {!session && <div className="stack">
        <button type="button" className="button secondary" disabled={busy} onClick={() => setShowLogin((value) => !value)}
          aria-expanded={showLogin}>Đăng nhập để chia sẻ báo cáo với FraudOps</button>
        {showLogin && <LoginForm title="Đăng nhập để chia sẻ" />}
      </div>}
      {!result && <>
        <p className="chat-message chat-message--assistant">Bạn đang thấy điều gì đáng ngờ? Hãy dán đoạn chat hoặc kể ngắn gọn chuyện đã xảy ra.</p>
        <form onSubmit={analyze} className="panel stack chat-composer">
          <label>Đoạn chat hoặc mô tả<textarea ref={evidenceField} name="evidence" autoComplete="off" value={evidence} onChange={(event) => update({ evidence: event.target.value })}
            placeholder="Nhập hoặc dán nội dung cần kiểm tra" rows={4} maxLength={6000} required disabled={busy} /></label>
          <label className="check"><input type="checkbox" checked={proxy} onChange={(event) => update({ proxy: event.target.checked })} disabled={busy} />
            Tôi là người thân kích hoạt hộ</label>
          {session && <label>Yêu cầu tạm giữ bảo vệ ví<select value={wallet} onChange={(event) => update({ wallet: event.target.value })} disabled={busy}>
            <option value="">Chỉ nhận hướng dẫn</option>
            {demoWallets.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}
          </select></label>}
          {proxy && <p className="muted">Bạn có thể yêu cầu bảo vệ ví sandbox. Chỉ chủ ví xem được số dư và lịch sử giao dịch trong luồng ví.</p>}
          {session && <Consent checked={consent} onChange={(value) => update({ consent: value })} disabled={busy} />}
          <p className="privacy">Nội dung sẽ được xử lý bởi Google Gemini; vui lòng che thông tin cá nhân.</p>
          <ErrorNotice error={error} />
          <button className="button primary" disabled={!evidence.trim() || busy}>{busy ? 'Đang phân tích…' : 'Gửi để kiểm tra'}</button>
        </form>
      </>}
      {busy && <div className="panel stack loading" role="status"><p>Đang đọc đoạn chat… (tối đa 30 giây)</p><div /><div /></div>}
      {result && <>
        <details className="submitted-evidence"><summary>Nội dung vừa gửi</summary><p>{messages.at(-1)}</p></details>
        <section className="panel stack help-result" data-mode={result.mode} aria-labelledby="help-result">
          <h2 id="help-result" ref={resultHeading} tabIndex={-1}>{modeLabels[result.mode]}</h2>
          {result.degraded && <Notice tone="warning">Phân tích tự động tạm gián đoạn. Đang dùng hướng dẫn dự phòng.</Notice>}
          <div className="stack next-actions"><h3>Việc nên làm ngay</h3><p className="muted">Khuyến nghị cần bạn chủ động thực hiện.</p>
          <ol className="action-list">{result.actions.map((action) => {
            const href = action.verified ? contactHref(action) : null;
            return <li key={action.id}>
              <strong>{action.title_vi}</strong>
              {action.detail_vi && <p>{action.detail_vi}</p>}
              {href && <a className="button secondary" href={href} rel="noreferrer">{action.contact_type === 'tel' ? 'Gọi kênh chính thức' : 'Mở kênh chính thức'}</a>}
            </li>;
          })}</ol></div>
          {result.protective_hold && <div className="applied-measure stack"><h3>Biện pháp đã ghi nhận</h3><Notice tone="warning">
            Tại lần kiểm tra này: đã áp dụng {result.protective_hold.mode === 'COMPROMISE' ? 'khóa giao dịch đi' : 'chính sách tạm giữ bảo vệ'} cho {result.protective_hold.wallet_label}.
          </Notice><p className="muted">Thông tin tại lần phản hồi; ví được kiểm tra lại khi chuyển tiền.</p></div>}
          {incidentTitle(result.analysis.tactic_summary_vi) !== unclassifiedIncidentTitle && <details className="analysis-detail"><summary>Chi tiết nhận định</summary><p>{result.analysis.tactic_summary_vi}</p></details>}
          <button type="button" className="button secondary" onClick={() => exportReport(result)}>Tải bản tóm tắt</button>
        </section>
        {session && (!sameWorkspace || !result.consent_handoff) && <form onSubmit={(event) => void analyze(event, true)} className="panel stack">
          <h2>Chia sẻ báo cáo vừa nhận hướng dẫn</h2>
          <p>Chia sẻ nội dung đã nhập vào workspace đang đăng nhập. Cần đồng ý trước khi gửi.</p>
          <label>Yêu cầu tạm giữ bảo vệ ví<select value={wallet} onChange={(event) => update({ wallet: event.target.value })} disabled={busy}>
            <option value="">Chỉ chia sẻ báo cáo</option>
            {demoWallets.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}
          </select></label>
          <Consent checked={consent} onChange={(value) => update({ consent: value })} disabled={busy} />
          <p className="privacy">Nội dung sẽ được xử lý bởi Google Gemini; vui lòng che thông tin cá nhân.</p>
          <ErrorNotice error={error} />
          <button className="button primary" disabled={!consent || busy}>{busy ? 'Đang chia sẻ…' : 'Gửi báo cáo vào workspace'}</button>
        </form>}
        <form onSubmit={analyze} className="panel stack chat-composer">
          <h2>Thêm thông tin</h2>
          <label>Thông tin mới<textarea name="followup" autoComplete="off" value={followup} onChange={(event) => update({ followup: event.target.value })} required rows={3}
            maxLength={6000} disabled={busy} /></label>
          {result.consent_handoff && sameWorkspace
            ? <Notice tone="success">Đã chia sẻ hồ sơ với đội chống gian lận trong workspace demo.</Notice>
            : <p className="muted">Bạn vẫn có thể bổ sung tình tiết để nhận hướng dẫn.</p>}
          <p className="privacy">Nội dung sẽ được xử lý bởi Google Gemini; vui lòng che thông tin cá nhân.</p>
          <ErrorNotice error={error} />
          <button className="button primary" disabled={!followup.trim() || busy}>{busy ? 'Đang cập nhật…' : 'Cập nhật hồ sơ'}</button>
        </form>
        <button type="button" className="text-button self-start" onClick={restart} disabled={busy || Boolean(demo?.incidentId)}>Bắt đầu báo cáo khác</button>
      </>}
      <small className="muted">Dành cho người từ 18 tuổi.</small>
    </div>
  </section>;
}
