import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { agentApi, MOCK_AGENT } from './agent-api';
import type { Features } from './case-types';
import { useWorkspace } from './workspace';

const disabled: Features = { agent_cases: false, risk_assess: false };
const Context = createContext<Features>(disabled);
export function AgentFeatures({ children }: { children: ReactNode }) {
  const { call, session, revision } = useWorkspace();
  const [features, setFeatures] = useState<Features>(disabled);
  useEffect(() => {
    let active = true;
    setFeatures(disabled);
    if (session) void agentApi(call, session.workspace_id + ':' + revision).getFeatures()
      .then(value => { if (active) setFeatures(value); }).catch(() => { if (active) setFeatures(disabled); });
    return () => { active = false; };
  }, [session?.workspace_id, revision]);
  return <Context.Provider value={features}>{children}</Context.Provider>;
}
export function useAgentFeatures() { return useContext(Context); }
export function useAgentApi() {
  const { call, session, revision } = useWorkspace();
  return agentApi(call, (session?.workspace_id ?? 'guest') + ':' + revision);
}
export function RoleSwitch() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { workBlock } = useWorkspace();
  const features = useAgentFeatures();
  if (!features.agent_cases || (pathname.startsWith('/demo') && pathname !== '/demo/kich-ban') || pathname === '/') return null;
  const ops = pathname.startsWith('/ops');
  const walk = pathname === '/demo/kich-ban';
  const tabs: [string, string, boolean][] = [['Kịch bản demo', '/demo/kich-ban', walk], ['Người dùng', '/judge', !ops && !walk], ['Quản trị viên', '/ops/overview', ops]];
  return <div className="role-switch" role="tablist" aria-label="Vai sử dụng">
    {tabs.map(([label, to, selected], index) =>
      <button key={to} type="button" role="tab" aria-selected={selected} tabIndex={selected ? 0 : -1}
        disabled={Boolean(workBlock)} onClick={() => navigate(to)}
        onKeyDown={event => { if (['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) { event.preventDefault(); const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length; navigate(tabs[next][1]); } }}>{label}</button>)}
  </div>;
}
export function AgentAccess({ children }: { children: ReactNode }) {
  const { session } = useWorkspace();
  const features = useAgentFeatures();
  if (!session) return <section className="task-page stack"><p className="muted" role="status">Đang chuẩn bị không gian demo…</p></section>;
  if (!features.agent_cases) return <section className="task-page stack"><h1>Hồ sơ chưa được bật</h1><p>Ví và luồng kiểm tra hiện tại vẫn sẵn sàng.</p><Link className="button secondary self-start" to="/wallet">Mở ví thử nghiệm</Link></section>;
  return <>{MOCK_AGENT && <p className="agent-mock-notice" role="status">Bản xem thử · Dữ liệu tác tử mô phỏng</p>}{children}</>;
}
