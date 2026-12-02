import { decisionLabels, money } from './api';
import { useWorkspace } from './workspace';

export function TransferComparison() {
  const { demo } = useWorkspace();
  if (!demo || demo.step !== 5 || !demo.afterDecision) return null;
  return <section className="transfer-comparison stack" aria-labelledby="comparison-title">
    <h3 id="comparison-title">Cùng giao dịch, trước và sau khi Mai duyệt</h3>
    <dl className="comparison-transfer">
      <div><dt>Số tiền</dt><dd>{money(demo.transfer.amount_vnd)}</dd></div>
      <div><dt>Người nhận</dt><dd>{demo.transfer.to_account_id}</dd></div>
      <div><dt>Nội dung giữ nguyên</dt><dd>{demo.transfer.transfer_note || 'Không có nội dung'}</dd></div>
    </dl>
    <div className="story-comparison" aria-label="Cùng giao dịch trước và sau khi có luật">
      <div><p className="privacy">Trước khi có luật</p><strong>{demo.beforeDecision ? decisionLabels[demo.beforeDecision] : 'Chưa ghi nhận kết quả'}</strong></div>
      <div data-decision={demo.afterDecision}><p className="privacy">Sau khi Mai duyệt</p><strong>{decisionLabels[demo.afterDecision]}</strong>
        {demo.afterDecision === 'STOP_AND_EXPLAIN' && <span>0 đ rời ví</span>}
      </div>
    </div>
  </section>;
}
