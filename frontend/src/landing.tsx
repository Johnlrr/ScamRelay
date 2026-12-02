import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Icon } from './icon';
import { LoginForm, useWorkspace } from './workspace';

const stages = [
  { icon: 'message' as const, label: 'Báo cáo' },
  { icon: 'review' as const, label: 'Chuyên viên duyệt' },
  { icon: 'wallet' as const, label: 'Bảo vệ giao dịch' },
];

export function LandingPage({ loginRequest, onSignedIn }: { loginRequest: number; onSignedIn: () => void }) {
  const { session } = useWorkspace();
  const { hash } = useLocation();
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 960px)').matches);
  const [expanded, setExpanded] = useState(false);
  const handledLoginRequest = useRef(loginRequest);
  const login = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const query = window.matchMedia('(min-width: 960px)');
    const update = () => setWide(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    const requested = loginRequest !== handledLoginRequest.current || hash === '#dang-nhap';
    handledLoginRequest.current = loginRequest;
    if (!requested) return;
    setExpanded(true);
    const frame = window.requestAnimationFrame(() => {
      login.current?.scrollIntoView({ block: 'nearest' });
      login.current?.querySelector<HTMLInputElement>('input[name="username"]')?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [loginRequest, hash]);

  return <section className="landing-hero" aria-labelledby="landing-title">
    <div className="landing-intro">
      <h1 id="landing-title" tabIndex={-1}>Kiểm tra dấu hiệu lừa đảo trước khi chuyển tiền.</h1>
      <p>Dán nội dung đáng ngờ để nhận hướng dẫn. Chia sẻ báo cáo giúp chuyên viên xây luật bảo vệ người tiếp theo.</p>
      <div className="landing-actions">
        <Link className="button primary" to="/app">Kiểm tra ngay</Link>
        <Link className="support-link" to="/demo">Xem demo có hướng dẫn</Link>
      </div>
      <ol className="landing-relay clean-list" aria-label="Từ báo cáo đến bảo vệ giao dịch">{stages.map(stage => <li key={stage.label}>
        <Icon name={stage.icon} /><span>{stage.label}</span>
      </li>)}</ol>
    </div>
    {session ? <section className="panel stack landing-account" aria-labelledby="account-title">
      <h2 id="account-title">Bạn đã đăng nhập</h2>
      <p className="muted">Tiếp tục kiểm tra nội dung, thử giao dịch hoặc xử lý báo cáo trong workspace.</p>
      <Link className="button primary" to="/app">Vào ứng dụng</Link>
    </section> : <details id="dang-nhap" className="landing-login" ref={login} open={wide || expanded}
      onInputCapture={() => setExpanded(true)} onToggle={event => { if (!wide) setExpanded(event.currentTarget.open); }}>
      <summary>Đăng nhập workspace</summary>
      <LoginForm title="Đăng nhập ScamRelay" onSuccess={onSignedIn} />
    </details>}
  </section>;
}
