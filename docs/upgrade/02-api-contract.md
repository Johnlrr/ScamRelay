# 02 · Hợp đồng API (KHÓA lúc 21:15, chỉ đổi khi cả bao và linh đồng ý)

Mọi endpoint mới nằm dưới `/v1`, JSON, lỗi theo format hiện có: `{"error": {"code", "message_vi"}}`. Frontend đã xử lý format này trong `api.ts`.

## 1. Quyền

| Endpoint | Dependency | Ai gọi |
|---|---|---|
| `POST /v1/cases`, `POST /v1/risk/assess`, `GET /v1/features` | `session_principal` (như `/v1/incidents/analyze`) | ví (Lan, Tuấn) |
| `GET /v1/cases*`, `POST /v1/cases/{id}/decision`, `GET /v1/fraudops/overview` | `require_judge` (như `/v1/fraudops/*`) | FraudOps |

Công tắc vai là điều hướng frontend. Giám khảo đăng nhập một lần và dùng cả hai vai.

## 2. Model DB mới (chỉ thêm bảng, `models.py`)

```python
class CaseRecord(SQLModel, table=True):
    __tablename__ = "agent_case"
    id: str = Field(primary_key=True)            # "CASE-" + 8 hex
    workspace_id: str = Field(index=True)
    incident_id: str | None = None
    transaction_id: str | None = None
    source: str                                  # POST_TX_REPORT / USER_REPORT / RISK_ASSESS / SEED
    status: str = "NEW"                          # xem §5
    classification: str | None = None            # SUSPECTED_FRAUD / LIKELY_LEGIT / UNCERTAIN
    novelty: str | None = None                   # KNOWN / EVOLUTION / NEW
    explanation_vi: str = ""
    missing_info_vi: list[str] = _json([])
    related_json: list[dict] = _json([])
    proposal_json: dict | None = _json()
    evidence_json: dict = _json({})              # text đã mask_pii, ghi chú chuyển khoản, số tiền; KHÔNG lưu ảnh
    decision_json: list[dict] = _json([])        # [{action, by, at, note_vi}]
    is_seed: bool = False
    created_at: datetime = _created(); updated_at: datetime = _created()

class AgentRun(SQLModel, table=True):
    __tablename__ = "agent_run"
    id: str = Field(primary_key=True)            # "RUN-" + 8 hex
    workspace_id: str = Field(index=True)
    case_id: str = Field(index=True)
    status: str = "RUNNING"                      # RUNNING / DONE / FAILED / BUDGET_EXHAUSTED
    steps_json: list[dict] = _json([])           # AgentStep[]
    llm_calls: int = 0
    started_at: datetime = _created(); finished_at: datetime | None = _dt()
```

## 3. Schema (`backend/app/schemas/case.py`, file mới)

```python
AgentName = Literal["RISK", "INVESTIGATION", "DEFENSE", "ORCHESTRATOR"]
StepKind = Literal["TOOL", "LLM", "DECISION", "HUMAN"]
CaseStatus = Literal["NEW", "INVESTIGATING", "NEEDS_REVIEW", "APPROVED", "REJECTED", "MORE_INFO", "FAILED"]
Classification = Literal["SUSPECTED_FRAUD", "LIKELY_LEGIT", "UNCERTAIN"]
Novelty = Literal["KNOWN", "EVOLUTION", "NEW"]

class AgentStep(BaseModel):
    seq: int; agent: AgentName; node: str              # "retrieve_related", "compile_rule", ...
    kind: StepKind; status: Literal["OK", "SKIPPED", "FAILED"]
    summary_vi: str                                    # 1 câu, không PII
    ms: int; at: datetime
    simulated: bool = False                            # true = bước giả lập (00 §7): UI hiện chip "Mô phỏng"

class RelatedItem(BaseModel):
    kind: Literal["INCIDENT", "RULE"]; id: str; title_vi: str
    score: float; method: Literal["EMBEDDING", "TRIGRAM", "FAMILY"]
    rule_stage: str | None = None

class DefenseProposal(BaseModel):
    action: Literal["REUSE", "UPDATE", "NEW_RULE", "NONE"]
    rule_id: str | None = None                          # luật được tạo / dùng lại (stage DRAFT/SHADOW, chưa chạy)
    based_on_rule_id: str | None = None                 # khi UPDATE / REUSE
    reason_vi: str
    regression: RegressionResult | None = None          # của phương án sửa (thử trên bản sao); None nếu không cần sửa
    regression_before: RegressionResult | None = None   # luật vừa biên dịch
    fix_applied: FixSuggestion | None = None            # phương án ĐỀ XUẤT, CHƯA áp; người duyệt áp bằng apply_fix

class AgentRunView(BaseModel):
    run_id: str; status: Literal["RUNNING", "DONE", "FAILED", "BUDGET_EXHAUSTED"]
    steps: list[AgentStep]; llm_calls: int; started_at: datetime; finished_at: datetime | None

class CaseSummary(BaseModel):
    case_id: str; source: str; status: CaseStatus
    classification: Classification | None; novelty: Novelty | None
    title_vi: str                                        # tactic_summary_vi rút gọn hoặc "Đang điều tra"
    amount_vnd: int | None; created_at: datetime; is_seed: bool

class CaseDetail(CaseSummary):
    incident_id: str | None; transaction_id: str | None
    evidence: dict                                       # {text_masked, transfer_note, amount_vnd, to_account_id}
    analysis: IncidentAnalysis | None
    explanation_vi: str; missing_info_vi: list[str]
    related: list[RelatedItem]
    proposal: DefenseProposal | None
    run: AgentRunView | None                             # lượt chạy mới nhất
    decisions: list[dict]
```

## 4. Endpoint

### `GET /v1/features` → `{"agent_cases": bool, "risk_assess": bool}`
Lấy từ env `AGENT_CASES`, `RISK_ASSESS` (mặc định "1"). Frontend gọi khi khởi động; 404 hoặc false thì ẩn UI mới.

### `POST /v1/cases` (ví)
```json
req:  {"incident_id": "INC-…", "transaction_id": "TX-…" | null, "source": "POST_TX_REPORT" | "USER_REPORT"}
resp: 202 CaseDetail   // status "INVESTIGATING", run.status "RUNNING"
```
- Frontend gọi **sau** `POST /v1/incidents/analyze` (giữ nguyên endpoint đó, với `consent_handoff: true`). Kết quả analyze vẫn hiện hỗ trợ nạn nhân như cũ.
- Server kiểm tra incident và transaction thuộc workspace, tạo `CaseRecord` + `AgentRun`, rồi chạy orchestrator bằng `BackgroundTasks`.
- Lỗi: 403 `CONSENT_REQUIRED` (incident chưa đồng ý chia sẻ: frontend **không gọi** endpoint này khi người dùng bỏ tick), 404 `INCIDENT_NOT_FOUND`, 404 `TRANSACTION_NOT_FOUND`, 409 `CASE_EXISTS` (incident đã có case thì trả `case_id` trong message), 503 `AGENT_DISABLED`.
- `CaseRecord` và `AgentRun` nằm trong `WORKSPACE_TABLES`: nút reset demo xóa sạch.

### `GET /v1/cases?classification=&status=` → `CaseSummary[]` (mới nhất trước, tối đa 100)
### `GET /v1/cases/{case_id}` → `CaseDetail`
Frontend poll mỗi 2 giây khi `run.status == "RUNNING"`, dừng sau 90 giây và báo "Tác tử chạy lâu hơn dự kiến".

### `POST /v1/cases/{case_id}/decision`
```json
req:  {"action": "APPROVE" | "REJECT" | "REQUEST_INFO" | "REVISE",
       "stage": "ASK_ONLY" | "ENFORCE_HOLD",   // chỉ khi APPROVE
       "apply_fix": false,                     // APPROVE: true = áp phương án sửa tác tử đề xuất (proposal.fix_applied) rồi kiểm thử lại rồi duyệt
       "ttl_hours": 24, "override_reason": null, "note_vi": "…"}
resp: CaseDetail
```
- `APPROVE`: gọi **đúng logic** `fraudops.approve(rule_id, ApproveRequest)` trên `proposal.rule_id`. Giữ mọi kiểm tra cũ: `override_reason` khi còn khớp nhầm, validator, corroboration. Lỗi của approve trả nguyên văn. `REUSE` không có luật mới thì APPROVE chỉ đóng hồ sơ.
- `REVISE`: không đổi luật. Trả về để frontend mở editor luật hiện có (`/ops?rule=<rule_id>`). Status giữ `NEEDS_REVIEW`.
- `REJECT`: chuyển sang `REJECTED`. `REQUEST_INFO`: chuyển sang `MORE_INFO`.
- Mỗi quyết định thêm vào `decision_json` và thêm một `AgentStep{agent:"ORCHESTRATOR", kind:"HUMAN"}`.

### `GET /v1/fraudops/overview` (P2)
```json
{"cases_by_classification": {"SUSPECTED_FRAUD": 3, "LIKELY_LEGIT": 1, "UNCERTAIN": 2},
 "cases_by_status": {"NEEDS_REVIEW": 2, ...}, "active_rules": 4, "runs_last_24h": 5, "llm_calls_last_24h": 9}
```

### `POST /v1/risk/assess` (P1, ví, **trước** khi gọi evaluate-transfer)
```json
req:  {"wallet_id": "W-LAN", "to_account_id": "ACC-NEW-01", "amount_vnd": 5000000,
       "transfer_note": "…", "context_text": "đoạn chat dán vào" | null, "image_base64": null}
resp: {"path": "KNOWN_RULE" | "SIMILAR_CASE" | "NOVEL" | "NO_SIGNAL",
       "classification": "SUSPECTED_FRAUD" | "LIKELY_LEGIT" | "UNCERTAIN",
       "explanation_vi": "…", "matched_rule_id": null, "related": [RelatedItem],
       "case_id": "CASE-…" | null,        // mở hồ sơ RISK_ASSESS khi SUSPECTED_FRAUD/UNCERTAIN
       "steps": [AgentStep], "llm_calls": 0 | 1}
```
- **Không** tạo giao dịch và **không** đổi quyết định gateway. Frontend hiện cảnh báo; người dùng tự chọn "Vẫn chuyển" (gọi evaluate-transfer như cũ) hoặc "Hủy".
- `KNOWN_RULE`: chạy `layer1` dạng dry-run trên ghi chú (không ghi DB, không có LLM).
- `SIMILAR_CASE`: retrieval ≥ 0.75. `NOVEL`: chỉ gọi LLM khi có `context_text` hoặc ảnh. `NO_SIGNAL`: không có ngữ cảnh và không khớp gì; trả `UNCERTAIN` kèm câu "Chưa đủ thông tin để kết luận là an toàn".
- Rate limit dùng `app/ratelimit.py` như analyze.

## 5. Trạng thái hồ sơ

```
NEW ─► INVESTIGATING ─► NEEDS_REVIEW ─► APPROVED
            │                 ├──────► REJECTED
            └─► FAILED        └──────► MORE_INFO ─(báo cáo bổ sung, P2)─► INVESTIGATING
```
FAILED: hiện lỗi kèm nút "Chạy lại" (P2: `POST /v1/cases/{id}/rerun`).

## 6. Loading, lỗi, timeout (frontend)

- Mọi nút gửi đều bị vô hiệu khi đang gửi. GET 502/503/504 tự thử lại 1 lần (đã có trong `api.ts`); POST không tự thử lại.
- Run RUNNING: dòng thời gian hiện từng bước khi poll trả về, có skeleton cho bước kế tiếp.
- `degraded: true` từ AI: hiện Notice "Một phần dùng phân tích dự phòng".

## 7. Mock cho frontend

`frontend/src/mocks/cases.ts` export `mockCases: CaseDetail[]` gồm 3 hồ sơ (FRAUD + NEW_RULE có regression; LIKELY_LEGIT; UNCERTAIN đang RUNNING), cùng `mockRisk` cho 3 path.
- Bật bằng `VITE_MOCK_AGENT=1`. Build production **không** bật.
- Type tạm viết tay trong `frontend/src/case-types.ts` đúng như §3. Khi backend xong thì chạy `npm run gen:types` và thay bằng `Schema<'CaseDetail'>`.
