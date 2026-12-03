import { useState } from 'react';
import { Link } from 'react-router-dom';
import { dateTime, decisionLabels, money, type Schema } from './api';
import { Surface } from './responsive-surface';
import { useTransferLearning } from './transfer-learning';
import { useWorkspace } from './workspace';

export function LearningComparison() {
  const { session, revision } = useWorkspace();
  const data = useTransferLearning((session?.workspace_id ?? 'guest') + ':' + revision);
  const [detail, setDetail] = useState<Schema<'TransactionView'> | null>(null);
  return <section className="learning-comparison stack" aria-labelledby="learning-title">
    <div><p className="section-eyebrow">Từ báo cáo đến phòng vệ</p><h2 id="learning-title">Trước và sau khi luật được duyệt</h2></div>
    <p className="muted">Hai lần thử đã thực hiện, cùng nội dung, số tiền và người nhận.</p>
    <div className="learning-results"><div><h3>Trước khi có báo cáo</h3><strong>{data.before?.decision ? decisionLabels[data.before.decision] : 'Chưa ghi nhận'}</strong><button className="button secondary compact" type="button" disabled={!data.before} onClick={() => setDetail(data.before!)}>Xem quyết định trước</button></div>
      <div><h3>Sau khi luật mới được duyệt</h3><strong>{data.after?.decision ? decisionLabels[data.after.decision] : 'Chưa ghi nhận'}</strong><button className="button secondary compact" type="button" disabled={!data.after} onClick={() => setDetail(data.after!)}>Xem quyết định sau</button></div></div>
    {!data.before && <p className="muted">Thử ca “Báo sau giao dịch”, gửi báo cáo từ lịch sử và mở hồ sơ để chuyên viên duyệt.</p>}
    {data.before && !data.after && <p className="muted">Sau khi duyệt, thử lại cùng nội dung, số tiền và người nhận. Kết quả sau chỉ hiện khi giao dịch thực sự khớp luật đã duyệt.</p>}
    {data.caseId && <Link className="button quiet compact self-start" to={'/ops/cases/' + encodeURIComponent(data.caseId)}>Mở hồ sơ đã báo cáo</Link>}
    <p className="privacy">Đây là giao dịch sandbox, không phải tác động tài chính ngoài thực tế.</p>
    {detail && <Surface open title="Quyết định đã ghi nhận" onOpenChange={open => { if (!open) setDetail(null); }}><dl className="case-facts"><div><dt>Kết quả</dt><dd>{detail.decision ? decisionLabels[detail.decision] : 'Chưa có kết quả cuối'}</dd></div><div><dt>Mã giao dịch</dt><dd>{detail.id}</dd></div><div><dt>Ví gửi</dt><dd>{detail.wallet_id}</dd></div><div><dt>Số tiền</dt><dd>{money(detail.amount_vnd)}</dd></div><div><dt>Người nhận</dt><dd>{detail.to_account_id}</dd></div><div><dt>Nội dung</dt><dd>{detail.transfer_note || '(trống)'}</dd></div><div><dt>Thời điểm</dt><dd>{dateTime(detail.created_at)}</dd></div></dl></Surface>}
  </section>;
}
