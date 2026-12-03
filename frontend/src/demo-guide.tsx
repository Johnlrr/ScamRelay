import { Accordion } from './accordion';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useWorkspace } from './workspace';
import { ResponsiveDetail } from './responsive-surface';

export const demoSteps = [
  { title: 'Giúp cô Lan', path: '/demo/help', scene: 'Theo Tuấn giúp mẹ trước khi chuyển tiền.',
    brief: 'Gửi báo cáo hộ mẹ để nhận hướng dẫn và yêu cầu bảo vệ ví.',
    text: 'Cô Lan bị yêu cầu đóng 1,8 triệu đồng phí xác minh. Tuấn dùng thiết bị khác báo cáo hộ mẹ. Mẫu đã điền sẵn; bạn tự quyết định chia sẻ.',
    done: 'Mai cần kiểm thử và duyệt trước khi luật bảo vệ người tiếp theo có hiệu lực.', next: 'Thử giao dịch chú Hùng' },
  { title: 'Trước khi có luật', path: '/demo/wallet', scene: 'Chú Hùng gặp cùng thủ đoạn, với cách nói khác.',
    brief: 'Thử giao dịch mẫu để ghi nhận kết quả trước khi Mai duyệt luật.',
    text: 'Chú Hùng chuyển tiền như bình thường, không dán đoạn chat. Kết quả sẽ được so sánh với chính giao dịch này sau khi có luật.',
    done: 'Đã ghi nhận kết quả ban đầu. Tiếp theo, Mai xử lý báo cáo cô Lan.', next: 'Mở bàn làm việc của Mai' },
  { title: 'Mai sửa luật', path: '/demo/ops', scene: 'Theo Mai biến báo cáo cô Lan thành luật phòng vệ.',
    brief: 'Xem điểm khớp nhầm, sửa bản nháp rồi kiểm thử lại.',
    text: 'AI tạo bản nháp và kiểm thử. Mai sửa câu mẫu hoặc cụm loại trừ dựa trên giao dịch khớp nhầm, rồi lưu và kiểm thử lại.',
    done: 'Không còn khớp nhầm trong tập đã kiểm thử. Mai xem lại phạm vi áp dụng trước khi duyệt.', next: 'Xem lại và duyệt luật' },
  { title: 'Mai duyệt', path: '/demo/ops', scene: 'Mai quyết định có đưa luật vào ví.',
    brief: 'Xem lại bản đã kiểm thử và phạm vi áp dụng trước khi duyệt.',
    text: 'Kiểm tra kết quả của bản sửa, câu hỏi mục đích và thời hạn 24 giờ. Luật chỉ có hiệu lực sau khi Mai duyệt và hệ thống xác nhận.',
    done: 'Luật Hỏi mục đích đã có hiệu lực.', next: 'Thử lại giao dịch' },
  { title: 'Chú Hùng thử lại', path: '/demo/wallet', scene: 'Trở lại chú Hùng, thử đúng giao dịch cũ.',
    brief: 'Giữ nguyên giao dịch, tự chọn mục đích và xem kết quả thực tế.',
    text: 'Giữ nguyên người nhận, số tiền và nội dung. Nếu khớp luật, ví hỏi mục đích trước khi quyết định giao dịch.',
    done: 'Báo cáo cô Lan đã giúp thêm câu hỏi mục đích cho chú Hùng.', next: '' },
];

export function DemoGuide() {
  const { demo, setDemo, workBlock } = useWorkspace();
  const navigate = useNavigate();
  const location = useLocation();
  const heading = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [demo?.step]);
  if (!demo) return null;
  const current = demoSteps[demo.step - 1];
  const completed = demo.completed >= demo.step;
  function go(step: number) {
    if (!demo || workBlock || step > demo.completed + 1) return;
    setOpen(false);
    setDemo({ ...demo, step });
    navigate(demoSteps[step - 1].path);
  }
  return <section className="demo-guide" aria-labelledby="demo-guide-title">
    <div className="demo-current"><span className="demo-step-count">Bước {demo.step}/5</span><div className="stack">
    <h2 id="demo-guide-title" tabIndex={-1} ref={heading}>{current.scene}</h2>
    <p className="muted">{current.brief}</p></div></div>
    <ResponsiveDetail title="5 bước và hướng dẫn" trigger="Xem 5 bước và hướng dẫn" className="demo-outline" desktopDisclosure open={open} onOpenChange={setOpen}><div className="stack">
    <p className="demo-mobile-brief muted">{current.brief}</p>
    <nav aria-label="Các bước demo"><ol className="clean-list demo-steps">{demoSteps.map((step, index) => <li key={step.title}>
      <button type="button" aria-current={demo.step === index + 1 ? 'step' : undefined}
        disabled={Boolean(workBlock) || index + 1 > demo.completed + 1} onClick={() => go(index + 1)}>
        <span aria-hidden="true">{index + 1}</span>{step.title}{demo.completed > index && <small>Đã xong</small>}
      </button>
    </li>)}</ol></nav>
    <Accordion title={<>Hướng dẫn bước này</>}><div className="stack">
      <p>{completed ? current.done : current.text}</p>
      <small className="muted">Thoát hoặc tải lại sẽ kết thúc hướng dẫn nhưng giữ dữ liệu trong workspace.</small>
    </div></Accordion>
    </div></ResponsiveDetail>
    {workBlock && <p className="muted" role="status">{workBlock}</p>}
    {location.pathname !== current.path && <button type="button" className="button secondary" disabled={Boolean(workBlock)} onClick={() => go(demo.step)}>Mở bước hiện tại</button>}
  </section>;
}

export function DemoNext({ step }: { step: number }) {
  const { demo, setDemo, workBlock } = useWorkspace();
  const navigate = useNavigate();
  if (!demo || demo.step !== step || demo.completed < step) return null;
  const current = demoSteps[step - 1];
  return <section className="demo-next stack" aria-label="Tiếp tục câu chuyện">
    <p>{current.done}</p>
    {step < 5 ? <button type="button" className="button primary" disabled={Boolean(workBlock)} onClick={() => {
      if (workBlock) return;
      setDemo({ ...demo, step: step + 1 });
      navigate(demoSteps[step].path);
    }}>{current.next}</button> : <strong role="status">Đã hoàn thành 5 bước.</strong>}
  </section>;
}
