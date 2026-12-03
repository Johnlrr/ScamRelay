import { useState } from 'react';
import { money } from './api';
import { WalletPage, type WalletPrefill } from './wallet';
import { Surface, useMobileLayout } from './responsive-surface';
import { judgeScenarios, scenarioGroups, type JudgeScenario, type ScenarioGroup } from './judge-scenarios';
import { useWorkspace } from './workspace';

export function JudgePage() {
  const [group, setGroup] = useState<ScenarioGroup>('KNOWN');
  const [selected, setSelected] = useState<string>('');
  const [prefill, setPrefill] = useState<WalletPrefill>();
  const [libraryOpen, setLibraryOpen] = useState(false);
  const mobile = useMobileLayout();
  const { workBlock } = useWorkspace();
  function insert(scenario: JudgeScenario) {
    if (workBlock) return;
    setSelected(scenario.id);
    setPrefill({ nonce: Date.now(), wallet_id: scenario.wallet, to_account_id: scenario.to_account_id, amount_vnd: scenario.amount_vnd, transfer_note: scenario.transfer_note });
    setLibraryOpen(false);
  }
  const library = <section className="scenario-library stack" aria-labelledby="scenario-title">
    <div><h2 id="scenario-title">Thư viện tình huống</h2><p className="muted">Chèn dữ liệu mô phỏng vào ví, rồi tự thực hiện giao dịch.</p></div>
    <div className="scenario-groups" aria-label="Nhóm tình huống">{Object.entries(scenarioGroups).map(([key, label]) =>
      <button type="button" key={key} aria-pressed={key === group} onClick={() => setGroup(key as ScenarioGroup)}>{label}</button>)}</div>
    <div className="scenario-list">{judgeScenarios.filter(item => item.group === group).map(scenario => <article className="scenario-row" key={scenario.id} data-selected={selected === scenario.id}>
      <h3>{scenario.title_vi}</h3><p className="scenario-amount">{money(scenario.amount_vnd)}</p>
      <p className="scenario-note">{scenario.transfer_note}</p>
      {scenario.chat_text && <p className="muted">{scenario.chat_text}</p>}
      <p className="scenario-hint">{scenario.hint_vi}</p>
      <button className="button secondary" type="button" disabled={Boolean(workBlock)} onClick={() => insert(scenario)}>Chèn vào ví</button>
    </article>)}</div>
  </section>;
  return <section className="task-page judge-page stack">
    <div className="page-intro"><h1 tabIndex={-1}>Thử một tình huống</h1><p>Một giao dịch, một báo cáo, một cơ hội bảo vệ người tiếp theo.</p></div>
    {mobile && <button className="button secondary scenario-trigger" type="button" onClick={() => setLibraryOpen(true)}>Tình huống</button>}
    <div className="judge-layout"><div className="judge-wallet"><WalletPage prefill={prefill} /></div>{!mobile && library}</div>
    {mobile && <Surface title="Thư viện tình huống" open={libraryOpen} onOpenChange={setLibraryOpen} className="scenario-sheet">{library}</Surface>}
  </section>;
}
