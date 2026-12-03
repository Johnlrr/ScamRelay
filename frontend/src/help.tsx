import { Accordion } from './accordion';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { sampleChats } from './demo-mocks';
import { chatArtifact } from './scenario-artifact';
import { messageOf, modeLabels, money, provenanceLabels, type Schema } from './api';
import { contactHref, emptyReport, ErrorNotice, Notice, useWorkBlock, useWorkspace } from './workspace';
import { incidentTitle, unclassifiedIncidentTitle } from './incident-title';
import { DemoNext } from './demo-guide';
import { ResponsiveDetail } from './responsive-surface';
import { InfoHint } from './info-hint';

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
    <p className="privacy">Không chia sẻ vẫn nhận được hướng dẫn.</p>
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
  const { evidence, followup, messages, proxy, wallet, consent, result } = report;
  const update = (patch: Partial<typeof report>) => setReport((current) => ({ ...current, ...patch }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [picker, setPicker] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const pageHeading = useRef<HTMLHeadingElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const evidenceField = useRef<HTMLTextAreaElement>(null);
  const submitting = useRef(false);
  const sameWorkspace = report.workspaceId === (session?.workspace_id ?? null);
  useWorkBlock(busy);

  useEffect(() => { pageHeading.current?.focus({ preventScroll: true }); }, []);

  async function analyze(event: FormEvent<HTMLFormElement>, reshare = false) {
    event.preventDefault();
    const message = (reshare ? messages.join('\n') : result ? followup : evidence).trim();
    if (submitting.current || !message) return;
    const share = Boolean(session && consent && (demo || reshare || result?.consent_handoff));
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
    window.requestAnimationFrame(() => evidenceField.current?.focus());
  }

  return <section className="task-page conversation stack">
    <div className="page-intro">
      <h1 ref={pageHeading} tabIndex={-1}>Kiểm tra dấu hiệu lừa đảo</h1>
      <p>Dán tin nhắn hoặc mô tả tình huống để nhận hướng dẫn xử lý.</p>
    </div>
    <div className="task-body stack">
      {!result && <>
        <form onSubmit={analyze} className="panel stack chat-composer">
          <label>Đoạn chat hoặc mô tả<textarea ref={evidenceField} name="evidence" autoComplete="off" value={evidence} onChange={(event) => update({ evidence: event.target.value })}
            placeholder="Dán đoạn chat hoặc mô tả tình huống…" rows={5} maxLength={6000} required disabled={busy} aria-describedby="processing-notice" /></label>
          <div className="chat-upload stack">
            <button type="button" className="button secondary self-start" aria-expanded={picker} disabled={busy} onClick={() => setPicker(value => !value)}>Tải ảnh đoạn chat lên</button>
            {picker && <fieldset className="sample-chat-picker"><legend>Chọn một ảnh chụp đoạn chat</legend>
              <div className="sample-chat-grid">{sampleChats.map(sample => <button key={sample.id} type="button" className="sample-chat" aria-pressed={picked === sample.id} disabled={busy} onClick={() => { setPicked(sample.id); setPicker(false); update({ evidence: sample.chat }); }}>
                <img src={'data:image/jpeg;base64,' + chatArtifact(sample.chat)} alt="" /><span>{sample.title}</span></button>)}</div>
              <p className="muted">Bản demo dùng ảnh chat mô phỏng và đọc phần chữ đi kèm. Sau này sản phẩm sẽ nhận ảnh chụp màn hình đoạn chat thật của người dùng.</p>
            </fieldset>}
            {picked && !picker && (() => { const sample = sampleChats.find(item => item.id === picked); return sample ? <figure className="wallet-chat-preview"><img src={'data:image/jpeg;base64,' + chatArtifact(sample.chat)} alt={'Ảnh chat mô phỏng: ' + sample.title} /><figcaption>Ảnh mô phỏng · nội dung chữ đã được điền vào ô trên để kiểm tra.</figcaption></figure> : null; })()}
          </div>
          <p className="privacy" id="processing-notice">Che thông tin cá nhân trước khi gửi. Nội dung được xử lý bởi Google Gemini.</p>
          <label className="check"><input type="checkbox" checked={proxy} onChange={(event) => update({ proxy: event.target.checked })} disabled={busy} />
            Tôi là người thân kích hoạt hộ</label>
          {session && <label>Yêu cầu tạm giữ bảo vệ ví<select value={wallet} onChange={(event) => update({ wallet: event.target.value })} disabled={busy}>
            <option value="">Chỉ nhận hướng dẫn</option>
            {demoWallets.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}
          </select></label>}
          {proxy && <p className="muted">Người thân chỉ yêu cầu bảo vệ ví; không được chuyển tiền, xem số dư/lịch sử hay gỡ bảo vệ.</p>}
          {session && demo && <Consent checked={consent} onChange={(value) => update({ consent: value })} disabled={busy} />}
          <ErrorNotice error={error} />
          <button className="button primary" disabled={!evidence.trim() || busy}>{busy ? 'Đang phân tích…' : 'Kiểm tra nội dung'}</button>
        </form>
      </>}
      {!result && <aside className="checking-context" aria-label="Cách kiểm tra nội dung"><div><span className="context-number">01 / Nhận diện</span><h2>Nhìn rõ lời yêu cầu.</h2><p>Dán tin nhắn hoặc mô tả sự việc. Hệ thống phân tích dấu hiệu thao túng và thông tin bạn cung cấp.</p></div><div><span className="context-number">02 / Hành động</span><h2>Biết việc cần làm.</h2><p>Nhận tối đa ba hướng dẫn trước mắt. Bạn quyết định có chia sẻ báo cáo để giúp bảo vệ người tiếp theo.</p></div></aside>}
      {busy && <div className="panel stack loading" role="status"><p>Đang đọc đoạn chat… (tối đa 30 giây)</p><div /><div /></div>}
      {result && <>
        <section className="panel stack help-result" data-mode={result.mode} aria-labelledby="help-result">
          <h2 id="help-result" ref={resultHeading} tabIndex={-1}>{modeLabels[result.mode]}</h2>
          {result.degraded && <Notice tone="warning">Phân tích gián đoạn, đang dùng hướng dẫn dự phòng.</Notice>}
          <div className="stack next-actions"><h3>Việc nên làm ngay</h3>
          <ol className="action-list">{result.actions.map((action) => {
            const href = action.verified ? contactHref(action) : null;
            return <li key={action.id}>
              <strong>{action.title_vi}</strong>
              {action.detail_vi && <p>{action.detail_vi}</p>}
              {href && <a className="button secondary" href={href} rel="noreferrer">{action.contact_type === 'tel' ? 'Gọi kênh chính thức' : 'Mở kênh chính thức'}</a>}
            </li>;
          })}</ol></div>
          {result.protective_hold && <div className="applied-measure stack"><div className="heading-with-info"><h3>Bảo vệ ví</h3>
            <InfoHint label="Giải thích biện pháp bảo vệ ví">
              <strong>{result.protective_hold.mode === 'COMPROMISE' ? 'Khóa giao dịch đi' : 'Tạm giữ bảo vệ'}</strong>
              <span>{result.protective_hold.mode === 'COMPROMISE'
                ? 'Giao dịch đi từ ví bị khóa do có dấu hiệu lộ thông tin hoặc quyền truy cập.'
                : 'Giao dịch tới người nhận mới được giữ để xác minh qua kênh chính thức. Người nhận quen và đơn vị thu đã xác minh vẫn theo các kiểm tra an toàn khác.'}</span>
              <span>Biện pháp này bảo vệ ví được chỉ định. Chia sẻ báo cáo và duyệt luật là bước riêng để bảo vệ người tiếp theo.</span>
              <span>Sandbox chỉ mô phỏng, không khóa hay giữ tiền trong tài khoản ngân hàng thật.</span>
            </InfoHint>
          </div><Notice tone="warning">
            Tại lần kiểm tra: đã {result.protective_hold.mode === 'COMPROMISE' ? 'khóa giao dịch đi' : 'áp dụng tạm giữ bảo vệ'} cho {result.protective_hold.wallet_label}.
          </Notice><p className="muted">Ví được kiểm tra lại khi chuyển tiền.</p></div>}
          <button type="button" className="button secondary" onClick={() => exportReport(result)}>Tải bản tóm tắt</button>
        </section>
        <div className="help-details">
        {session && (!sameWorkspace || !result.consent_handoff) && <ResponsiveDetail title="Chia sẻ báo cáo" trigger="Chia sẻ và tiếp sức" busy={busy}><form onSubmit={(event) => void analyze(event, true)} className="panel stack report-share-form">
          <h2>Chia sẻ báo cáo</h2>
          <label>Yêu cầu tạm giữ bảo vệ ví<select value={wallet} onChange={(event) => update({ wallet: event.target.value })} disabled={busy}>
            <option value="">Chỉ chia sẻ báo cáo</option>
            {demoWallets.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}
          </select></label>
          <Consent checked={consent} onChange={(value) => update({ consent: value })} disabled={busy} />
          <ErrorNotice error={error} />
          <button className="button primary" disabled={!consent || busy}>{busy ? 'Đang chia sẻ…' : 'Gửi báo cáo vào workspace'}</button>
        </form></ResponsiveDetail>}
        {result.consent_handoff && sameWorkspace && <section className="story-handoff stack" aria-label="Báo cáo được tiếp sức">
          <Notice tone="success">Đã chia sẻ hồ sơ với đội chống gian lận.</Notice>
          {!demo && <p className="muted">Luật cần được chuyên viên kiểm thử và duyệt trước khi áp dụng.</p>}
        </section>}
        <DemoNext step={1} />
        <ResponsiveDetail title="Thêm tình tiết" trigger="Thêm tình tiết" busy={busy}>
        <form onSubmit={analyze} className="panel stack chat-composer">
          <h2>Thêm thông tin</h2>
          <p className="muted">Bổ sung nếu đã lộ OTP, mật khẩu hoặc có tình tiết mới.</p>
          <p className="privacy">Che thông tin cá nhân trước khi gửi. Nội dung được xử lý bởi Google Gemini.</p>
          <label><span className="sr-only">Thông tin mới</span><textarea name="followup" autoComplete="off" value={followup} onChange={(event) => update({ followup: event.target.value })} required rows={3}
            maxLength={6000} disabled={busy} /></label>
          <ErrorNotice error={error} />
          <button className="button primary" disabled={!followup.trim() || busy}>{busy ? 'Đang cập nhật…' : 'Cập nhật hồ sơ'}</button>
        </form></ResponsiveDetail>
        <ResponsiveDetail title="Nhận định và nội dung đã gửi" trigger="Xem nhận định và bằng chứng" className="help-analysis">
          <div className="panel stack">
            {incidentTitle(result.analysis.tactic_summary_vi) !== unclassifiedIncidentTitle && <Accordion className="analysis-detail" title={<>Chi tiết nhận định</>}><p>{result.analysis.tactic_summary_vi}</p></Accordion>}
            <Accordion className="submitted-evidence" title={<>Nội dung vừa gửi</>}>{messages.map((text, index) => <p key={index}>{text}</p>)}</Accordion>
            {result.analysis.facts.length > 0 && <div className="stack"><h3>Tình tiết và nguồn thông tin</h3><ul className="clean-list fact-list">{result.analysis.facts.map((fact,index) => <li key={index}>{fact.text}<small>{provenanceLabels[fact.provenance]}</small></li>)}</ul></div>}
          </div>
        </ResponsiveDetail>
        </div>
        <button type="button" className="text-button self-start" onClick={restart} disabled={busy || Boolean(demo?.incidentId)}>Bắt đầu báo cáo khác</button>
      </>}
      <small className="muted">Dành cho người từ 18 tuổi.</small>
    </div>
  </section>;
}
