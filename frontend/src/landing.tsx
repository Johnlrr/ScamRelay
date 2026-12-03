import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Icon } from './icon';
import { Accordion } from './accordion';
import { LoginForm, useWorkspace } from './workspace';

const stages = [
  { icon: 'message' as const, label: 'Báo cáo' },
  { icon: 'review' as const, label: 'Chuyên viên duyệt' },
  { icon: 'wallet' as const, label: 'Bảo vệ giao dịch' },
];

export function LandingPage({ loginRequest, onSignedIn }: { loginRequest: number; onSignedIn: () => void }) {
  const { session } = useWorkspace();
  const { hash } = useLocation();
  const [expanded, setExpanded] = useState(false);
  const handledLoginRequest = useRef(loginRequest);
  const login = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const requested = loginRequest !== handledLoginRequest.current || hash === '#dang-nhap';
    handledLoginRequest.current = loginRequest;
    if (!requested) return;
    setExpanded(true);
    let active = true;
    const frame = window.requestAnimationFrame(() => {
      const container = login.current;
      if (!container) return;
      const focusForm = () => {
        if (!active || !container.open) return;
        container.scrollIntoView({ block: 'nearest' });
        container.querySelector<HTMLInputElement>('input[name="username"]')?.focus();
      };
      const transitions = container.getAnimations({ subtree: true });
      if (transitions.length) void Promise.allSettled(transitions.map(transition => transition.finished)).then(focusForm);
      else focusForm();
    });
    return () => { active = false; window.cancelAnimationFrame(frame); };
  }, [loginRequest, hash]);

  return <section className="landing-hero" aria-labelledby="landing-title">
    <div className="landing-intro">
      <h1 id="landing-title" tabIndex={-1}>Báo cáo. Để không ai trở thành nạn nhân tiếp theo.</h1>
      <p>Dán nội dung đáng ngờ để nhận hướng dẫn. Chia sẻ báo cáo giúp chuyên viên xây luật bảo vệ người tiếp theo.</p>
      <div className="landing-actions">
        <Link className="button primary" to="/demo">Xem demo có hướng dẫn</Link>
        <Link className="support-link" to="/app">Kiểm tra ngay</Link>
      </div>
      <ol className="landing-relay clean-list" aria-label="Từ báo cáo đến bảo vệ giao dịch">{stages.map(stage => <li key={stage.label}>
        <Icon name={stage.icon} /><span>{stage.label}</span>
      </li>)}</ol>
    {session ? <section className="panel stack landing-account" aria-labelledby="account-title">
      <h2 id="account-title">Bạn đã đăng nhập</h2>
      <p className="muted">Workspace đã sẵn sàng.</p>
      <Link className="button primary" to="/app">Vào ứng dụng</Link>
    </section> : <Accordion title="Đăng nhập workspace" id="dang-nhap" className="landing-login" ref={login} open={expanded}
      onInputCapture={() => setExpanded(true)} onToggle={event => setExpanded(event.currentTarget.open)}>
      <LoginForm title="Đăng nhập ScamRelay" onSuccess={onSignedIn} />
    </Accordion>}
    </div>
    <figure className="relay-scene">
      <figcaption>Minh họa luồng demo</figcaption>
      <div className="relay-stage">
        <svg className="relay-lines" viewBox="0 0 590 520" preserveAspectRatio="none" aria-hidden="true"><path d="M100 100C520 100 110 300 420 270S520 440 200 430" pathLength="1" /></svg>
        <ol className="relay-cards clean-list">
          <li className="relay-card relay-message"><span className="mini-label"><Icon name="message" />Tuấn giúp cô Lan</span><h2>Một báo cáo, ba việc cần làm.</h2><p>Nhận hướng dẫn và chủ động chia sẻ hồ sơ.</p></li>
          <li className="relay-card relay-rule"><span className="mini-label"><Icon name="review" />Mai kiểm thử và duyệt</span><h2>Luật phòng vệ từ hồ sơ.</h2><p className="mini-test"><Icon name="check" />Kiểm thử giao dịch sạch</p></li>
          <li className="relay-card relay-outcome"><span className="outcome-emblem"><Icon name="shield" /></span><div><span className="mini-label">Chú Hùng thử lại</span><strong>0 đ rời ví</strong><p>Minh họa khi giao dịch được dừng.</p></div></li>
        </ol>
      </div>
    </figure>
  </section>;
}
