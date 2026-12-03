# 01 · Kiến trúc tác tử

## 1. Vì sao không dùng LangGraph tối nay

LangGraph là dependency mới. Cài trên Render, khóa phiên bản và gỡ lỗi trong 2 tiếng là rủi ro không đáng.

Thay vào đó viết **bộ điều phối Python thuần** trong `backend/app/agents/`, giữ đúng các khái niệm:
- node là hàm `async (state) -> state`;
- cạnh có điều kiện;
- state có kiểu (Pydantic);
- ngân sách;
- trace bền vững (bảng `AgentRun`);
- điểm dừng chờ người duyệt.

Sau cuộc thi có thể thay bằng `StateGraph` mà không đổi API. Trên slide ghi đúng: "bộ điều phối có kiểm soát", **không ghi LangGraph**.

## 2. Đồ thị

```
                 ┌────────────── Risk Assessment (trước khi chuyển, P1) ──────────────┐
 transfer ctx ──►│ known_rule? ─yes─► KNOWN_RULE (layer1, không gọi AI)                │
                 │     no ► similar_case? ─yes─► SIMILAR_CASE (embedding, không AI)    │
                 │              no ► llm_assess ─► NOVEL (1 lần gọi analyze_incident)  │
                 └─► trả assessment + mở hồ sơ nếu nghi; KHÔNG đổi quyết định gateway ─┘

 report/case ──► Investigation:
                   analyze (đã có incident thì dùng lại analysis, không gọi lại AI)
                   ─► retrieve_related (vụ + luật, embedding / trigram fallback)
                   ─► classify (code, xác định) ─► novelty (code)
                 ─► route:
                   LIKELY_LEGIT hoặc thiếu chứng cứ ─► dừng, status NEEDS_REVIEW
                   KNOWN + luật đang chạy cùng họ  ─► Defense.REUSE (không biên dịch)
                   EVOLUTION / NEW                 ─► Defense.compile (1 lần gọi AI)
                       ─► regression (code) ─► benign_flagged>0 ? đề xuất 1 phương án sửa, thử trên bản sao (code)
                 ─► NEEDS_REVIEW  ═══ dừng: chờ chuyên viên ═══►  approve(+áp phương án)/revise/reject/request_info

Tác tử gọi thẳng các route function hiện có của fraudops (compile_rule_route, regression_test, fix_suggestions)
với AGENT_PRINCIPAL; không refactor, hành vi luật giữ nguyên. Tác tử KHÔNG gọi edit_draft/approve:
phương án sửa chỉ được áp khi người duyệt bấm (nhật ký ghi đúng người).
```

## 3. State (Pydantic, `agents/state.py`)

```python
class CaseState(BaseModel):
    case_id: str; workspace_id: str; incident_id: str | None
    source: Literal["POST_TX_REPORT", "USER_REPORT", "RISK_ASSESS"]
    transaction_id: str | None = None
    analysis: IncidentAnalysis | None = None
    related: list[RelatedItem] = []
    classification: Literal["SUSPECTED_FRAUD", "LIKELY_LEGIT", "UNCERTAIN"] | None = None
    novelty: Literal["KNOWN", "EVOLUTION", "NEW"] | None = None
    explanation_vi: str = ""; missing_info_vi: list[str] = []
    proposal: DefenseProposal | None = None
    llm_calls: int = 0; started: float
```

## 4. Quy tắc xác định (code, không dùng LLM)

- **Phân loại:**
  - `SUSPECTED_FRAUD` khi `containment.compute_mode(analysis)` ∈ {MANIPULATION, COMPROMISE}.
  - `LIKELY_LEGIT` khi mode = UNCLEAR, `manipulation_cues` rỗng, không có vụ liên quan ≥ 0.75, và `otp_or_password_disclosed`, `remote_app_installed` ≠ YES.
  - Còn lại là `UNCERTAIN`. **Không bao giờ coi "không khớp" là an toàn.**
  - `external_check` (mô phỏng, 00 §7) chỉ được nâng UNCERTAIN → SUSPECTED_FRAUD, và phải ghi nguồn trong giải thích.
- **Mức mới:**
  - `KNOWN`: có luật đang chạy (`stage` ∈ {ASK_ONLY, ENFORCE_HOLD}) cùng `tactic_family` và độ tương đồng ≥ 0.90 (cùng ngưỡng SEMANTIC_MATCH, không đổi ngưỡng).
  - `EVOLUTION`: cùng family, hoặc độ tương đồng từ 0.75 đến dưới 0.90.
  - Còn lại là `NEW`.
- **Giải thích:** ghép từ `tactic_summary_vi`, `facts` (giữ nhãn provenance), các vụ liên quan và lý do route. Thiếu chứng cứ thì ghi vào `missing_info_vi`. Ví dụ: chưa có ảnh chat, chưa rõ đã lộ OTP (`YesNoUnknown = UNKNOWN`).
- **Retrieval:**
  - Văn bản truy vấn = `tactic_summary_vi` + `manipulation_cues`.
  - Kho gồm `tactic_summary_vi` của các Incident cũ trong workspace và anchors của RelayRuleRow.
  - Dùng `get_matcher().embed_texts` (có cache); khi `None` thì dùng `trigram_cosine`.
  - Trả top 3 vụ + top 3 luật, kèm điểm.

## 5. Ngân sách và an toàn

- Mỗi lượt chạy: **≤ 2 lần gọi LLM** (analyze nếu chưa có, compile), **1 vòng sửa**, timeout 60 giây (`asyncio.wait_for`).
- Hết ngân sách thì dừng ở `NEEDS_REVIEW`, đặt `budget_exhausted=true`.
- Các lượt chạy **tuần tự**: một `asyncio.Lock` toàn cục cho orchestrator. Bài học từ lỗi 502 sáng 03/12: không gather regression.
- Mọi bước ghi `AgentStep`: agent, node, kind, summary_vi, ms, status. Không ghi PII (dùng text đã `mask_pii`).
- Output AI không chạm `stage`, threshold, `option_id`. Duyệt luật chỉ qua endpoint duyệt hiện có, do người bấm.
- Kill switch: env `AGENT_CASES=0` thì router trả 404 và frontend ẩn UI. `RISK_ASSESS=0` tắt riêng mục 2.
- MCP web search: **không làm tối nay**.

## 6. Ánh xạ file

| Khái niệm | File |
|---|---|
| State, model trace | `backend/app/agents/state.py` |
| Node Investigation | `backend/app/agents/investigation.py` |
| Node Defense | `backend/app/agents/defense.py` |
| Risk Assessment | `backend/app/agents/risk.py` |
| Điều phối, ngân sách, trace | `backend/app/agents/orchestrator.py` |
| Bảng mới | `backend/app/models.py` (thêm `CaseRecord`, `AgentRun`; **không sửa bảng cũ**) |
| API | `backend/app/routers/cases.py`, `backend/app/schemas/case.py` |
