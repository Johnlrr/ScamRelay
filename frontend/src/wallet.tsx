import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, dateTime, decisionLabels, messageOf, money, type Schema } from './api';
import { PurposeChoices } from './purpose-question';
import { Icon } from './icon';
import { DemoNext } from './demo-guide';
import { TransferComparison } from './transfer-comparison';
import { ContactLinks, ErrorNotice, Notice, useWorkBlock, useWorkspace } from './workspace';

type Transfer = Schema<'TransferRequest'>;
type Result = Schema<'EvaluateResponse'> | Schema<'SubmitChallengeResponse'>;

export function WalletPage() {
  const { session } = useWorkspace();
  return <section className="task-page wallet-page stack">
    <div className="page-intro">
      <h1 tabIndex={-1}>Ví thử nghiệm</h1>
      <p>Thử chuyển tiền và xem cách ScamRelay bảo vệ giao dịch. Số dư và tiền chuyển đều là mô phỏng.</p>
    </div>
    <div className="task-body">{session ? <Wallet /> : <div className="panel stack"><p>Đăng nhập để sử dụng ví thử nghiệm.</p><Link className="button primary self-start" to="/login?next=%2Fwallet">Đăng nhập</Link></div>}</div>
  </section>;
}

function Wallet() {
  const { call, revision, lastTransfer, rememberTransfer, demo, setDemo } = useWorkspace();
  const guidedTransfer = demo ? demo.transfer : lastTransfer;
  const [wallets, setWallets] = useState<Schema<'WalletsResponse'> | null>(null);
  const [walletId, setWalletId] = useState(guidedTransfer?.wallet_id ?? 'W-HUNG');
  const [recipient, setRecipient] = useState(guidedTransfer?.to_account_id ?? '');
  const [amount, setAmount] = useState(guidedTransfer ? String(guidedTransfer.amount_vnd) : '');
  const [note, setNote] = useState(guidedTransfer?.transfer_note ?? '');
  const [evaluation, setEvaluation] = useState<Schema<'EvaluateResponse'> | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [compare, setCompare] = useState(false);
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [option, setOption] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [challengeError, setChallengeError] = useState('');
  const [reported, setReported] = useState('');
  const formButton = useRef<HTMLButtonElement>(null);
  const resumeButton = useRef<HTMLButtonElement>(null);
  const statusRef = useRef<HTMLElement>(null);
  const firstOption = useRef<HTMLInputElement>(null);
  const submitLock = useRef(false);
  const challenge = !result ? evaluation?.challenge : null;
  const expired = challenge ? Date.parse(challenge.expires_at) <= now : false;
  const pending = Boolean(challenge && !expired);
  const wallet = wallets?.wallets.find((row) => row.id === walletId);
  const guidedReady = !demo || (demo.step === 2 && demo.completed < 2) || (demo.step === 5 && demo.completed < 5);
  const formLocked = busy || pending || Boolean(demo);
  useWorkBlock(busy, false, pending);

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

  async function refreshWallets() {
    try {
      setWallets(await call<Schema<'WalletsResponse'>>('/v1/wallets'));
    } catch (cause) {
      setError(messageOf(cause));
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
        if (demo?.step === 5) setError('Giao dịch chưa bật câu hỏi của luật demo. Kiểm tra luật trong FraudOps rồi thử lại.');
        await refreshWallets();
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
      await refreshWallets();
    } catch (cause) {
      setChallengeError(messageOf(cause));
      if (cause instanceof ApiError && ['CHALLENGE_EXPIRED', 'CHALLENGE_USED', 'CHALLENGE_NOT_FOUND', 'TX_NOT_PENDING'].includes(cause.code)) {
        setOpen(false);
        setEvaluation(null);
        setError(messageOf(cause));
        await refreshWallets();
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
  return <div className="stack wallet-flow">
    {!!wallets && <div className="wallet-account stack">
      <label>Ví gửi<select value={walletId} onChange={(event) => setWalletId(event.target.value)} required disabled={formLocked}>
        {wallets.wallets.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>
      {wallet && <div className="balance-card"><small>Số dư mô phỏng</small><strong>{money(wallet.balance_vnd)}</strong></div>}
    </div>}
    {wallet?.protective_hold_notice && <Notice tone="warning">{wallet.protective_hold_notice}</Notice>}
    {!wallets && !error && <Notice>Đang tải ví…</Notice>}
    <form className="panel stack" onSubmit={transfer}>
      <h2>Thông tin giao dịch</h2>
      <label>Người nhận<select value={recipient} onChange={(event) => setRecipient(event.target.value)} required disabled={formLocked}>
        <option value="">Chọn người nhận</option>
        {wallets?.accounts.map((account) => <option key={account.id} value={account.id}>{account.display_name}</option>)}
      </select></label>
      <label>Số tiền (đ)<input name="amount" autoComplete="off" type="number" inputMode="numeric" min={1} max={50000000} step={1} value={amount}
        onChange={(event) => setAmount(event.target.value)} required disabled={formLocked} placeholder="1.200.000" /></label>
      <label>Nội dung chuyển khoản <span className="optional">Không bắt buộc</span><input name="transfer-note" autoComplete="off" value={note} maxLength={120}
        onChange={(event) => setNote(event.target.value)} disabled={formLocked} placeholder="Nhập nội dung giao dịch" /></label>
      <button ref={formButton} className="button primary" disabled={!wallet || busy || pending || !guidedReady}>
        {busy ? 'Đang xử lý…' : 'Kiểm tra và chuyển'}
      </button>
    </form>
    <details className="wallet-test-tools"><summary>Công cụ kiểm thử</summary><div className="wallet-tools">
      <label className="check"><input type="checkbox" checked={compare} onChange={(event) => setCompare(event.target.checked)} /> So sánh Bộ chấm hành vi và ScamRelay</label>
      {lastTransfer && !demo && <button type="button" className="text-button" onClick={replay} disabled={busy || pending}>Chạy lại giao dịch vừa rồi</button>}
    </div></details>
    {error && <ErrorNotice error={error} />}
    {pending && !open && <Notice tone="warning">Giao dịch đang chờ xác nhận. <button ref={resumeButton} type="button" className="text-button" onClick={() => setOpen(true)}>Mở lại câu hỏi</button></Notice>}
    {expired && <Notice tone="warning">Câu hỏi đã hết hạn. Kiểm tra lại giao dịch để tiếp tục.</Notice>}
    {evaluation?.rule_active_for_seconds != null && <Notice>
      Luật mới có hiệu lực {evaluation.rule_active_for_seconds < 60 ? 'chưa đầy một phút' : Math.floor(evaluation.rule_active_for_seconds / 60) + ' phút'} trước.
    </Notice>}
    {compare && evaluation && <div className="comparison" aria-label="So sánh quyết định">
      <div><small>Bộ chấm hành vi</small><strong>{decisionLabels[evaluation.baseline.as_final]}</strong></div>
      <div><small>ScamRelay</small><strong>{decision ? decisionLabels[decision] : expired ? 'Câu hỏi đã hết hạn' : 'Chờ xác nhận mục đích'}</strong></div>
    </div>}
    {result && decision && <section ref={statusRef} tabIndex={-1} className={'panel stack outcome ' + (paid ? 'outcome--paid' : 'outcome--hold')}
      data-decision={decision} aria-labelledby="outcome-title">
      <h2 id="outcome-title">{decisionLabels[decision]}</h2>
      {result.message_vi && <p>{result.message_vi}</p>}
      {'tactic_alert_vi' in result && result.tactic_alert_vi && <p>{result.tactic_alert_vi}</p>}
      <TransferComparison />
      {result.retry_after && <p>Có thể thử lại sau {dateTime(result.retry_after)}.</p>}
      {result.receipt_id && <p className="muted">Biên lai <code>{result.receipt_id}</code></p>}
      <ContactLinks channels={result.official_channels} />
      {evaluation?.matched_rule_id && !reported && <button type="button" className="button secondary" disabled={busy} onClick={feedback}>Báo nhầm</button>}
      {reported && <Notice tone="success">{reported}</Notice>}
    </section>}
    {result && <DemoNext step={demo?.step === 2 ? 2 : 5} />}
    {challenge && <Dialog.Root open={open} onOpenChange={(next) => { if (!busy) setOpen(next); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content stack"
          onOpenAutoFocus={(event) => { if (firstOption.current) { event.preventDefault(); firstOption.current.focus(); } }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            window.requestAnimationFrame(() => (statusRef.current ?? resumeButton.current ?? formButton.current)?.focus());
          }}>
          <div className="section-title challenge-heading"><Dialog.Close type="button" className="text-button" disabled={busy}>Đóng</Dialog.Close></div>
          <form onSubmit={answer} className="challenge-form"><div className="challenge-scroll stack">
            <Dialog.Title>{challenge.question_vi}</Dialog.Title>
            <PurposeChoices question={challenge} description={(notice) => <Dialog.Description className="dialog-notice"><Icon name="warning" />{notice}</Dialog.Description>}
              selection={{ value: option, onChange: setOption, disabled: busy || expired, firstOption }} />
            <ErrorNotice error={challengeError} />
            </div><div className="challenge-footer stack"><p id="challenge-submit-description" className="muted">Nếu được phép, tiền sẽ được chuyển ngay khi xác nhận.</p>
            <small className="muted">{expired ? 'Câu hỏi đã hết hạn.' : 'Hết hạn lúc ' + dateTime(challenge.expires_at)}</small>
            <button className="button primary" aria-describedby="challenge-submit-description" disabled={!option || busy || expired}>{busy ? 'Đang xác nhận…' : 'Xác nhận mục đích'}</button>
          </div></form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>}
  </div>;
}
