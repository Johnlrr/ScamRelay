// Hợp đồng tạm theo docs/upgrade/02; thay bằng Schema khi backend sinh OpenAPI.
import type { Schema } from './api';

export type AgentName = 'RISK' | 'INVESTIGATION' | 'DEFENSE' | 'ORCHESTRATOR';
export type StepKind = 'TOOL' | 'LLM' | 'DECISION' | 'HUMAN';
export type CaseStatus = 'NEW' | 'INVESTIGATING' | 'NEEDS_REVIEW' | 'APPROVED' | 'REJECTED' | 'MORE_INFO' | 'FAILED';
export type Classification = 'SUSPECTED_FRAUD' | 'LIKELY_LEGIT' | 'UNCERTAIN';
export type Novelty = 'KNOWN' | 'EVOLUTION' | 'NEW';
export type AgentStep = { seq: number; agent: AgentName; node: string; kind: StepKind; status: 'OK' | 'SKIPPED' | 'FAILED'; summary_vi: string; ms: number; at: string; simulated?: boolean };
export type RelatedItem = { kind: 'INCIDENT' | 'RULE'; id: string; title_vi: string; score: number; method: 'EMBEDDING' | 'TRIGRAM' | 'FAMILY'; rule_stage?: string | null };
export type DefenseProposal = { action: 'REUSE' | 'UPDATE' | 'NEW_RULE' | 'NONE'; rule_id: string | null; based_on_rule_id: string | null; reason_vi: string; regression: Schema<'RegressionResult'> | null; regression_before: Schema<'RegressionResult'> | null; fix_applied: Schema<'FixSuggestion'> | null };
export type AgentRunView = { run_id: string; status: 'RUNNING' | 'DONE' | 'FAILED' | 'BUDGET_EXHAUSTED'; steps: AgentStep[]; llm_calls: number; started_at: string; finished_at: string | null };
export type CaseSummary = { case_id: string; source: string; status: CaseStatus; classification: Classification | null; novelty: Novelty | null; title_vi: string; amount_vnd: number | null; created_at: string; is_seed: boolean };
export type CaseDetail = CaseSummary & { incident_id: string | null; transaction_id: string | null; evidence: Record<string, unknown>; analysis: Schema<'IncidentAnalysis'> | null; explanation_vi: string; missing_info_vi: string[]; related: RelatedItem[]; proposal: DefenseProposal | null; run: AgentRunView | null; decisions: Record<string, unknown>[] };
export type Features = { agent_cases: boolean; risk_assess: boolean };
export type CreateCaseRequest = { incident_id: string; transaction_id: string | null; source: 'POST_TX_REPORT' | 'USER_REPORT' };
export type CaseDecision = { action: 'APPROVE' | 'REJECT' | 'REQUEST_INFO' | 'REVISE'; stage?: 'ASK_ONLY' | 'ENFORCE_HOLD'; apply_fix?: boolean; ttl_hours?: number; override_reason?: string | null; note_vi?: string };
export type RiskRequest = Schema<'TransferRequest'> & { context_text?: string | null; image_base64?: string | null };
export type RiskResult = { path: 'KNOWN_RULE' | 'SIMILAR_CASE' | 'NOVEL' | 'NO_SIGNAL'; classification: Classification; explanation_vi: string; matched_rule_id: string | null; related: RelatedItem[]; case_id: string | null; steps: AgentStep[]; llm_calls: number; degraded?: boolean };

export const classificationLabels: Record<Classification, string> = { SUSPECTED_FRAUD: 'Nghi lừa đảo', LIKELY_LEGIT: 'Có vẻ hợp lệ', UNCERTAIN: 'Chưa rõ' };
export const caseStatusLabels: Record<CaseStatus, string> = { NEW: 'Mới tiếp nhận', INVESTIGATING: 'Đang điều tra', NEEDS_REVIEW: 'Chờ chuyên viên', APPROVED: 'Đã duyệt', REJECTED: 'Đã từ chối', MORE_INFO: 'Cần bổ sung', FAILED: 'Chưa hoàn tất' };
export const noveltyLabels: Record<Novelty, string> = { KNOWN: 'Đã biết', EVOLUTION: 'Biến thể mới', NEW: 'Thủ đoạn mới' };
