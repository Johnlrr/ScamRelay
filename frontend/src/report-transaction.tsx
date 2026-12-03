import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiError, dateTime, decisionLabels, messageOf, money, modeLabels, type Schema } from './api';
import { MOCK_AGENT } from './agent-api';
import { recordReportedTransfer } from './transfer-learning';
import { Surface } from './responsive-surface';
import { useAgentApi } from './role-switch';
import { contactHref, ErrorNotice, Notice, useWorkBlock, useWorkspace } from './workspace';
import { mockHistory, rememberCaseImage, sampleChats } from './demo-mocks';
import { chatArtifact } from './scenario-artifact';

export async function readEvidenceImage(file: File): Promise<string> {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 8_000_000) throw new Error('Chọn ảnh JPG, PNG hoặc WebP, tối đa 8 MB.');
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1400 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(image.width * scale)); canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d'); if (!context) throw new Error('Không đọc được ảnh. Hãy nhập mô tả bằng chữ.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', .82).split(',')[1];
  } finally { image.close(); }
}

export function TransactionHistoryPage() {
  const { call } = useWorkspace();
  const [search, setSearch] = useSearchParams();
  const [wallets, setWallets] = useState<Schema<'WalletsResponse'> | null>(null);
  const [error, setError] = useState('');
  const walletId = search.get('wallet') || 'W-LAN';
  useEffect(() => { let active=true; void call<Schema<'WalletsResponse'>>('/v1/wallets').then(value=>{if(active)setWallets(value);}).catch(cause=>{if(active)setError(messageOf(cause));});return()=>{active=false;}; }, []);
  return <section className="task-page stack"><div className="page-intro"><h1 tabIndex={-1}>Lịch sử giao dịch</h1><p>Xem giao dịch đã thực hiện và báo cáo nếu phát hiện dấu hiệu lừa đảo.</p></div>
    <ErrorNotice error={error}/><label className="history-wallet-select">Ví gửi<select value={walletId} disabled={!wallets} onChange={event=>setSearch({wallet:event.target.value})}>{wallets?.wallets.map(wallet=><option key={wallet.id} value={wallet.id}>{wallet.label}</option>)}</select></label>
    <TransactionHistory walletId={walletId} changeKey="" suspended={!wallets} reportId={search.get('transaction')} onReportClose={()=>{const next=new URLSearchParams(search);next.delete('transaction');setSearch(next,{replace:true});}} />
  </section>;
}

export function TransactionHistory({ walletId, changeKey, suspended, reportId, onReportClose }: { walletId: string; changeKey: string; suspended: boolean; reportId?: string | null; onReportClose?: () => void }) {
  const { call, revision } = useWorkspace();
  const [rows, setRows] = useState<Schema<'TransactionView'>[] | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [report, setReport] = useState<Schema<'TransactionView'> | null>(null);
  useEffect(() => {
    let active = true; setRows(null); setError(''); setReport(null);
    if (suspended) return () => { active = false; };
    void call<Schema<'TransactionView'>[]>('/v1/wallets/' + encodeURIComponent(walletId) + '/transactions')
      .then(value => { if (active) { setRows(value); if(reportId)setReport(value.find(row=>row.id===reportId && row.status==='COMMITTED')??null); } }).catch(cause => { if (active) setError(messageOf(cause)); });
    return () => { active = false; };
  }, [walletId, changeKey, revision, retry, suspended, reportId]);
  return <section className="transaction-history stack" aria-labelledby="history-title">
    <div className="heading-with-info"><h2 id="history-title">Giao dịch trong ví</h2><button className="button quiet compact" type="button" disabled={suspended} onClick={() => setRetry(value => value + 1)}>Làm mới</button></div>
    <p className="history-guidance">Đã chuyển rồi mới phát hiện? Chọn giao dịch thành công → báo cáo → gửi bằng chứng và đồng ý chuyển hồ sơ cho chuyên viên.</p>
    <ErrorNotice error={error} />
    {!rows && !error && <p role="status">Đang tải lịch sử…</p>}
    {rows?.length === 0 && <p className="muted">Chưa có giao dịch trong ví này.</p>}
    {rows?.map(row => <article className="history-row" key={row.id}>
      <div><h3>{row.transfer_note || 'Không có nội dung'}</h3><p className="muted">{dateTime(row.created_at)} · {row.to_account_id}</p></div>
      <div><strong>{money(row.amount_vnd)}</strong><p>{row.decision ? decisionLabels[row.decision] : 'Đang chờ xử lý'}</p></div>
      {row.status === 'COMMITTED' && <button className="button danger compact report-scam-button" type="button" onClick={() => setReport(row)}>Báo cáo bị lừa</button>}
    </article>)}
    {rows && (mockHistory[walletId] ?? []).map(row => <article className="history-row history-row--mock" key={row.id}>
      <div><h3>{row.note} <span className="simulation-chip">Mô phỏng</span></h3><p className="muted">{row.daysAgo} ngày trước · {row.to}</p></div>
      <div><strong>{money(row.amount)}</strong><p>{row.result}</p></div>
      <span className="muted history-mock-hint">Giao dịch mẫu để lịch sử không trống, không báo cáo được.</span>
    </article>)}
    {report && <ReportTransaction transaction={report} onClose={() => {setReport(null);onReportClose?.();}} />}
  </section>;
}

function ReportTransaction({ transaction, onClose }: { transaction: Schema<'TransactionView'>; onClose: () => void }) {
  const { call, session, revision } = useWorkspace();
  const api = useAgentApi();
  const [description, setDescription] = useState('');
  const [consent, setConsent] = useState(true);
  const [image, setImage] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Schema<'AnalyzeResponse'> | null>(null);
  const [caseId, setCaseId] = useState('');
  const lock = useRef(false);
  useWorkBlock(busy || reading);

  async function share(analysis: Schema<'AnalyzeResponse'>) {
    if (!consent || !analysis.consent_handoff) return;
    try {
      const record = await api.createCase({ incident_id: analysis.incident_id, transaction_id: transaction.id, source: 'POST_TX_REPORT' });
      setCaseId(record.case_id);
      if (image) rememberCaseImage(record.case_id, image);
      if (session) recordReportedTransfer(session.workspace_id + ':' + revision, transaction, record.case_id);
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === 'CASE_EXISTS') {
        const existing = cause.details[0];
        if(existing && typeof existing==='object' && 'case_id' in existing && typeof existing.case_id==='string') { setCaseId(existing.case_id); if(session)recordReportedTransfer(session.workspace_id+':'+revision,transaction,existing.case_id);return; }
      }
      throw cause;
    }
  }
  async function submit(event?: FormEvent) {
    event?.preventDefault(); if (lock.current || reading || (!result && !description.trim())) return;
    lock.current = true; setBusy(true); setError('');
    try {
      const analysis = result ?? await call<Schema<'AnalyzeResponse'>>('/v1/incidents/analyze', { method: 'POST', body: {
        text: description.trim() + '\nNội dung giao dịch đã chuyển: ' + (transaction.transfer_note || '(trống)') + '\nSố tiền: ' + transaction.amount_vnd + ' đồng.',
        image_base64: image, consent_handoff: consent, protect_wallet_id: transaction.wallet_id, is_proxy: false,
      } satisfies Schema<'AnalyzeRequest'> });
      setResult(analysis); await share(analysis);
    } catch (cause) { setError(messageOf(cause)); }
    finally { lock.current = false; setBusy(false); }
  }
  return <Surface open onOpenChange={open => { if (!open) onClose(); }} busy={busy || reading} title="Báo cáo giao dịch" className="transaction-report">
    <p>{money(transaction.amount_vnd)} · {transaction.transfer_note || 'Không có nội dung'}</p>
    {!result ? <form className="stack" onSubmit={submit}>
      <label>Mô tả sự việc<textarea rows={4} maxLength={5000} required value={description} disabled={busy} onChange={event => setDescription(event.target.value)} /></label>
      <label>Ảnh chụp đoạn chat hoặc bằng chứng (tùy chọn)<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || reading} onChange={async event => {
        const file = event.target.files?.[0]; setImage(null); setError(''); if (!file) return;
        setReading(true); try { setImage(await readEvidenceImage(file)); } catch (cause) { setError(messageOf(cause)); } finally { setReading(false); }
      }} /></label>
      <fieldset className="sample-chat-picker"><legend>Hoặc chọn ảnh chụp đoạn chat mẫu</legend>
        <div className="sample-chat-grid">{sampleChats.map(sample => { const shot = chatArtifact(sample.chat); return <button key={sample.id} type="button" className="sample-chat" aria-pressed={image === shot} disabled={busy || reading} onClick={() => setImage(image === shot ? null : shot)}>
          <img src={'data:image/jpeg;base64,' + shot} alt="" /><span>{sample.title}</span></button>; })}</div>
        <p className="muted">Ảnh mẫu là mô phỏng. Bản thật sẽ nhận ảnh chụp màn hình đoạn chat của chính người dùng.</p>
      </fieldset>
      {image && <figure className="risk-image-preview"><img src={'data:image/jpeg;base64,' + image} alt="Ảnh đoạn chat sẽ gửi kèm báo cáo" /><figcaption>Ảnh này được gửi kèm báo cáo và hiện trong hồ sơ của quản trị viên.</figcaption></figure>}
      <p className="privacy">Che thông tin cá nhân trước khi gửi. Nội dung được xử lý bởi Google Gemini.</p>
      <label className="check"><input type="checkbox" checked={consent} disabled={busy} onChange={event => setConsent(event.target.checked)} /> Đồng ý chuyển hồ sơ cho quản trị viên</label>
      <p className="muted">Bỏ chọn vẫn nhận được hướng dẫn hỗ trợ.</p>
      <ErrorNotice error={error} />
      <button className="button primary" disabled={busy || reading || !description.trim()}>{reading ? 'Đang đọc ảnh…' : busy ? 'Đang gửi báo cáo…' : 'Gửi báo cáo'}</button>
    </form> : <div className="stack" aria-live="polite">
      <h3>{modeLabels[result.mode]}</h3>
      {result.degraded && <Notice tone="warning">Một phần dùng phân tích dự phòng.</Notice>}
      <ol className="action-list">{result.actions.slice(0, 3).map(action => {
        const href = action.verified ? contactHref(action) : null;
        return <li key={action.id}><strong>{action.title_vi}</strong><p>{action.detail_vi}</p>{href && <a className="button secondary" href={href} rel="noreferrer">Mở kênh chính thức</a>}</li>;
      })}</ol>
      <p>Giữ bằng chứng: chụp màn hình, không xóa tin nhắn.</p>
      {caseId ? <div className="stack"><p>Mã hồ sơ: <code>{caseId}</code>{MOCK_AGENT && <span className="simulation-chip">Mô phỏng</span>}</p><Link className="button primary" to={'/ops/cases/' + encodeURIComponent(caseId)}>Theo dõi hồ sơ</Link></div>
        : <p className="muted">{consent ? 'Hướng dẫn đã sẵn sàng. Hồ sơ chưa được chuyển thành công.' : 'Bạn chưa đồng ý chia sẻ; không tạo hồ sơ cho quản trị viên.'}</p>}
      <ErrorNotice error={error} />
      {error && consent && result.consent_handoff && !caseId && <button className="button secondary" type="button" disabled={busy} onClick={() => void submit()}>Thử gửi hồ sơ lại</button>}
    </div>}
  </Surface>;
}
