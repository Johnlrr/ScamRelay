import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider, Link, NavLink, Route, Routes, useBlocker, useLocation, useNavigate } from 'react-router-dom';
import { messageOf, money } from './api';
import { demoReport, demoTransfer } from './demo-data';
import { DemoGuide } from './demo-guide';
import { HelpPage } from './help';
import { OpsPage } from './ops';
import { WalletPage } from './wallet';
import { ErrorNotice, Notice, useWorkspace, WorkspaceProvider } from './workspace';
import { Icon } from './icon';
import './style.css';

const flows = [
  { path: '/help?view=messages', name: 'Khoanh vùng', actor: 'Cô Lan và Tuấn', icon: 'message' as const, text: 'Gửi tin nhắn để kiểm tra.' },
  { path: '/ops', name: 'Tiếp sức', actor: 'Chuyên viên Mai', icon: 'review' as const, text: 'Xử lý sự cố và kiểm thử luật.' },
  { path: '/wallet', name: 'Chặn đứng', actor: 'Chú Hùng', icon: 'wallet' as const, text: 'Kiểm tra trước chuyển tiền.' },
];

function Home({ tools }: { tools: ReactNode }) {
  const [demoOpen, setDemoOpen] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  return <div className="home-layout">
    <section className="phone-frame home-wallet" aria-labelledby="wallet-home-title">
      <div className="wallet-home-heading">
        <div><p className="eyebrow">Trải nghiệm trong ví · Mô phỏng</p><h1 id="wallet-home-title">VietWallet</h1></div>
      </div>
      <div className="phone-body stack">
        <section className="wallet-feature stack" aria-labelledby="wallet-feature-title">
          <div className="assistant-identity">
            <span className="assistant-avatar" aria-hidden="true"><Icon name="message" /></span>
            <div><h2 id="wallet-feature-title">Kiểm tra tin nhắn đáng ngờ</h2><p>Dán đoạn chat để nhận hướng dẫn trước khi chuyển tiền.</p></div>
          </div>
          <Link className="button primary" to="/help">Kiểm tra tin nhắn</Link>
        </section>
        <Link className="flow-link wallet-shortcut" to="/wallet">
          <Icon name="wallet" />Chuyển tiền
        </Link>
      </div>
    </section>
    <details className="home-demo" open={demoOpen} onToggle={(event) => setDemoOpen(event.currentTarget.open)}>
      <summary>Kịch bản demo</summary><div className="stack demo-content">
      <p className="muted">Điều khiển lượt trình diễn với dữ liệu tổng hợp.</p>{tools}
      <ul className="flow-links clean-list" aria-label="Ba luồng demo">
        {flows.map((flow) => <li key={flow.path}>
          <Link className="flow-link" to={flow.path}>
            <Icon name={flow.icon} />
            <div className="flow-content"><h2>{flow.name}</h2><span className="flow-actor">{flow.actor}</span><p>{flow.text}</p></div>
          </Link>
        </li>)}
      </ul>
      <details className="judge-guide"><summary>Thử demo trong 5 bước</summary><div className="stack">
        <ol>
          <li>Đăng nhập bằng tài khoản giám khảo tại <Link to="/wallet">Ví sandbox</Link>.</li>
          <li>Mở <Link to="/help?view=messages">Tin nhắn</Link>, chọn Trợ lí, gửi báo cáo của cô Lan và bật đồng ý chia sẻ.</li>
          <li>Thử chuyển tiền từ ví chú Hùng để ghi nhận kết quả ban đầu.</li>
          <li>Tại <Link to="/ops">FraudOps</Link>, biên dịch, sửa cụm loại trừ, chạy lại kiểm thử và duyệt.</li>
          <li>Về Ví sandbox, chạy lại giao dịch và trả lời câu hỏi mục đích.</li>
        </ol>
        <div className="stack demo-samples">
          <h3>Mẫu báo cáo cô Lan</h3><p>{demoReport}</p>
          <h3>Giao dịch chú Hùng</h3>
          <p>{money(demoTransfer.amount_vnd)} · người nhận {demoTransfer.to_account_id}</p>
          <p>Nội dung: <code>{demoTransfer.transfer_note}</code></p>
          <p className="muted">Dùng đúng giao dịch này trước và sau khi duyệt luật. Đây là dữ liệu tổng hợp.</p>
        </div>
      </div></details>
      <a className="support-link" href="/docs">Tài liệu API</a>
    </div></details>
  </div>;
}

function App() {
  const { session, signOut, reset, revision, sessionExpired, demo, startDemo, workBlock } = useWorkspace();
  const [confirm, setConfirm] = useState(false);
  const [startAfterReset, setStartAfterReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [navigationError, setNavigationError] = useState('');
  const main = useRef<HTMLElement>(null);
  const confirmButton = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const blocker = useBlocker(Boolean(workBlock));
  const { pathname } = location;
  const home = pathname === '/';
  const walletView = home || ['/help', '/wallet'].includes(pathname);
  useEffect(() => {
    if (blocker.state === 'blocked') { setNavigationError(workBlock); blocker.reset(); }
    if (!workBlock) setNavigationError('');
  }, [blocker, workBlock]);
  useEffect(() => { if (confirm) confirmButton.current?.focus(); }, [confirm]);

  useEffect(() => {
    setConfirm(false);
    setError('');
    setNotice('');
    window.scrollTo(0, 0);
    main.current?.scrollTo(0, 0);
  }, [location.pathname, location.search]);

  async function resetDemo() {
    if (resetting) return;
    setResetting(true);
    setError('');
    setNotice('');
    try {
      await reset();
      setNotice('Đã đặt lại workspace demo.');
      if (startAfterReset) { startDemo(); navigate('/help'); }
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setResetting(false);
      setConfirm(false);
    }
  }

  const workspaceActions = session && <div className="header-actions">
    <button type="button" className="text-button" onClick={() => { setStartAfterReset(false); setConfirm(!confirm); setError(''); setNotice(''); }} disabled={resetting || Boolean(workBlock)}>Đặt lại demo</button>
    <button type="button" className="text-button" onClick={() => { signOut(); setConfirm(false); setNotice(''); setError(''); }} disabled={resetting || Boolean(workBlock)}>Đăng xuất</button>
  </div>;

  const startControl = session && !confirm && !demo && <div className="demo-start"><button type="button" className="button secondary" disabled={Boolean(workBlock)}
        onClick={() => { setStartAfterReset(true); setConfirm(true); }}>Bắt đầu demo có hướng dẫn</button></div>;

  return <>
    <a className="skip-link" href="#main">Bỏ qua điều hướng</a>
    <header className={walletView ? 'site-header desktop-chrome' : 'site-header'}>
      <div className="site-header__inner">
        <Link className="wordmark" to="/"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>ScamRelay</Link>
        <Link className="message-entry" to="/help?view=messages" aria-current={location.pathname === '/help' ? 'page' : undefined}>
          <Icon name="message" />Tin nhắn
        </Link>
        <nav aria-label="Điều hướng chính">
          <NavLink to="/ops">FraudOps</NavLink>
          <NavLink to="/wallet">Ví sandbox</NavLink>
        </nav>
      </div>
    </header>
    <main id="main" ref={main} className={walletView ? 'site-main site-main--app' : 'site-main'} tabIndex={-1}>
      {sessionExpired && <div className="site-notice"><Notice tone="error">Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại vào workspace demo.</Notice></div>}
      {error && <div className="site-notice"><ErrorNotice error={error} /></div>}
      {navigationError && <div className="site-notice"><Notice tone="warning">{navigationError}</Notice></div>}
      {notice && <div className="site-notice"><Notice tone="success">{notice}</Notice></div>}
      {!home && session && <details className="demo-tools"><summary>Công cụ demo</summary><div className="stack">{workspaceActions}{startControl}</div></details>}
      {session && confirm && <div className="panel stack reset-panel">
        {startAfterReset && <h2>Bắt đầu lượt demo mới</h2>}
        <p>Đặt lại demo sẽ xóa các báo cáo, luật và giao dịch của workspace này.</p>
        <div className="actions">
          <button ref={confirmButton} type="button" className="button danger" onClick={resetDemo} disabled={resetting}>{resetting ? 'Đang đặt lại…' : 'Xác nhận đặt lại'}</button>
          <button type="button" className="button secondary" onClick={() => setConfirm(false)} disabled={resetting}>Quay lại</button>
        </div>
      </div>}
      <DemoGuide />
      <Routes key={revision}>
        <Route path="/" element={<Home tools={<>{workspaceActions}{startControl}{!session && <Link className="support-link" to="/wallet">Đăng nhập demo</Link>}</>} />} />
        <Route path="/help" element={<HelpPage />} />
        <Route path="/ops" element={<OpsPage />} />
        <Route path="/wallet" element={<WalletPage />} />
        <Route path="*" element={<div className="panel stack"><h1>Không tìm thấy trang</h1><Link to="/">Về trang chủ</Link></div>} />
      </Routes>
    </main>
    {walletView && <nav className="wallet-tabs" aria-label="Điều hướng ví">
      <Link to="/" aria-current={home ? 'page' : undefined}><Icon name="home" />Trang chủ</Link>
      <Link to="/help?view=messages" aria-current={pathname === '/help' ? 'page' : undefined}><Icon name="message" />Tin nhắn</Link>
      <Link to="/wallet" aria-current={pathname === '/wallet' ? 'page' : undefined}><Icon name="wallet" />Chuyển tiền</Link>
    </nav>}
    <footer className={walletView ? 'site-footer desktop-chrome' : 'site-footer'}><span>ScamRelay · VietWallet Sandbox</span><span>Mô phỏng với dữ liệu tổng hợp.</span><a href="/docs">Tài liệu API</a></footer>
  </>;
}

const router = createBrowserRouter([{ path: '*', element: <WorkspaceProvider><App /></WorkspaceProvider> }]);
createRoot(document.getElementById('root')!).render(<RouterProvider router={router} />);
