import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { decisionLabels } from './api';
import { useWorkspace } from './workspace';

const steps = [
  { title: 'Báo cáo', path: '/help', text: 'Mẫu cô Lan đã được điền. Xác nhận đồng ý chia sẻ rồi gửi báo cáo.' },
  { title: 'Trước khi có luật', path: '/wallet', text: 'Chuyển đúng giao dịch mẫu từ ví chú Hùng và xem kết quả ban đầu.' },
  { title: 'Biên dịch và sửa', path: '/ops', text: 'Biên dịch báo cáo vừa gửi. Dựa vào ví dụ khớp nhầm để sửa, lưu rồi kiểm thử lại đến khi không còn khớp nhầm.' },
  { title: 'Duyệt', path: '/ops', text: 'Hỏi mục đích và thời hạn 24 giờ đã được chọn sẵn. Kiểm tra rồi bấm Duyệt luật.' },
  { title: 'Sau khi có luật', path: '/wallet', text: 'Chuyển lại đúng giao dịch trước đó. Tự chọn mục đích và xem quyết định thực tế.' },
];

export function DemoGuide() {
  const { demo, setDemo, workBlock } = useWorkspace();
  const navigate = useNavigate();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [demo?.step]);
  if (!demo) return null;
  function go(step: number) {
    if (!demo || workBlock || step > demo.completed + 1) return;
    setDemo({ ...demo, step });
    navigate(steps[step - 1].path);
  }
  return <section className="panel stack demo-guide" aria-labelledby="demo-guide-title">
    <div className="section-title"><h2 id="demo-guide-title" tabIndex={-1} ref={heading}>Demo có hướng dẫn</h2><span>Bước {demo.step}/5</span></div>
    <nav aria-label="Các bước demo"><ol className="clean-list demo-steps">{steps.map((step, index) => <li key={step.title}>
      <button type="button" aria-current={demo.step === index + 1 ? 'step' : undefined}
        disabled={Boolean(workBlock) || index + 1 > demo.completed + 1} onClick={() => go(index + 1)}>
        <span aria-hidden="true">{index + 1}</span>{step.title}{demo.completed > index && <small>Đã xong</small>}
      </button>
    </li>)}</ol></nav>
    <label className="demo-mobile-select">Đi tới bước đã mở<select value={demo.step} disabled={Boolean(workBlock)} onChange={(event) => go(Number(event.target.value))}>
      {steps.map((step, index) => <option key={step.title} value={index + 1} disabled={index + 1 > demo.completed + 1}>{index + 1}. {step.title}</option>)}
    </select></label>
    <p role="status">{steps[demo.step - 1].text}</p>
    {workBlock && <p className="muted" role="status">{workBlock}</p>}
    {demo.step === 2 && demo.beforeDecision && <p>Kết quả trước khi có luật: <strong>{decisionLabels[demo.beforeDecision]}</strong>.</p>}
    {demo.step === 5 && demo.afterDecision && <p>Kết quả sau khi có luật: <strong>{decisionLabels[demo.afterDecision]}</strong>.</p>}
    <div className="actions">
      <button type="button" className="button secondary" disabled={Boolean(workBlock)} onClick={() => go(demo.step)}>Mở bước hiện tại</button>
      {demo.completed >= demo.step && demo.step < 5 && <button type="button" className="button primary" disabled={Boolean(workBlock)} onClick={() => go(demo.step + 1)}>
        Tiếp tục: {steps[demo.step].title}
      </button>}
      {demo.completed === 5 && <strong role="status">Đã hoàn thành 5 bước theo kết quả hệ thống.</strong>}
    </div>
    <small className="muted">Tiến trình chỉ giữ trong lần mở trang này. Tải lại sẽ kết thúc hướng dẫn và giữ dữ liệu workspace.</small>
  </section>;
}
