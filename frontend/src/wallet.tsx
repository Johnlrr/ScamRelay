import type { ReactNode } from 'react';
import { Accordion } from './accordion';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, dateTime, decisionLabels, messageOf, money, type Schema } from './api';
import { PurposeChoices } from './purpose-question';
import { Icon } from './icon';
import { InfoHint } from './info-hint';
import { useAgentFeatures } from './role-switch';
import { recordTransferResult } from './transfer-learning';
import { DemoNext } from './demo-guide';
import { TransferComparison } from './transfer-comparison';
import { ResponsiveDetail, Surface } from './responsive-surface';
import { ContactLinks, ErrorNotice, Notice, useWorkBlock, useWorkspace } from './workspace';

type Transfer = Schema<'TransferRequest'>;
type Result = Schema<'EvaluateResponse'> | Schema<'SubmitChallengeResponse'>;
export type WalletPrefill = Transfer & { nonce: number; submit?: boolean };

export function WalletPage({ prefill, attachment }: { prefill?: WalletPrefill; attachment?: ReactNode } = {}) {
  const { session } = useWorkspace();
  return <section className="task-page wallet-page stack">
    <div className="page-intro">
      <h1 tabIndex={-1}>Ví thử nghiệm</h1>
      <p>Thử chuyển tiền và xem cách ScamRelay bảo vệ giao dịch. Số dư và tiền chuyển đều là mô phỏng.</p>
    </div>
    <div className="task-body">{session ? <WalletExperience prefill={prefill} attachment={attachment} /> : <div className="panel stack"><p className="muted" role="status">Đang chuẩn bị không gian demo…</p></div>}</div>
  </section>;
}

// One controller and one rendered experience for the desktop frame and mobile.
function WalletExperience({ prefill, attachment }: { prefill?: WalletPrefill; attachment?: ReactNode }) {
  const features = useAgentFeatures();
  const { call, revision, session, lastTransfer, rememberTransfer, demo, setDemo } = useWorkspace();
  const guidedTransfer = demo ? demo.transfer : lastTransfer;
  const [wallets, setWallets] = useState<Schema<'WalletsResponse'> | null>(null);
  const [walletId, setWalletId] = useState(guidedTransfer?.wallet_id ?? 'W-HUNG');
  const [recipient, setRecipient] = useState(guidedTransfer?.to_account_id ?? '');
  const [amount, setAmount] = useState(guidedTransfer ? String(guidedTransfer.amount_vnd) : '');
  const [note, setNote] = useState(guidedTransfer?.transfer_note ?? '');
  const [evaluation, setEvaluation] = useState<Schema<'EvaluateResponse'> | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [compare, setCompare] = useState(true);
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [option, setOption] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [challengeError, setChallengeError] = useState('');
  const [reported, setReported] = useState('');
  const [balanceBefore, setBalanceBefore] = useState<number | null>(null);
  const [balanceAfter, setBalanceAfter] = useState<number | null>(null);
  const [balanceStale, setBalanceStale] = useState(false);
  const [balanceError, setBalanceError] = useState('');
  const [transaction, setTransaction] = useState<Schema<'TransactionView'> | null>(null);
  const [receiptError, setReceiptError] = useState('');
  const [submittedTransfer, setSubmittedTransfer] = useState<Transfer | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const consumedPrefill = useRef<number | null>(null);
  const transferRef = useRef<Transfer | null>(null);
  const formButton = useRef<HTMLButtonElement>(null);
  const resumeButton = useRef<HTMLButtonElement>(null);
  const statusRef = useRef<HTMLHeadingElement>(null);
  const firstOption = useRef<HTMLInputElement>(null);
  const submitLock = useRef(false);
  const refreshEpoch = useRef(0);
  const challenge = !result ? evaluation?.challenge : null;
  const expired = challenge ? Date.parse(challenge.expires_at) <= now : false;
  const pending = Boolean(challenge && !expired);
  const wallet = wallets?.wallets.find((row) => row.id === walletId);
  const guidedReady = !demo || (demo.step === 2 && demo.completed < 2) || (demo.step === 5 && demo.completed < 5);
  const formLocked = busy || pending || Boolean(demo);
  useWorkBlock(busy, false, pending);
  useEffect(() => {
    if (!prefill || consumedPrefill.current === prefill.nonce || demo || busy || pending || (prefill.submit && !wallets)) return;
    consumedPrefill.current = prefill.nonce;
    setWalletId(prefill.wallet_id); setRecipient(prefill.to_account_id); setAmount(String(prefill.amount_vnd)); setNote(prefill.transfer_note);
    setResult(null); setEvaluation(null); setError(''); setBalanceStale(false); setReported('');
    window.requestAnimationFrame(() => frame.current?.querySelector<HTMLInputElement>('input[name="amount"]')?.focus({ preventScroll: true }));
    // Chỉ Judge gắn submit sau thao tác rõ ràng “Vẫn chuyển”; mỗi nonce dùng một lần.
    if (prefill.submit) void evaluate({ wallet_id: prefill.wallet_id, to_account_id: prefill.to_account_id, amount_vnd: prefill.amount_vnd, transfer_note: prefill.transfer_note });
  }, [prefill?.nonce, Boolean(wallets)]);

  useEffect(() => {
    let active = true;
    call<Schema<'WalletsResponse'>>('/v1/wallets').then((data) => {
      if (active) setWallets(data);
    }).catch((cause) => {
      if (active) setError(messageOf(cause));
    });
    return () => { active = false; };
    // The workspace revision represents login, logout or a demo reset.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision]);

  useEffect(() => {
    if (!challenge) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [challenge]);

  async function refreshWallets(id: string, txId?: string) {
    const epoch = ++refreshEpoch.current;
    setBalanceAfter(null);
    try {
      const data = await call<Schema<'WalletsResponse'>>('/v1/wallets');
      if (epoch !== refreshEpoch.current) return;
      setWallets(data);
      const current = data.wallets.find((item) => item.id === id);
      if (!current) throw new Error('Chưa cập nhật được số dư của ví gửi.');
      setBalanceAfter(current.balance_vnd);
      setBalanceStale(false);
      setBalanceError('');
    } catch (cause) {
      if (epoch !== refreshEpoch.current) return;
      setBalanceStale(true);
      setBalanceError('Số dư chưa cập nhật. ' + messageOf(cause));
    }
    if (txId) {
      setReceiptError('');
      try {
        const rows = await call<Schema<'TransactionView'>[]>('/v1/wallets/' + encodeURIComponent(id) + '/transactions');
        if (epoch !== refreshEpoch.current) return;
        const current = rows.find((item) => item.id === txId && item.wallet_id === id);
        if (!current) throw new Error('Chi tiết biên lai chưa cập nhật.');
        setTransaction(current);
        if (!demo && session) recordTransferResult(session.workspace_id + ':' + revision, current);
      } catch (cause) { if (epoch === refreshEpoch.current) setReceiptError(messageOf(cause)); }
    }
  }

  async function evaluate(body: Transfer) {
    if (submitLock.current || pending || !guidedReady) return;
    submitLock.current = true;
    setBusy(true);
    setError('');
    setChallengeError('');
    setReported('');
    setEvaluation(null);
    setResult(null);
    refreshEpoch.current++;
    setOpen(false);
    setBalanceBefore(balanceStale ? null : wallets?.wallets.find((item) => item.id === body.wallet_id)?.balance_vnd ?? null);
    setBalanceAfter(null);
    setTransaction(null);
    setReceiptError('');
    setSubmittedTransfer(body);
    transferRef.current = body;
    try {
      const data = await call<Schema<'EvaluateResponse'>>('/v1/gateway/evaluate-transfer', { method: 'POST', body });
      rememberTransfer(body);
      setEvaluation(data);
      if (data.challenge) {
        setNow(Date.now());
        setOption('');
        setOpen(true);
      } else {
        setResult(data);
        if (demo?.step === 2 && data.status === 'FINAL' && data.decision) {
          setDemo((current) => current ? { ...current, completed: Math.max(2, current.completed), transfer: body, beforeDecision: data.decision } : null);
        }
        if (demo?.step === 5) setError('Giao dịch chưa bật câu hỏi của luật demo. Kiểm tra luật ở trang Quản trị viên rồi thử lại.');
        await refreshWallets(body.wallet_id, data.tx_id);
        window.requestAnimationFrame(() => statusRef.current?.focus());
      }
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      submitLock.current = false;
      setBusy(false);
    }
  }

  function transfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void evaluate({ wallet_id: walletId, to_account_id: recipient, amount_vnd: Number(amount), transfer_note: note });
  }

  function replay() {
    if (!lastTransfer) return;
    setWalletId(lastTransfer.wallet_id);
    setRecipient(lastTransfer.to_account_id);
    setAmount(String(lastTransfer.amount_vnd));
    setNote(lastTransfer.transfer_note ?? '');
    void evaluate(lastTransfer);
  }

  async function answer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!challenge || expired || !option || submitLock.current) return;
    submitLock.current = true;
    setBusy(true);
    setChallengeError('');
    const body: Schema<'SubmitChallengeRequest'> = { challenge_id: challenge.challenge_id, option_id: option };
    try {
      const value = await call<Schema<'SubmitChallengeResponse'>>('/v1/gateway/submit-challenge', { method: 'POST', body });
      setResult(value);
      if (demo?.step === 5 && evaluation?.matched_rule_id === demo.ruleId) {
        setDemo((current) => current ? { ...current, completed: 5, afterDecision: value.decision } : null);
      }
      setOpen(false);
      await refreshWallets(transferRef.current?.wallet_id ?? walletId, value.tx_id);
    } catch (cause) {
      setChallengeError(messageOf(cause));
      if (cause instanceof ApiError && ['CHALLENGE_EXPIRED', 'CHALLENGE_USED', 'CHALLENGE_NOT_FOUND', 'TX_NOT_PENDING'].includes(cause.code)) {
        setOpen(false);
        setEvaluation(null);
        setError(messageOf(cause));
        await refreshWallets(transferRef.current?.wallet_id ?? walletId);
      }
    } finally {
      submitLock.current = false;
      setBusy(false);
      window.requestAnimationFrame(() => statusRef.current?.focus());
    }
  }

  async function feedback() {
    if (!result || submitLock.current) return;
    submitLock.current = true;
    setBusy(true);
    setError('');
    try {
      const body: Schema<'FeedbackRequest'> = { tx_id: result.tx_id, kind: 'FALSE_POSITIVE' };
      const data = await call<Schema<'FeedbackResponse'>>('/v1/gateway/feedback', { method: 'POST', body });
      setReported(data.message_vi);
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      submitLock.current = false;
      setBusy(false);
    }
  }

  const decision = result?.decision;
  const paid = decision === 'ALLOW' || decision === 'ALLOW_WITH_WARNING';
  // Khi tiền đã được giữ lại, lời giải thích và kênh chính thức đứng trước; nút xem lại chỉ là thao tác phụ.
  const reviewButton = (tone: 'primary' | 'secondary') => <button type="button" className={'button ' + tone} disabled={busy}
    onClick={() => { setResult(null); setEvaluation(null); setError(''); window.requestAnimationFrame(() => formButton.current?.focus()); }}>Xem lại giao dịch</button>;
  const receipt = <div className="receipt-details stack">
    <dl>
      <div><dt>Biên lai</dt><dd><code>{result?.receipt_id ?? 'Chưa có biên lai'}</code></dd></div>
      <div><dt>Số tiền yêu cầu</dt><dd>{transaction ? money(transaction.amount_vnd) : 'Chưa cập nhật'}</dd></div>
      <div><dt>Người nhận</dt><dd>{transaction?.to_account_id ?? 'Chưa cập nhật'}</dd></div>
      <div><dt>Nội dung</dt><dd>{transaction ? transaction.transfer_note || 'Không có nội dung' : 'Chưa cập nhật'}</dd></div>
      {transaction && <div><dt>Thời điểm</dt><dd>{dateTime(transaction.created_at)}</dd></div>}
    </dl>
    <ErrorNotice error={receiptError} />
    {receiptError && <button className="button secondary" type="button" disabled={busy} onClick={() => void refreshWallets(submittedTransfer!.wallet_id, result?.tx_id)}>Làm mới biên lai</button>}
  </div>;
  const comparison = <div className="wallet-comparison panel stack">
    <div className="comparison-heading"><h2>Cùng một giao dịch</h2>
      <InfoHint label="Giải thích so sánh hai lớp bảo vệ">
        <strong>Kiểm tra hành vi</strong>
        <span>Lớp kiểm tra nền dựa trên số tiền, người nhận mới, tuổi tài khoản, tần suất chuyển và từ khóa đã biết.</span>
        <strong>ScamRelay</strong>
        <span>Giữ mức bảo vệ của lớp nền, bổ sung luật từ báo cáo đã được chuyên viên duyệt và tín hiệu tài khoản nhận.</span>
        <span>Hai kết quả áp dụng cho cùng một giao dịch mô phỏng, không phải hai lần chuyển tiền.</span>
      </InfoHint>
    </div>
    <p className="muted">Đối chiếu kiểm tra hành vi với bảo vệ bổ sung từ báo cáo đã duyệt.</p>
    <label className="check"><input type="checkbox" checked={compare} onChange={(event) => setCompare(event.target.checked)} /> Hiện so sánh hai lớp bảo vệ</label>
    {submittedTransfer && <dl className="comparison-transfer">
      <div><dt>Số tiền đề nghị</dt><dd>{money(submittedTransfer.amount_vnd)}</dd></div>
      <div><dt>Người nhận</dt><dd>{submittedTransfer.to_account_id}</dd></div>
      <div><dt>Nội dung</dt><dd>{submittedTransfer.transfer_note || 'Không có nội dung'}</dd></div>
    </dl>}
    {lastTransfer && !demo && <Accordion className="wallet-test-tools" title={<>Công cụ kiểm thử</>}><div className="wallet-tools">
      <button type="button" className="text-button" onClick={replay} disabled={busy || pending}>Chạy lại giao dịch vừa rồi</button>
    </div></Accordion>}
    {compare && !evaluation && <p className="comparison-empty muted">Chuyển thử để xem quyết định của từng lớp bảo vệ.</p>}
    {compare && evaluation && <div className="comparison" aria-label="So sánh quyết định">
      <div><small>Kiểm tra hành vi</small><strong>{decisionLabels[evaluation.baseline.as_final]}</strong></div>
      <div><small>ScamRelay</small><strong>{decision ? decisionLabels[decision] : expired ? 'Câu hỏi đã hết hạn' : 'Chờ xác nhận mục đích'}</strong></div>
    </div>}
    <TransferComparison />
    {evaluation?.rule_active_for_seconds != null && <Notice>Luật mới có hiệu lực {evaluation.rule_active_for_seconds < 60 ? 'chưa đầy một phút' : Math.floor(evaluation.rule_active_for_seconds / 60) + ' phút'} trước.</Notice>}
  </div>;

  return <div className="wallet-layout">
    <div className="wallet-device" ref={frame}>
      <div className="wallet-hardware" aria-hidden="true"><span /></div>
      <div className="wallet-brand"><span className="brand-mark"><Icon name="wallet" /></span>VietWallet <small>Sandbox</small></div>
      <div className="stack wallet-flow">
        {!result && <h1>Chuyển tiền</h1>}
        {!result && <div className="wallet-account stack" aria-busy={!wallets && !error}>
          <label>Ví gửi<select value={walletId} onChange={(event) => { setWalletId(event.target.value); setBalanceStale(false); }} required disabled={!wallets || formLocked}>
            {wallets ? wallets.wallets.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)
              : <option value={walletId}>{error ? 'Chưa tải được ví' : 'Đang tải ví…'}</option>}
          </select></label>
          <div className="balance-card"><small>Số dư mô phỏng{wallet ? ' · ' + wallet.label : ''}</small><strong>{wallet ? balanceStale ? 'Chưa cập nhật' : money(wallet.balance_vnd) : '—'}</strong></div>
        </div>}
        {wallet?.protective_hold_notice && <Notice tone="warning">{wallet.protective_hold_notice}</Notice>}
        {!result && <form className="wallet-form panel stack" onSubmit={transfer}>
          <h3 className="sr-only">Thông tin giao dịch</h3>
          <label>Người nhận<select value={recipient} onChange={(event) => setRecipient(event.target.value)} required disabled={formLocked}>
            <option value="">Chọn người nhận</option>
            {wallets?.accounts.map((account) => <option key={account.id} value={account.id}>{account.display_name}</option>)}
          </select></label>
          <label>Số tiền (đ)<input name="amount" autoComplete="off" type="number" inputMode="numeric" min={1} max={50000000} step={1} value={amount}
            onChange={(event) => setAmount(event.target.value)} required disabled={formLocked} placeholder="1.200.000" /></label>
          <label>Nội dung chuyển khoản <span className="optional">Không bắt buộc</span><input name="transfer-note" autoComplete="off" value={note} maxLength={120}
            onChange={(event) => setNote(event.target.value)} disabled={formLocked} placeholder="Nhập nội dung giao dịch" /></label>
          {attachment}
          <button ref={formButton} className="button primary" disabled={!wallet || busy || pending || !guidedReady}>{busy ? 'Đang xử lý…' : 'Kiểm tra và chuyển'}</button>
        </form>}
        <ErrorNotice error={error} />
        <ErrorNotice error={balanceError} />
        {balanceStale && <button type="button" className="button secondary" disabled={busy} onClick={() => void refreshWallets(submittedTransfer?.wallet_id ?? walletId, result?.tx_id)}>Làm mới số dư</button>}
        {!wallets && error && <button type="button" className="button secondary" onClick={() => void refreshWallets(walletId)}>Tải lại ví</button>}
        {pending && !open && <Notice tone="warning">Giao dịch đang chờ xác nhận. <button ref={resumeButton} type="button" className="text-button" onClick={() => setOpen(true)}>Mở lại câu hỏi</button></Notice>}
        {expired && <Notice tone="warning">Câu hỏi đã hết hạn. Kiểm tra lại giao dịch để tiếp tục.</Notice>}
        {result && decision && <section className={'panel stack outcome ' + (paid ? 'outcome--paid' : 'outcome--hold')}
          data-decision={decision} aria-labelledby="outcome-title">
          <span className="receipt-emblem"><Icon name={paid ? 'check' : decision === 'BLOCK' ? 'lock' : decision === 'HOLD_15M' ? 'clock' : 'shield'} /></span>
          <h2 id="outcome-title" ref={statusRef} tabIndex={-1}>{decisionLabels[decision]}</h2>
          <strong className="receipt-amount">{paid ? transaction ? money(transaction.amount_vnd) : 'Đang cập nhật biên lai…' : '0 đ rời ví'}</strong>
          <dl className="balance-proof"><div><dt>Số dư trước</dt><dd>{balanceBefore == null ? 'Chưa cập nhật' : money(balanceBefore)}</dd></div>
            <div className="balance-card"><dt>Số dư sau</dt><dd><strong>{balanceAfter == null ? 'Chưa cập nhật' : money(balanceAfter)}</strong></dd></div></dl>
          {paid && reviewButton('primary')}
          {result.message_vi && <p>{result.message_vi}</p>}
          {'tactic_alert_vi' in result && result.tactic_alert_vi && <p>{result.tactic_alert_vi}</p>}
          {!paid && 'tactic_alert_vi' in result && result.tactic_alert_vi && <section className="scam-steps" aria-labelledby="scam-steps-title">
            <h3 id="scam-steps-title">Đã có người bị lừa với thủ đoạn này</h3>
            <p>Thủ đoạn khớp với báo cáo đã được chuyên viên xác nhận. Làm ngay 3 bước:</p>
            <ol>
              <li><strong>Tạm ngưng liên lạc.</strong> Không trả lời, không bấm link, không chuyển thêm tiền theo hướng dẫn của người đó.</li>
              <li><strong>Giữ bí mật.</strong> Không đọc mã OTP, mật khẩu, không cài ứng dụng họ gửi.</li>
              <li><strong>Xác minh qua kênh chính thức</strong> bên dưới trước khi làm bất cứ điều gì.</li>
            </ol>
          </section>}
          <ContactLinks channels={result.official_channels} />
          {paid && features.agent_cases && !demo && <Link className="button secondary" aria-disabled={busy} onClick={event=>{if(busy)event.preventDefault();}} to={'/wallet/history?wallet='+encodeURIComponent(walletId)+'&transaction='+encodeURIComponent(result.tx_id)}>Báo cáo bị lừa</Link>}
          {!paid && <>
            {result.retry_after && <p className="muted">Có thể thử lại sau {dateTime(result.retry_after)}.</p>}
            {reviewButton('secondary')}
          </>}
          {evaluation?.matched_rule_id && !reported && <button type="button" className="text-button" disabled={busy} onClick={feedback}>Báo nhầm</button>}
          {reported && <Notice tone="success">{reported}</Notice>}
        </section>}
        {result && <ResponsiveDetail title="Chi tiết biên lai" className="wallet-receipt-details" busy={busy}>{receipt}</ResponsiveDetail>}
        {result && <DemoNext step={demo?.step === 2 ? 2 : 5} />}
      </div>
      <footer>Dữ liệu tổng hợp · Chỉ mô phỏng</footer>
    </div>
    <ResponsiveDetail title="Cùng một giao dịch" trigger="Xem so sánh" busy={busy}>{comparison}</ResponsiveDetail>
    {challenge && <Surface open={open} onOpenChange={setOpen} busy={busy} title={challenge.question_vi} className="challenge-dialog" anchor={frame}
      onOpenAutoFocus={(event) => { if (firstOption.current) { event.preventDefault(); firstOption.current.focus(); } }}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        window.requestAnimationFrame(() => (statusRef.current ?? resumeButton.current ?? formButton.current)?.focus());
      }}>
      <form onSubmit={answer} className="challenge-form"><div className="challenge-scroll stack">
        {challenge.context_notice_vi && <p className="context-notice">{challenge.context_notice_vi}</p>}
        <PurposeChoices question={challenge} selection={{ value: option, onChange: setOption, disabled: busy || expired, firstOption }} />
        <ErrorNotice error={challengeError} />
      </div><div className="challenge-footer stack">
        <p id="challenge-submit-description" className="muted">Nếu được phép, tiền sẽ được chuyển ngay khi xác nhận.</p>
        <small className="muted">{expired ? 'Câu hỏi đã hết hạn.' : 'Hết hạn lúc ' + dateTime(challenge.expires_at)}</small>
        <button className="button primary" aria-describedby="challenge-submit-description" disabled={!option || busy || expired}>{busy ? 'Đang xác nhận…' : 'Xác nhận mục đích'}</button>
      </div></form>
    </Surface>}
  </div>;
}
