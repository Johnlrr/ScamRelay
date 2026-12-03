import { ApiError, type Schema } from '../api';
import type { AgentStep, CaseDecision, CaseDetail, CreateCaseRequest, RiskRequest, RiskResult } from '../case-types';

const at = new Date().toISOString();
const before: Schema<'RegressionResult'> = { rule_version: 1, benign_checked: 12, benign_flagged: 1, flagged_examples: [{ transfer_note: 'Phí dịch vụ kế toán', amount_vnd: 300000, score: .9, top_anchor: null }], flags_by_anchor: {}, variants_checked: 3, variants_triggered: 3, variants_missed: [], seconds: .2, degraded: false };
const after: Schema<'RegressionResult'> = { ...before, rule_version: 2, benign_flagged: 0, flagged_examples: [] };
const steps: AgentStep[] = [
  { seq: 1, agent: 'INVESTIGATION', node: 'analyze', kind: 'LLM', status: 'OK', summary_vi: 'Đọc nội dung tổng hợp của báo cáo.', ms: 480, at, simulated: true },
  { seq: 2, agent: 'INVESTIGATION', node: 'retrieve_related', kind: 'TOOL', status: 'OK', summary_vi: 'Tìm vụ và luật có liên quan trong workspace.', ms: 60, at, simulated: true },
  { seq: 3, agent: 'INVESTIGATION', node: 'classify', kind: 'DECISION', status: 'OK', summary_vi: 'Tổng hợp dấu hiệu và thông tin còn thiếu.', ms: 8, at, simulated: true },
  { seq: 4, agent: 'DEFENSE', node: 'regression', kind: 'TOOL', status: 'OK', summary_vi: 'Thử phương án phòng vệ trên tập giao dịch mô phỏng.', ms: 200, at, simulated: true },
];
const draft: Schema<'RelayRuleDraft'> = { tactic_family: 'TAX_IMPERSONATION', match_mode: 'ALL', conditions: [], behavior_hints: [], purpose_question: { question_vi: 'Mục đích chuyển khoản này là gì?', options: [], tactic_alert_vi: 'Đây là dữ liệu giao diện mô phỏng.' }, variants: [] };
const base: CaseDetail = { case_id: 'CASE-MOCK-1', source: 'SEED', status: 'NEEDS_REVIEW', classification: 'SUSPECTED_FRAUD', novelty: 'EVOLUTION', title_vi: 'Yêu cầu phí xác minh hộ kinh doanh', amount_vnd: 1200000, created_at: at, is_seed: true, incident_id: null, transaction_id: null, evidence: { text_masked: 'Có người yêu cầu đóng phí xác minh hộ kinh doanh.' }, analysis: null, explanation_vi: 'Báo cáo mô phỏng có dấu hiệu yêu cầu chuyển phí và gây áp lực.', missing_info_vi: ['Chưa xác minh người gửi yêu cầu.'], related: [], proposal: { action: 'NEW_RULE', rule_id: 'RL-MOCK', based_on_rule_id: null, reason_vi: 'Đề xuất phòng vệ để chuyên viên xem xét; chưa được kích hoạt.', regression: after, regression_before: before, fix_applied: { id: 'FIX-MOCK', kind: 'ADD_EXCLUSIONS', title_vi: 'Loại trừ dịch vụ kế toán', detail_vi: 'Bản xem thử phương án giảm khớp nhầm.', added_exclusions: ['dịch vụ kế toán'], removed_anchors: [], draft, regression: after, recommended: true } }, run: { run_id: 'RUN-MOCK-1', status: 'DONE', steps, llm_calls: 1, started_at: at, finished_at: at }, decisions: [] };
export const mockCases: CaseDetail[] = [base, { ...structuredClone(base), case_id: 'CASE-MOCK-2', title_vi: 'Thanh toán hóa đơn điện', classification: 'LIKELY_LEGIT', novelty: 'KNOWN', amount_vnd: 450000, explanation_vi: 'Mẫu giao diện: thanh toán cho đơn vị thu đã xác minh.', missing_info_vi: [], proposal: null, run: null }, { ...structuredClone(base), case_id: 'CASE-MOCK-3', title_vi: 'Báo cáo cần bổ sung thông tin', status: 'INVESTIGATING', classification: 'UNCERTAIN', novelty: null, proposal: null, run: { run_id: 'RUN-MOCK-3', status: 'RUNNING', steps: steps.slice(0, 1), llm_calls: 1, started_at: at, finished_at: null } }];
export const mockRisk: Record<'KNOWN_RULE' | 'NO_SIGNAL' | 'NOVEL', RiskResult> = {
  KNOWN_RULE: { degraded: false, path: 'KNOWN_RULE', classification: 'SUSPECTED_FRAUD', explanation_vi: 'Kết quả giao diện mô phỏng: nội dung khớp một luật đã duyệt.', matched_rule_id: 'RL-MOCK', related: [], case_id: null, steps: [], llm_calls: 0 },
  NO_SIGNAL: { degraded: false, path: 'NO_SIGNAL', classification: 'UNCERTAIN', explanation_vi: 'Chưa đủ thông tin để kết luận là an toàn.', matched_rule_id: null, related: [], case_id: null, steps: [], llm_calls: 0 },
  NOVEL: { degraded: false, path: 'NOVEL', classification: 'UNCERTAIN', explanation_vi: 'Kết quả giao diện mô phỏng: cần xác minh nội dung yêu cầu qua kênh chính thức trước khi chuyển.', matched_rule_id: null, related: [], case_id: null, steps: [{ ...steps[0], agent: 'RISK', node: 'assess', summary_vi: 'Đánh giá ngữ cảnh tổng hợp (dữ liệu giao diện mô phỏng).' }], llm_calls: 1 },
};
const stores = new Map<string, { rows: CaseDetail[]; starts: Map<string, number> }>();
function store(scope: string) {
  if (!stores.has(scope)) stores.set(scope, { rows: structuredClone(mockCases), starts: new Map([['CASE-MOCK-3', Date.now()]]) });
  return stores.get(scope)!;
}
export function mockList(scope: string, classification = '', status = '') {
  return store(scope).rows.filter(row => (!classification || row.classification === classification) && (!status || row.status === status)).map(row => structuredClone(row));
}
export function mockGet(scope: string, id: string) {
  const state = store(scope), row = state.rows.find(item => item.case_id === id);
  if (!row) throw new ApiError(404, 'CASE_NOT_FOUND', 'Không tìm thấy hồ sơ.');
  if (row.run?.status === 'RUNNING') {
    const elapsed = Date.now() - (state.starts.get(id) ?? Date.now());
    row.run.steps = structuredClone(steps.slice(0, Math.min(4, 1 + Math.floor(elapsed / 2000))));
    if (elapsed >= 6000) { row.status = 'NEEDS_REVIEW'; row.run.status = 'DONE'; row.run.finished_at = new Date().toISOString(); row.proposal = row.classification === 'SUSPECTED_FRAUD' ? structuredClone(base.proposal) : null; }
  }
  return structuredClone(row);
}
export function mockCreate(scope: string, body: CreateCaseRequest) {
  const state = store(scope), existing = state.rows.find(row => row.incident_id === body.incident_id);
  if (existing) throw new ApiError(409, 'CASE_EXISTS', 'Hồ sơ đã tồn tại.', [{case_id:existing.case_id}]);
  const id = 'CASE-MOCK-' + crypto.randomUUID().slice(0, 8);
  const row: CaseDetail = { ...structuredClone(base), case_id: id, incident_id: body.incident_id, transaction_id: body.transaction_id ?? null, source: body.source, status: 'INVESTIGATING', proposal: null, created_at: new Date().toISOString(), run: { run_id: 'RUN-' + id, status: 'RUNNING', steps: [], llm_calls: 0, started_at: new Date().toISOString(), finished_at: null } };
  state.rows.unshift(row); state.starts.set(id, Date.now());
  return structuredClone(row);
}
export function mockDecide(scope: string, id: string, body: CaseDecision) {
  const state = store(scope), row = state.rows.find(item => item.case_id === id);
  if (!row) throw new ApiError(404, 'CASE_NOT_FOUND', 'Không tìm thấy hồ sơ.');
  if (body.action === 'APPROVE' && body.stage === 'ENFORCE_HOLD') throw new ApiError(409, 'CORROBORATION_REQUIRED', 'Cần ít nhất 2 báo cáo độc lập cùng thủ đoạn để nâng lên ENFORCE_HOLD.');
  if (body.action === 'APPROVE' && row.status !== 'NEEDS_REVIEW') throw new ApiError(409, 'CASE_NOT_READY', 'Hồ sơ chưa sẵn sàng để duyệt.');
  row.status = body.action === 'APPROVE' ? 'APPROVED' : body.action === 'REJECT' ? 'REJECTED' : body.action === 'REQUEST_INFO' ? 'MORE_INFO' : row.status;
  row.decisions.push({ action: body.action, by: 'Người duyệt (mô phỏng)', at: new Date().toISOString(), note_vi: body.note_vi ?? '' });
  row.run?.steps.push({ seq: row.run.steps.length + 1, agent: 'ORCHESTRATOR', node: 'human_decision', kind: 'HUMAN', status: 'OK', summary_vi: 'Đã ghi nhận quyết định của người duyệt trong bản mô phỏng.', ms: 0, at: new Date().toISOString(), simulated: true });
  return structuredClone(row);
}
export function mockAssess(body: RiskRequest) { return structuredClone(body.context_text || body.image_base64 ? mockRisk.NOVEL : mockRisk.NO_SIGNAL); }
