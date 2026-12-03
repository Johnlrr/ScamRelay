import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider, Link, NavLink, Navigate, Route, Routes, useBlocker, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { messageOf } from './api';
import { Surface } from './responsive-surface';
import { Icon } from './icon';
import { ArchitecturalBackground } from './architectural-background';
import { DemoGuide, demoSteps } from './demo-guide';
import { DemoLanding } from './demo-landing';
import { HelpPage } from './help';
import { LandingPage } from './landing';
import { OpsPage } from './ops';
import { WalletPage } from './wallet';
import { AgentAccess, AgentFeatures, RoleSwitch, useAgentFeatures } from './role-switch';
import { JudgePage } from './judge';
import { CasesPage, CasePage } from './cases';
import { OpsOverview } from './ops-overview';
import { TransactionHistoryPage } from './report-transaction';
import { ErrorNotice, LoginForm, Notice, useWorkspace, WorkspaceProvider } from './workspace';
import './style.css';
import { DemoWalkthrough } from './demo-walkthrough';
import './landing.css';
import './design-tokens.css';
import './architectural.css';
import './accordion.css';
import './agent-upgrade.css';

function LoginPage() {
  const { session, workBlock } = useWorkspace();
  const [search] = useSearchParams();
  const next = search.get('next') ?? '/app';
  const target = ['/app', '/wallet', '/ops', '/demo'].includes(next) ? next : '/app';
  return session ? workBlock ? <p role="status">Đang mở trang…</p> : <Navigate to={target} replace /> : <section className="task-page stack">
    <div className="page-intro"><h1 tabIndex={-1}>Đăng nhập</h1><p>Truy cập ví thử nghiệm và không gian làm việc chống gian lận.</p></div>
    <LoginForm title="Tài khoản truy cập" />
    <Link className="button quiet self-start" to="/app">Tiếp tục kiểm tra không cần đăng nhập</Link>
  </section>;
}

function DemoRun({ children }: { children: ReactNode }) {
  const { demo, session, workBlock } = useWorkspace();
  const { pathname } = useLocation();
  if (!session || !demo) return workBlock ? null : <Navigate to="/demo" replace />;
  const expected = demoSteps[demo.step - 1].path;
  if (pathname !== expected) return <Navigate to={expected} replace />;
  return children;
}

function Home({ loginRequest, onSignedIn }: { loginRequest: number; onSignedIn: () => void }) {
  const [search] = useSearchParams();
  return search.get('demo') === 'start' ? <Navigate to="/demo" replace /> : <LandingPage loginRequest={loginRequest} onSignedIn={onSignedIn} />;
}

function App() {
  const { session, signOut, reset, revision, sessionExpired, demo, startDemo, workBlock } = useWorkspace();
  const [confirm, setConfirm] = useState(false);
  const features = useAgentFeatures();
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState('');
  const [navigationError, setNavigationError] = useState('');
  const [loginRequest, setLoginRequest] = useState(0);
  const [landingSignedIn, setLandingSignedIn] = useState(false);
  const main = useRef<HTMLElement>(null);
  const confirmButton = useRef<HTMLButtonElement>(null);
  const resetLock = useRef(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const blockRef = useRef(false);
  blockRef.current = Boolean(workBlock) || resetting;
  const blocker = useBlocker(() => blockRef.current);
  const inDemo = location.pathname === '/demo' || location.pathname.startsWith('/demo/');
  const isLanding = location.pathname === '/';
  const blockReason = resetting ? 'Đang đặt lại workspace. Chờ hoàn tất trước khi chuyển trang.' : workBlock;
  useEffect(() => {
    if (blocker.state === 'blocked') { setNavigationError(blockReason); blocker.reset(); }
    if (!blockReason) setNavigationError('');
  }, [blocker, blockReason]);
  useEffect(() => { if (confirm) confirmButton.current?.focus(); }, [confirm]);
  useEffect(() => {
    if (!resetting) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [resetting]);
  useEffect(() => {
    setConfirm(false); setError(''); setNavigationError('');
    setMobileMenu(false);
    window.scrollTo(0, 0);
    main.current?.querySelector<HTMLHeadingElement>('h1')?.focus({ preventScroll: true });
  }, [location.pathname, location.search]);
  useEffect(() => {
    if (landingSignedIn && session && !workBlock) {
      setLandingSignedIn(false);
      if (location.pathname === '/') navigate('/app', { replace: true });
    }
  }, [landingSignedIn, session, workBlock, location.pathname, navigate]);

  async function beginDemo() {
    if (resetLock.current || workBlock) return;
    resetLock.current = true;
    setResetting(true); setError('');
    try {
      await reset();
      startDemo();
      setConfirm(false);
    } catch (cause) {
      setError(messageOf(cause));
    } finally { resetLock.current = false; setResetting(false); }
  }
  useEffect(() => {
    if (demo && location.pathname === '/demo' && !resetting) navigate(demoSteps[demo.step - 1].path);
  }, [demo, location.pathname, navigate, resetting]);

  // A new hash already focuses the form. Only repeat the request at the same hash.
  const requestLoginFocus = () => {
    if (location.hash === '#dang-nhap') setLoginRequest((current) => current + 1);
  };
  const account = session
    ? <button type="button" className="text-button" disabled={Boolean(workBlock) || resetting} onClick={signOut}>Đăng xuất</button>
    : location.pathname === '/demo'
      ? <Link to="/demo#dang-nhap" onClick={requestLoginFocus}>Đăng nhập</Link>
      : <Link to={'/login?next=' + encodeURIComponent(inDemo ? '/demo' : location.pathname)}>Đăng nhập</Link>;
  const roleNavigation = features.agent_cases && !inDemo;
  const isAdmin = location.pathname.startsWith('/ops');
  const functionalNavigation = roleNavigation && isAdmin ? <>
    <NavLink to="/ops/overview">Tổng quan</NavLink><NavLink to="/ops/review">Chờ duyệt</NavLink><NavLink to="/ops/cases" end>Hồ sơ</NavLink><NavLink to="/ops" end>Luật phòng vệ</NavLink>
  </> : roleNavigation ? <><NavLink to="/judge" className={({ isActive }) => isActive || location.pathname === '/wallet' ? 'active' : undefined}>Ví thử nghiệm</NavLink><NavLink to="/wallet/history">Lịch sử giao dịch</NavLink><NavLink to="/app">Kiểm tra tin nhắn</NavLink></> : <><NavLink to="/app">Kiểm tra tin nhắn</NavLink><NavLink to="/wallet">Ví thử nghiệm</NavLink></>;
  const secondaryNavigation = <>
    {!roleNavigation && <NavLink to="/ops">Quản trị viên</NavLink>}
    {(!roleNavigation || !isAdmin) && <NavLink to="/demo">Demo</NavLink>}
    {account}
  </>;
  return <div className={isLanding ? 'landing-shell' : 'product-shell'}>
    {!isLanding && <ArchitecturalBackground className="page-architecture" />}
    <a className="skip-link" href="#main">Bỏ qua điều hướng</a>
    <header className={isLanding ? 'site-header landing-header' : !session ? 'site-header guest-header' : 'site-header'}>
      <div className="site-header__inner">
        <Link className="wordmark" to="/"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>ScamRelay</Link>
        {session && <RoleSwitch />}
        {isLanding ? <nav className="landing-nav" aria-label="Giới thiệu và truy cập">
          <Link to="/demo">Demo</Link>
          {session ? <Link to="/app">Vào ứng dụng</Link> : <Link to="/#dang-nhap" onClick={requestLoginFocus}>Đăng nhập</Link>}
        </nav> : !session ? <nav className="guest-nav" aria-label="Tài khoản">{account}</nav> : <>
        <nav aria-label="Chức năng chính" className="primary-nav">
          {functionalNavigation}
        </nav>
        {roleNavigation && !isAdmin && <button type="button" className="judge-mode-label judge-mode-switch" aria-pressed={location.pathname === '/judge'} disabled={Boolean(workBlock) || resetting} title={location.pathname === '/judge' ? 'Tắt để dùng ví như người dùng thật, không có tình huống và gợi ý' : 'Bật để hiện thư viện tình huống mô phỏng'} onClick={() => navigate(location.pathname === '/judge' ? '/wallet' : '/judge')}>Judge mode: {location.pathname === '/judge' ? 'Bật' : 'Tắt'}</button>}
        <nav aria-label="Không gian làm việc và tài khoản" className="secondary-nav">{secondaryNavigation}</nav>
        <div className="mobile-menu">
          <button type="button" className="button secondary" aria-label="Mở điều hướng" aria-expanded={mobileMenu} onClick={() => setMobileMenu(true)}><Icon name="menu" /></button>
          <Surface title="Bạn muốn đến đâu?" open={mobileMenu} onOpenChange={setMobileMenu}>
            <nav className="mobile-navigation" aria-label="Điều hướng sản phẩm" onClick={(event) => { if ((event.target as Element).closest('a,button')) setMobileMenu(false); }}>
              {functionalNavigation}{secondaryNavigation}
            </nav>
          </Surface>
        </div></>}
      </div>
    </header>
    <main id="main" ref={main} className="site-main website-main" tabIndex={-1}>
      {sessionExpired && <Notice tone="error">Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.</Notice>}
      {navigationError && <Notice tone="warning">{navigationError}</Notice>}
      {inDemo && demo && <div className="demo-toolbar">
        <span>Demo có hướng dẫn</span>
        <div className="actions">
          <button type="button" className="button secondary compact" disabled={Boolean(workBlock) || resetting} onClick={() => { setConfirm(true); setError(''); }}>Bắt đầu lại demo</button>
          <Link className="button quiet compact" to="/app">Thoát demo</Link>
        </div>
      </div>}
      {inDemo && session && <Surface title="Bắt đầu lượt demo mới" open={confirm} onOpenChange={setConfirm} busy={resetting} className="reset-panel"
        onOpenAutoFocus={(event) => { event.preventDefault(); confirmButton.current?.focus(); }}>
        <p>Bắt đầu demo sẽ xóa báo cáo, luật và giao dịch trong workspace đang dùng, kể cả dữ liệu từ phần sử dụng thông thường.</p>
        <ErrorNotice error={error} />
        <div className="actions">
          <button ref={confirmButton} type="button" className="button danger" onClick={beginDemo} disabled={resetting || Boolean(workBlock)}>{resetting ? 'Đang đặt lại…' : 'Xác nhận đặt lại'}</button>
          <button type="button" className="button secondary" onClick={() => { setConfirm(false); setError(''); }} disabled={resetting}>Quay lại</button>
        </div>
      </Surface>}
      {inDemo && <DemoGuide />}
      <div className={isLanding ? undefined : 'app-route-frame'} key={location.pathname}>
      <Routes key={revision}>
        <Route path="/" element={<Home loginRequest={loginRequest} onSignedIn={() => setLandingSignedIn(true)} />} />
        <Route path="/app" element={<HelpPage />} />
        <Route path="/help" element={<Navigate to="/app" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/ops" element={<OpsPage />} />
        <Route path="/wallet" element={<WalletPage />} />
        <Route path="/judge" element={<AgentAccess><JudgePage /></AgentAccess>} />
        <Route path="/wallet/history" element={<AgentAccess><TransactionHistoryPage /></AgentAccess>} />
        <Route path="/ops/cases" element={<AgentAccess><CasesPage /></AgentAccess>} />
        <Route path="/ops/review" element={<AgentAccess><CasesPage key="review" pending /></AgentAccess>} />
        <Route path="/ops/overview" element={<AgentAccess><OpsOverview /></AgentAccess>} />
        <Route path="/ops/cases/:id" element={<AgentAccess><CasePage /></AgentAccess>} />
        <Route path="/demo" element={<DemoLanding onStart={() => { setConfirm(true); setError(''); }} disabled={resetting || Boolean(workBlock)} loginRequest={loginRequest} />} />
        <Route path="/demo/kich-ban" element={<DemoWalkthrough />} />
        <Route path="/demo/help" element={<DemoRun><HelpPage /></DemoRun>} />
        <Route path="/demo/ops" element={<DemoRun><OpsPage /></DemoRun>} />
        <Route path="/demo/wallet" element={<DemoRun><WalletPage /></DemoRun>} />
        <Route path="*" element={<section className="panel stack"><h1>Không tìm thấy trang</h1><Link className="support-link" to="/app">Về trang kiểm tra</Link></section>} />
      </Routes>
      </div>
    </main>
    <footer className="site-footer"><span>ScamRelay · Bản thử nghiệm với dữ liệu tổng hợp, không chuyển tiền thật.</span>{session && <a href="/docs">Tài liệu API</a>}</footer>
  </div>;
}

const router = createBrowserRouter([{ path: '*', element: <WorkspaceProvider><AgentFeatures><App /></AgentFeatures></WorkspaceProvider> }]);
createRoot(document.getElementById('root')!).render(<RouterProvider router={router} />);
