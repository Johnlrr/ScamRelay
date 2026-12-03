import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { messageOf, money } from './api';
import { WalletPage, type WalletPrefill } from './wallet';
import { Surface, useMobileLayout } from './responsive-surface';
import { judgeScenarios, scenarioGroups, type JudgeScenario } from './judge-scenarios';
import { ErrorNotice, Notice, useWorkBlock, useWorkspace } from './workspace';
import { useAgentApi, useAgentFeatures } from './role-switch';
import { classificationLabels, type RiskResult } from './case-types';
import { TraceSteps } from './agent-trace';
import { Accordion } from './accordion';
import { readEvidenceImage } from './report-transaction';
import { chatArtifact } from './scenario-artifact';
import { LearningComparison } from './learning-comparison';

export function JudgePage() {
  const [selected, setSelected] = useState<string>('');
  const [prefill, setPrefill] = useState<WalletPrefill>();
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [assessment, setAssessment] = useState<JudgeScenario | null>(null);
  const [dragging, setDragging] = useState(false);
  const features = useAgentFeatures();
  const mobile = useMobileLayout();
  const { workBlock } = useWorkspace();
  function insert(scenario: JudgeScenario) {
    if (workBlock) return;
    setSelected(scenario.id);
    if (scenario.group === 'NOVEL' && scenario.chat_text && features.risk_assess) { setLibraryOpen(false); setAssessment(scenario); return; }
    setPrefill({ nonce: Date.now(), wallet_id: scenario.wallet, to_account_id: scenario.to_account_id, amount_vnd: scenario.amount_vnd, transfer_note: scenario.transfer_note });
    setLibraryOpen(false);
  }
  const library = <section className="scenario-library stack" aria-labelledby="scenario-title">
    <div className="judge-mode-intro"><p className="section-eyebrow">Judge mode</p><h2 id="scenario-title">Thử nhanh các tình huống mô phỏng.</h2><p>Chọn tình huống đã biết, tình huống mới hoặc báo sau giao dịch để xem ScamRelay xử lý.</p><p className="muted">Kéo thả vào ví hoặc bấm chèn.</p></div>
    {[{ id:'known', title:'Đã có trong kho tri thức', description:'Thử quy tắc đã được duyệt và giao dịch hợp lệ.', groups:['KNOWN','LEGIT'] }, { id:'new', title:'Tình huống mới / chưa từng gặp', description:'Quan sát điều tra, báo cáo và cập nhật phòng vệ sau khi chuyên viên duyệt.', groups:['NOVEL','MISSED'] }].map(section => <section className="artifact-section stack" key={section.id}>
      <div><h3>{section.title}</h3><p className="muted">{section.description}</p></div>
      <div className="artifact-grid">{judgeScenarios.filter(item => section.groups.includes(item.group)).map(scenario => <article className="artifact-card" key={scenario.id} data-group={scenario.group} data-selected={selected === scenario.id}
      draggable={!mobile && !workBlock && (scenario.group !== 'NOVEL' || features.risk_assess)}
      onDragStart={event => { event.dataTransfer.setData('application/x-scamrelay-scenario', scenario.id); event.dataTransfer.effectAllowed = 'copy'; setDragging(true); }}
      onDragEnd={() => setDragging(false)}>
      <span className="artifact-type">{scenarioGroups[scenario.group]}</span><h4>{scenario.title_vi}</h4><p className="scenario-amount">{money(scenario.amount_vnd)}</p>
      <p className="artifact-kind">Dữ liệu: nội dung CK{scenario.chat_text ? ' + ảnh chat mô phỏng' : ''}</p>
      <p className="scenario-note">{scenario.transfer_note}</p>
      {scenario.chat_text && <img className="artifact-image" src={'data:image/jpeg;base64,' + chatArtifact(scenario.chat_text)} alt="Ảnh chat mô phỏng từ nội dung tình huống tổng hợp" />}
      <p className="scenario-hint">{scenario.hint_vi}</p>
      {scenario.group === 'NOVEL' && !features.risk_assess && <p className="muted">Đánh giá tình huống mới chưa được bật.</p>}
      <button className="button secondary" type="button" disabled={Boolean(workBlock) || (scenario.group === 'NOVEL' && !features.risk_assess)} onClick={() => insert(scenario)}>Chèn vào ví</button>
    </article>)}</div></section>)}
  </section>;
  return <section className="task-page judge-page stack">
    <div className="page-intro"><h1 tabIndex={-1}>Judge mode</h1><p>Chọn tình huống để thử nhanh. Kéo thả dữ liệu mô phỏng vào ví hoặc bấm chèn.</p></div>
    {mobile && <button className="button secondary scenario-trigger" type="button" onClick={() => setLibraryOpen(true)}>Tình huống</button>}
    <div className="judge-layout" data-dragging={dragging}><div className="judge-wallet"
      onDragOver={event => { if (!workBlock && event.dataTransfer.types.includes('application/x-scamrelay-scenario')) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; } }}
      onDrop={event => {
        const id = event.dataTransfer.getData('application/x-scamrelay-scenario');
        const scenario = judgeScenarios.find(item => item.id === id);
        if (!scenario || workBlock || (scenario.group === 'NOVEL' && !features.risk_assess)) return;
        event.preventDefault(); setDragging(false); insert(scenario);
      }}><WalletPage prefill={prefill} /><LearningComparison /></div>{!mobile && library}</div>
    {mobile && <Surface title="Thư viện tình huống" open={libraryOpen} onOpenChange={setLibraryOpen} className="scenario-sheet">{library}</Surface>}
    {assessment && <RiskReview scenario={assessment} onCancel={() => setAssessment(null)} onContinue={() => {
      setPrefill({ nonce: Date.now(), wallet_id: assessment.wallet, to_account_id: assessment.to_account_id, amount_vnd: assessment.amount_vnd, transfer_note: assessment.transfer_note, submit: true });
      setAssessment(null);
    }} />}
  </section>;
}

function RiskReview({ scenario, onCancel, onContinue }: { scenario: JudgeScenario; onCancel: () => void; onContinue: () => void }) {
  const api = useAgentApi();
  const [context, setContext] = useState(scenario.chat_text ?? '');
  // Ảnh của tình huống mẫu chỉ để xem; backend phân tích phần chữ đi kèm. Ảnh do người dùng tự tải lên mới được gửi.
  const sample = scenario.chat_text ? chatArtifact(scenario.chat_text) : null;
  const [image, setImage] = useState<string | null>(null);
  const [result, setResult] = useState<RiskResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  useWorkBlock(busy || reading);
  async function assess() {
    if (lock.current || reading) return;
    lock.current = true; setBusy(true); setError('');
    try {
      const value = await api.assessRisk({ wallet_id: scenario.wallet, to_account_id: scenario.to_account_id, amount_vnd: scenario.amount_vnd, transfer_note: scenario.transfer_note, context_text: context.trim() || null, image_base64: image });
      setResult(value);
    } catch (cause) { setError(messageOf(cause)); }
    finally { lock.current = false; setBusy(false); }
  }
  return <Surface open title="Đánh giá trước khi chuyển" busy={busy || reading} onOpenChange={open => { if (!open) onCancel(); }} className="risk-dialog">
    <p>{money(scenario.amount_vnd)} · {scenario.transfer_note}</p>
    {!result ? <form className="stack" onSubmit={event => { event.preventDefault(); void assess(); }}>
      <label>Ngữ cảnh cần kiểm tra<textarea rows={4} maxLength={5000} value={context} disabled={busy} onChange={event => setContext(event.target.value)} /></label>
      {image ? <figure className="risk-image-preview"><img src={'data:image/jpeg;base64,' + image} alt="Ảnh chat bạn vừa tải lên" /><figcaption>Ảnh bạn tải lên được gửi cùng ngữ cảnh.</figcaption></figure>
        : sample && <figure className="risk-image-preview"><img src={'data:image/jpeg;base64,' + sample} alt="Ảnh chat mô phỏng của tình huống" /><figcaption>Ảnh mô phỏng. Hệ thống phân tích nội dung chữ đi kèm ảnh.</figcaption></figure>}
      <label>Ảnh chat (tùy chọn)<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || reading} onChange={async event => {
        const file = event.target.files?.[0]; setImage(null); setError(''); if (!file) return;
        setReading(true); try { setImage(await readEvidenceImage(file)); } catch (cause) { setError(messageOf(cause)); } finally { setReading(false); }
      }} /></label>
      <p className="privacy">Che thông tin cá nhân trước khi gửi. Nội dung được xử lý bởi Google Gemini.</p>
      <ErrorNotice error={error} />
      <button className="button primary" disabled={busy || reading}>{busy ? 'Đang đánh giá…' : reading ? 'Đang đọc ảnh…' : 'Đánh giá tình huống'}</button>
      <button className="button quiet" type="button" disabled={busy || reading} onClick={onCancel}>Hủy</button>
    </form> : <div className="stack" aria-live="polite">
      {result.degraded && <Notice tone="warning">Một phần dùng phân tích dự phòng</Notice>}
      <h3>{classificationLabels[result.classification]}</h3><Notice tone={result.classification === 'SUSPECTED_FRAUD' ? 'warning' : 'info'}>{result.explanation_vi}</Notice>
      <p className="muted">Đánh giá hỗ trợ quyết định. Giao dịch vẫn qua các lớp kiểm tra khi bạn tiếp tục.</p>
      {result.steps.length > 0 && <Accordion title="Xem cách đánh giá"><TraceSteps steps={result.steps} /></Accordion>}
      {result.case_id && <Link className="button secondary" to={'/ops/cases/' + encodeURIComponent(result.case_id)}>Xem hồ sơ đánh giá</Link>}
      <div className="actions"><button className="button secondary" type="button" onClick={onCancel}>Hủy</button><button className="button primary" type="button" onClick={onContinue}>Vẫn chuyển</button></div>
    </div>}
  </Surface>;
}
