import { Accordion } from './accordion';
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { demoReport, demoTransfer } from './demo-data';
import { demoSteps } from './demo-guide';
import { money } from './api';
import { useWorkspace } from './workspace';
import { ResponsiveDetail } from './responsive-surface';

const people = [
  { actor: 'Cô Lan và Tuấn', icon: 'message' as const, text: 'Tuấn báo cáo hộ mẹ để nhận hướng dẫn và yêu cầu bảo vệ ví.' },
  { actor: 'Chuyên viên Mai', icon: 'review' as const, text: 'Mai xem hồ sơ, sửa bản nháp, kiểm thử rồi duyệt luật phòng vệ.' },
  { actor: 'Chú Hùng', icon: 'wallet' as const, text: 'Thử cùng một giao dịch trước và sau khi luật có hiệu lực.' },
];

export function DemoLanding({ onStart, disabled, loginRequest }: { onStart: () => void; disabled: boolean; loginRequest: number }) {
  const { session } = useWorkspace();
  const { hash } = useLocation();
  const login = useRef<HTMLDivElement>(null);
  const handledLoginRequest = useRef(loginRequest);
  useEffect(() => {
    const requested = loginRequest !== handledLoginRequest.current || hash === '#dang-nhap';
    handledLoginRequest.current = loginRequest;
    if (!requested || session) return;
    const frame = window.requestAnimationFrame(() => {
      login.current?.scrollIntoView({ block: 'nearest' });
      login.current?.querySelector<HTMLInputElement>('input[name="username"]')?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [loginRequest, hash, session]);
  return <div className="story-home stack demo-landing">
    <section className="landing-hero demo-entry" aria-labelledby="story-title">
      <div className="demo-narrative">
        <div className="page-intro">
          <h1 id="story-title" tabIndex={-1}>Một báo cáo giúp bảo vệ người tiếp theo như thế nào?</h1>
          <p>Theo báo cáo cô Lan, Mai duyệt luật và giao dịch của chú Hùng qua 5 bước.</p>
        </div>
        <section className="relay-preview" aria-label="Câu chuyện demo">
          <ol className="story-people clean-list" aria-label="Câu chuyện qua ba nhân vật">{people.map((person, index) => <li key={person.actor}>
            <span className="relay-node" aria-hidden="true">0{index + 1}</span>
            <div className="stack"><h2>{person.actor}</h2><p>{person.text}</p></div>
          </li>)}</ol>
        </section>
      </div>
      <div className="demo-access stack" id="dang-nhap" ref={login}>
        {session ? <section className="panel stack demo-start-card" aria-labelledby="demo-start-title">
          <h2 id="demo-start-title">Trải nghiệm 5 bước</h2>
          <p className="muted">Dữ liệu mô phỏng đã sẵn sàng.</p>
          <button className="button primary" type="button" disabled={disabled} onClick={onStart}>Bắt đầu demo</button>
        </section> : <section className="panel stack"><p className="muted" role="status">Đang chuẩn bị không gian demo…</p></section>}
        <p className="privacy">Demo dùng chung workspace với các chức năng khác. Dữ liệu chỉ được đặt lại khi bạn xác nhận bắt đầu lượt mới.</p>
      </div>
    </section>
    <ResponsiveDetail title="Câu chuyện 5 bước" trigger="Câu chuyện 5 bước" className="demo-story"><Accordion className="demo-data" title={<>5 bước và dữ liệu mẫu</>}><div className="stack demo-content">
      <ol className="judge-steps">{demoSteps.map(step => <li key={step.title}>{step.title}</li>)}</ol>
      <h3>Mẫu báo cáo cô Lan</h3><p>{demoReport}</p>
      <h3>Giao dịch chú Hùng</h3><p>{money(demoTransfer.amount_vnd)} · người nhận {demoTransfer.to_account_id}</p>
      <p>Nội dung: <code>{demoTransfer.transfer_note}</code></p>
    </div></Accordion></ResponsiveDetail>
  </div>;
}
