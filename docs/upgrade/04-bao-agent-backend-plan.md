# 04 · Plan backend và tác tử: bao

Nhánh `bao`. Chỉ sửa `backend/**`. Không đổi prompt, không đổi ngưỡng, không thêm dependency.
LLM và embedding **luôn mock** trong pytest. Mục tiêu: `pytest -q` xanh ở mọi commit. Commit nhỏ, không ghi tên AI.

## Thứ tự task

| # | Ưu tiên | Task | File | Ước lượng |
|---|---|---|---|---|
| B1 | MVP | Bảng mới `CaseRecord`, `AgentRun`; schema `case.py`; `GET /v1/features` + env `AGENT_CASES`, `RISK_ASSESS` | `models.py` (chỉ thêm class), **mới** `schemas/case.py`, `config.py`, **mới** `routers/cases.py`, `main.py` (include_router) | 15' |
| B2 | MVP | Tách logic compile thành hàm dùng lại | `routers/fraudops.py`: rút thân `compile_rule_route` thành `async def compile_for_incident(s, p, incident_id) -> RuleView`; route cũ gọi lại hàm này, **hành vi không đổi** | 10' |
| B3 | MVP | Orchestrator + trace + ngân sách + lock | **mới** `agents/__init__.py`, `agents/state.py`, `agents/orchestrator.py` | 20' |
| B4 | MVP | Investigation: dùng `analysis_json` của incident → retrieve → classify → novelty → giải thích, thông tin thiếu | **mới** `agents/investigation.py` | 25' |
| B5 | MVP | Defense: REUSE / UPDATE / NEW_RULE → `compile_for_incident` → kết quả regression đã có trên RuleView → nếu `benign_flagged>0` thì `suggest_fixes` lấy phương án `recommended` → áp bằng logic `edit_draft` + chạy lại regression | **mới** `agents/defense.py` | 25' |
| B6 | MVP | API `POST /v1/cases`, `GET /v1/cases`, `GET /v1/cases/{id}`, `POST /v1/cases/{id}/decision` | `routers/cases.py` | 25' |
| B7 | MVP | Test | **mới** `tests/test_agent_cases.py` | 20' |
| B8 | P1 | `POST /v1/risk/assess` (dry-run layer1, retrieval, 1 lần LLM khi có ngữ cảnh) | **mới** `agents/risk.py`, `routers/cases.py` | 25' |
| B9 | P2 | `GET /v1/fraudops/overview` | `routers/cases.py` | 10' |
| B10 | P2 | 2–3 hồ sơ seed `is_seed=True`, không có AgentRun, chạy trong `/v1/demo/reset` | `routers/support.py` hoặc hàm seed hiện có | 10' |

## Chi tiết

**B3. Orchestrator.**
- `async def run_case(case_id: str) -> None` mở Session riêng (không dùng Session của request), giữ `_LOCK = asyncio.Lock()`.
- `step(state, agent, node, kind)` là context manager đo ms, append `AgentStep`, **commit `steps_json` sau mỗi bước** để frontend poll thấy tiến trình. Nhớ gán list mới cho cột JSON để SQLAlchemy nhận thay đổi.
- Bọc toàn bộ trong `asyncio.wait_for(..., 60)`. Hết giờ hoặc `llm_calls > 2` thì `BUDGET_EXHAUSTED` và case sang `NEEDS_REVIEW`.
- Exception thì run `FAILED`, case `FAILED`, ghi `summary_vi` không có stacktrace hay PII.
- Route: `LIKELY_LEGIT` thì dừng (proposal `NONE`). `KNOWN` + có luật đang chạy cùng họ thì `REUSE`, không compile. Còn lại thì Defense.

**B4. Investigation (quy tắc ở 01 §4).**
- Incident đã có `analysis_json` từ `/v1/incidents/analyze`, nên **không gọi lại LLM**. Ghi bước `analyze` kind TOOL, summary "Dùng phân tích của báo cáo INC-…".
- Retrieval: `get_matcher().embed_texts([query] + corpus)`. `None` (không có key hoặc lỗi) thì dùng `trigram_cosine`. Loại chính incident hiện tại khỏi corpus.
- Kho trống thì `related=[]`, novelty `NEW`.

**B5. Defense.**
- `UPDATE` tối nay = biên dịch luật mới từ incident này, `based_on_rule_id` = luật cùng họ có điểm cao nhất. Không sửa luật cũ: an toàn hơn, chuyên viên tự rollback luật cũ nếu muốn.
- Luật tạo ra nằm ở stage hiện có sau compile (SHADOW_LOG hoặc DRAFT_INVALID), **không gọi approve**.
- `regression_before` = regression lúc compile; `regression` = sau khi áp phương án sửa (nếu có).
- Lần gọi LLM duy nhất là `compile_rule`. `CACHED_FALLBACK` vẫn được, nhưng ghi rõ trong summary.

**B6. API.**
- `POST /v1/cases` trả 202 kèm `CaseDetail` ngay, rồi `background_tasks.add_task(run_case, case_id)`.
- `decision APPROVE` gọi thẳng hàm `approve(rule_id, ApproveRequest(...), p, s)` của fraudops. Bắt `ApiError` và trả nguyên, để giữ mọi chặn cũ: INVALID_STAGE_TRANSITION, REGRESSION_REQUIRED, CORROBORATION_REQUIRED, override_reason.

**B7. Test** (dùng fixture và mock trong `tests/_fixtures.py` + `conftest.py`):
1. `POST /v1/cases` → chạy `run_case` trực tiếp (không chờ background) → `NEEDS_REVIEW`, có ≥ 4 bước, `llm_calls ≤ 2`, proposal `NEW_RULE` có `rule_id` ở stage chưa chạy.
2. **Tác tử không bao giờ kích hoạt luật:** sau `run_case`, không có luật nào ở ASK_ONLY / ENFORCE_HOLD do run tạo ra.
3. `decision APPROVE` ASK_ONLY → luật sang ASK_ONLY → `evaluate-transfer` của W-HUNG với cùng ghi chú → bị hỏi (TACTIC flow cũ).
4. Phân loại: analysis giả có mode UNCLEAR và không có cue → `LIKELY_LEGIT`, không compile.
5. Hết giờ (patch `compile_for_incident` sleep) → `BUDGET_EXHAUSTED`, case `NEEDS_REVIEW`.
6. `AGENT_CASES=0` → 503 hoặc 404, `/v1/features` trả false.
7. Workspace khác không đọc được case (404).
8. Chạy lại toàn bộ suite: **351+ test vẫn xanh**.

## Không làm
- Không sửa `frontend/**`, không sửa bảng cũ, không đổi `seed_workspace.json`, không đổi prompt hay ngưỡng.
- Không gọi web hay MCP. Không ghi PII vào trace.

Sau khi push: báo linh để chạy `npm run gen:types` (cần backend local chạy ở `/openapi.json`).
