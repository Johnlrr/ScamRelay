import type { AgentRunView, AgentStep } from './case-types';
import { InfoHint } from './info-hint';
import { Notice } from './workspace';

const agents = { RISK: 'Đánh giá rủi ro', INVESTIGATION: 'Điều tra', DEFENSE: 'Phòng vệ', ORCHESTRATOR: 'Điều phối' };
const kinds = { TOOL: 'Công cụ', LLM: 'Phân tích mô hình', DECISION: 'Quy tắc xác định', HUMAN: 'Người duyệt' };
export function TraceSteps({ steps }: { steps: AgentStep[] }) {
  return <ol className="agent-timeline clean-list">{steps.map(step => <li key={step.seq} data-status={step.status}>
    <div className="trace-top"><strong>{agents[step.agent]}</strong>{step.simulated && <InfoHint label={'Giải thích bước mô phỏng ' + step.seq} triggerLabel="Mô phỏng">Bước dùng dữ liệu mô phỏng có căn cứ; nguồn được ghi trong giải thích. Dữ liệu này có thể được dùng trong phân loại theo giới hạn của hệ thống.</InfoHint>}</div>
    <p>{step.summary_vi}</p><small>{step.node} · {kinds[step.kind]} · {step.ms.toLocaleString('vi-VN')} ms{step.status === 'FAILED' ? ' · Chưa hoàn tất' : step.status === 'SKIPPED' ? ' · Đã bỏ qua' : ''}</small>
  </li>)}</ol>;
}
export function AgentTrace({ run, timedOut = false }: { run: AgentRunView | null; timedOut?: boolean }) {
  return <section className="case-trace stack" aria-labelledby="trace-heading">
    <div className="heading-with-info"><h2 id="trace-heading">Dòng thời gian tác tử</h2>{run && <small className="muted">{run.llm_calls} lần gọi mô hình</small>}</div>
    <div aria-live="polite" aria-relevant="additions text">{run ? <>
      <TraceSteps steps={run.steps} />
      {run.status === 'RUNNING' && !timedOut && <p className="trace-pending" role="status"><span className="processing-spinner" aria-hidden="true" />Đang xử lý bước tiếp theo…</p>}
      {timedOut && <Notice tone="warning">Tác tử chạy lâu hơn dự kiến. Tải lại hồ sơ để kiểm tra trạng thái mới.</Notice>}
      {run.status === 'FAILED' && <Notice tone="warning">Lượt điều tra chưa hoàn tất. Xem bước lỗi và thông tin còn thiếu.</Notice>}
      {run.status === 'BUDGET_EXHAUSTED' && <Notice tone="warning">Đã chạm giới hạn lượt chạy. Chuyên viên cần xem xét phần đã hoàn thành.</Notice>}
    </> : <p className="muted">Chưa có lượt chạy tác tử cho hồ sơ này.</p>}</div>
  </section>;
}
