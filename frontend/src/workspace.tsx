import { createContext, useContext, useEffect, useState, type Dispatch, type SetStateAction, type FormEvent, type ReactNode } from 'react';
import { ApiError, messageOf, request, type Schema, type Session } from './api';

type Workspace = {
  session: Session | null;
  sessionExpired: boolean;
  revision: number;
  report: ReportState;
  setReport: Dispatch<SetStateAction<ReportState>>;
  lastTransfer: Schema<'TransferRequest'> | null;
  rememberTransfer: (transfer: Schema<'TransferRequest'>) => void;
  signIn: (values: Schema<'LoginRequest'>) => Promise<void>;
  signOut: () => void;
  reset: () => Promise<void>;
  call: <T>(path: string, options?: { method?: 'POST' | 'PUT'; body?: unknown }) => Promise<T>;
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
  const [session, setSession] = useState(readSession);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [revision, setRevision] = useState(0);
  const [report, setReport] = useState<ReportState>(emptyReport);
  const [lastTransfer, setLastTransfer] = useState<Schema<'TransferRequest'> | null>(null);
  useEffect(() => {
    if (session) sessionStorage.setItem(sessionKey, JSON.stringify(session));
    else sessionStorage.removeItem(sessionKey);
  }, [session]);

  const value: Workspace = {
    session,
    sessionExpired,
    revision,
    report, setReport,
    lastTransfer,
    rememberTransfer: setLastTransfer,
    async signIn(body) {
      setSession(await request<Session>('/v1/auth/login', { method: 'POST', body }));
      setReport((current) => ({ ...current, consent: false }));
      setSessionExpired(false);
      setRevision((current) => current + 1);
    },
    signOut() {
      setSession(null);
      setSessionExpired(false);
      setLastTransfer(null);
      setReport(emptyReport);
      setRevision((current) => current + 1);
    },
    async reset() {
      await value.call('/v1/demo/reset', { method: 'POST' });
      setLastTransfer(null);
      setReport(emptyReport);
      setRevision((current) => current + 1);
    },
    async call(path, options) {
      try {
        return await request(path, { ...options, token: session?.access_token });
      } catch (error) {
        if (error instanceof ApiError && error.code === 'INVALID_TOKEN') {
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

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warning' | 'error' | 'success' }) {
  return <div className={'notice notice--' + tone} role={tone === 'error' ? 'alert' : 'status'}>{children}</div>;
}

export function ErrorNotice({ error }: { error: string }) {
  return error ? <Notice tone="error">{error}</Notice> : null;
}

export function LoginForm({ title = 'Đăng nhập sandbox' }: { title?: string }) {
  const { signIn } = useWorkspace();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await signIn({ username: String(fields.get('username')).trim(), password: String(fields.get('password')) });
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setBusy(false);
    }
  }

  return <form className="panel stack login-form" onSubmit={submit}>
    <h2>{title}</h2>
    <p className="muted">Dùng tài khoản giám khảo để mở workspace demo riêng.</p>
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
