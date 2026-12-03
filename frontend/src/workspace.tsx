import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction, type FormEvent, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { ApiError, messageOf, request, type Schema, type Session } from './api';
import { demoReport, demoTransfer } from './demo-data';

type Workspace = {
  session: Session | null;
  sessionExpired: boolean;
  revision: number;
  report: ReportState;
  setReport: Dispatch<SetStateAction<ReportState>>;
  demo: DemoState | null;
  setDemo: Dispatch<SetStateAction<DemoState | null>>;
  startDemo: () => void;
  workBlock: string;
  setWorkBlock: Dispatch<SetStateAction<string>>;
  lastTransfer: Schema<'TransferRequest'> | null;
  rememberTransfer: (transfer: Schema<'TransferRequest'>) => void;
  signIn: (values: Schema<'LoginRequest'>) => Promise<void>;
  signOut: () => void;
  reset: () => Promise<void>;
  call: <T>(path: string, options?: { method?: 'POST' | 'PUT'; body?: unknown }) => Promise<T>;
};

type DemoState = {
  step: number;
  completed: number;
  incidentId: string | null;
  ruleId: string | null;
  savedVersion: number | null;
  transfer: Schema<'TransferRequest'>;
  beforeDecision: Schema<'EvaluateResponse'>['decision'];
  afterDecision: Schema<'SubmitChallengeResponse'>['decision'] | null;
};

type ReportState = {
  evidence: string;
  followup: string;
  messages: string[];
  proxy: boolean;
  wallet: string;
  consent: boolean;
  result: Schema<'AnalyzeResponse'> | null;
  workspaceId: string | null;
};
export const emptyReport: ReportState = {
  evidence: '', followup: '', messages: [], proxy: false, wallet: '', consent: false, result: null, workspaceId: null,
};

const Context = createContext<Workspace | null>(null);
const sessionKey = 'scamrelay-demo-session';

function readSession(): Session | null {
  try {
    const saved: Session | null = JSON.parse(sessionStorage.getItem(sessionKey) ?? 'null');
    return saved?.access_token && Date.parse(saved.expires_at) > Date.now() ? saved : null;
  } catch {
    return null;
  }
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [session, setSession] = useState(readSession);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [revision, setRevision] = useState(0);
  const [report, setReport] = useState<ReportState>(emptyReport);
  const [demo, setDemo] = useState<DemoState | null>(null);
  const [workBlock, setWorkBlock] = useState('');
  const [lastTransfer, setLastTransfer] = useState<Schema<'TransferRequest'> | null>(null);
  const epoch = useRef(0);
  const inDemo = pathname === '/demo' || (pathname.startsWith('/demo/') && pathname !== '/demo/kich-ban');
  useLayoutEffect(() => {
    if (demo && !inDemo) {
      epoch.current++;
      setDemo(null); setReport(emptyReport); setLastTransfer(null); setWorkBlock('');
      setRevision((current) => current + 1);
    }
  }, [demo, inDemo]);
  useEffect(() => {
    if (session) sessionStorage.setItem(sessionKey, JSON.stringify(session));
    else sessionStorage.removeItem(sessionKey);
  }, [session]);
  useEffect(() => {
    if (!session) return;
    const check = () => {
      if (Date.parse(session.expires_at) <= Date.now()) {
        epoch.current++;
        setSession(null); setSessionExpired(true); setDemo(null); setReport(emptyReport);
        setLastTransfer(null); setWorkBlock(''); setRevision((current) => current + 1);
      }
    };
    check();
    const timer = window.setInterval(check, 1000);
    return () => window.clearInterval(timer);
  }, [session]);

  // Bản demo không yêu cầu đăng nhập: tự vào bằng tài khoản demo công khai.
  const autoLogin = useRef(0);
  useEffect(() => {
    if (session || Date.now() - autoLogin.current < 15000) return;
    autoLogin.current = Date.now();
    void request<Session>('/v1/auth/login', { method: 'POST', body: { username: 'admin', password: '123456' } })
      .then((next) => { epoch.current++; setSession(next); setSessionExpired(false); setRevision((current) => current + 1); })
      .catch(() => { autoLogin.current = 0; });
  }, [session]);

  const value: Workspace = {
    session,
    sessionExpired,
    revision,
    report, setReport,
    demo: inDemo ? demo : null, setDemo, workBlock, setWorkBlock,
    startDemo() {
      setReport({ ...emptyReport, evidence: demoReport, proxy: true, wallet: 'W-LAN' });
      setDemo({ step: 1, completed: 0, incidentId: null, ruleId: null, savedVersion: null,
        transfer: { ...demoTransfer }, beforeDecision: null, afterDecision: null });
    },
    lastTransfer,
    rememberTransfer: setLastTransfer,
    async signIn(body) {
      const nextSession = await request<Session>('/v1/auth/login', { method: 'POST', body });
      epoch.current++;
      setSession(nextSession);
      setReport((current) => ({ ...current, consent: false }));
      setSessionExpired(false);
      setRevision((current) => current + 1);
    },
    signOut() {
      epoch.current++;
      setSession(null);
      setSessionExpired(false);
      setLastTransfer(null);
      setReport(emptyReport);
      setDemo(null); setWorkBlock('');
      setRevision((current) => current + 1);
    },
    async reset() {
      await value.call('/v1/demo/reset', { method: 'POST' });
      epoch.current++;
      setLastTransfer(null);
      setReport(emptyReport);
      setDemo(null); setWorkBlock('');
      setRevision((current) => current + 1);
    },
    async call<T>(path: string, options?: { method?: 'POST' | 'PUT'; body?: unknown }): Promise<T> {
      const requestedEpoch = epoch.current;
      try {
        const result = await request<T>(path, { ...options, token: session?.access_token });
        if (requestedEpoch !== epoch.current) throw new Error('Workspace hoặc phiên đã thay đổi. Vui lòng thử lại.');
        return result;
      } catch (error) {
        if (requestedEpoch === epoch.current && error instanceof ApiError && error.code === 'INVALID_TOKEN') {
          value.signOut();
          setSessionExpired(true);
          throw new Error('Phiên đã hết hạn. Vui lòng đăng nhập lại.');
        }
        throw error;
      }
    },
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useWorkspace() {
  const workspace = useContext(Context);
  if (!workspace) throw new Error('Thiếu workspace');
  return workspace;
}

export function useWorkBlock(busy: boolean, dirty = false, pending = false) {
  const { setWorkBlock } = useWorkspace();
  const reason = busy ? 'Đang gửi yêu cầu. Chờ kết quả trước khi chuyển trang hoặc bước.'
    : dirty ? 'Có bản nháp chưa lưu. Lưu hoặc bỏ thay đổi trước khi chuyển trang hoặc bước.'
    : pending ? 'Giao dịch đang chờ xác nhận mục đích. Hoàn tất câu hỏi hoặc chờ hết hạn trước khi chuyển trang.' : '';
  useEffect(() => {
    setWorkBlock(reason);
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    if (reason) window.addEventListener('beforeunload', warn);
    return () => { setWorkBlock(''); window.removeEventListener('beforeunload', warn); };
  }, [reason, setWorkBlock]);
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warning' | 'error' | 'success' }) {
  return <div className={'notice notice--' + tone} role={tone === 'error' ? 'alert' : 'status'}>{children}</div>;
}

export function ErrorNotice({ error }: { error: string }) {
  return error ? <Notice tone="error">{error}</Notice> : null;
}

export function LoginForm({ title = 'Đăng nhập sandbox', onSuccess }: { title?: string; onSuccess?: () => void }) {
  const { signIn } = useWorkspace();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  useWorkBlock(busy);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    submitting.current = true;
    setError('');
    try {
      await signIn({ username: String(fields.get('username')).trim(), password: String(fields.get('password')) });
      onSuccess?.();
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return <form className="panel stack login-form" onSubmit={submit}>
    <h2>{title}</h2>
    <p className="muted login-demo-hint">Demo: <span>admin</span> hoặc <span>user</span> · Mật khẩu: <span>123456</span></p>
    <label>Tên đăng nhập<input name="username" autoComplete="username" required /></label>
    <label>Mật khẩu<input name="password" type="password" autoComplete="current-password" required /></label>
    <ErrorNotice error={error} />
    <button className="button primary" disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
  </form>;
}

export function ContactLinks({ channels }: { channels: Schema<'OfficialChannel'>[] }) {
  const contacts = channels.flatMap((channel) => {
    const href = contactHref(channel);
    return href ? [{ channel, href }] : [];
  });
  return contacts.length > 0 && <ul className="clean-list contact-list">{contacts.map(({ channel, href }) =>
    <li key={channel.id}><a href={href} rel="noreferrer">{channel.title_vi}</a></li>,
  )}</ul>;
}

export function contactHref(contact: Pick<Schema<'OfficialChannel'>, 'contact_type' | 'contact_value' | 'source_url'>) {
  if (!contact.source_url || !contact.contact_value) return null;
  if (contact.contact_type === 'tel' && /^\+?[0-9][0-9 ()-]*$/.test(contact.contact_value)) {
    return 'tel:' + contact.contact_value.replace(/[ ()-]/g, '');
  }
  if (contact.contact_type === 'url') {
    try {
      const url = new URL(contact.contact_value);
      return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
    } catch {
      return null;
    }
  }
  return null;
}
