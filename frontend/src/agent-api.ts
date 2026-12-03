import { ApiError } from './api';
import type { CaseDecision, CaseDetail, CaseSummary, CreateCaseRequest, Features, RiskRequest, RiskResult } from './case-types';

export const MOCK_AGENT = import.meta.env.VITE_MOCK_AGENT === '1';
export type AgentTransport = <T>(path: string, options?: { method?: 'POST' | 'PUT'; body?: unknown }) => Promise<T>;
export function agentApi(call: AgentTransport, scope: string) {
  return {
    async getFeatures(): Promise<Features> {
      if (MOCK_AGENT) return { agent_cases: true, risk_assess: true };
      try { return await call<Features>('/v1/features'); }
      catch (error) { if (error instanceof ApiError && error.status === 404) return { agent_cases: false, risk_assess: false }; throw error; }
    },
    async createCase(body: CreateCaseRequest): Promise<CaseDetail> {
      return MOCK_AGENT ? (await import('./mocks/cases')).mockCreate(scope, body) : call('/v1/cases', { method: 'POST', body });
    },
    async listCases(classification = '', status = ''): Promise<CaseSummary[]> {
      const query = new URLSearchParams(); if (classification) query.set('classification', classification); if (status) query.set('status', status);
      return MOCK_AGENT ? (await import('./mocks/cases')).mockList(scope, classification, status) : call('/v1/cases?' + query);
    },
    async getCase(id: string): Promise<CaseDetail> { return MOCK_AGENT ? (await import('./mocks/cases')).mockGet(scope, id) : call('/v1/cases/' + encodeURIComponent(id)); },
    async decideCase(id: string, body: CaseDecision): Promise<CaseDetail> { return MOCK_AGENT ? (await import('./mocks/cases')).mockDecide(scope, id, body) : call('/v1/cases/' + encodeURIComponent(id) + '/decision', { method: 'POST', body }); },
    async assessRisk(body: RiskRequest): Promise<RiskResult> { return MOCK_AGENT ? (await import('./mocks/cases')).mockAssess(body) : call('/v1/risk/assess', { method: 'POST', body }); },
  };
}
