# 04 · Plan backend và tác tử: bao

Nhánh `bao`. Chỉ sửa `backend/**`. Không đổi prompt, không đổi ngưỡng, không thêm dependency.
LLM và embedding **luôn mock** trong pytest. Mục tiêu: `pytest -q` xanh ở mọi commit. Commit nhỏ, không ghi tên AI.

## Thứ tự task

| # | Ưu tiên | Task | File | Ước lượng |
|---|---|---|---|---|
| B1 | MVP | Bảng mới `CaseRecord`, `AgentRun`; schema `case.py`; `GET /v1/features` + env `AGENT_CASES`, `RISK_ASSESS` | `models.py` (chỉ thêm class), **mới** `schemas/case.py`, `config.py`, **mới** `routers/cases.py`, `main.py` (include_router) | 15' |
| B2 | MVP | ~~Tách hàm compile~~ **BỎ**: gọi thẳng các route function của fraudops với `AGENT_PRINCIPAL` (xem Interfaces). Thêm `CaseRecord`, `AgentRun` vào `WORKSPACE_TABLES` (`models.py:215`) để reset demo xóa sạch | `models.py` | 3' |
| B3 | MVP | Orchestrator + trace + ngân sách + lock | **mới** `agents/__init__.py`, `agents/state.py`, `agents/orchestrator.py` | 20' |
| B4 | MVP | Investigation: dùng `analysis_json` của incident → retrieve → classify → novelty → giải thích, thông tin thiếu | **mới** `agents/investigation.py` | 25' |
| B5 | MVP | Defense: REUSE / UPDATE / NEW_RULE → `compile_rule_route` → `regression_test` (compile **không** tự chạy kiểm thử) → nếu `benign_flagged>0` thì `fix_suggestions`, lưu phương án `recommended` vào proposal. **Không áp** phương án (áp qua `edit_draft` sẽ ghi `edited_by_human=true` sai sự thật); người duyệt áp ở B6 | **mới** `agents/defense.py` | 25' |
| B6 | MVP | API `POST /v1/cases`, `GET /v1/cases`, `GET /v1/cases/{id}`, `POST /v1/cases/{id}/decision` | `routers/cases.py` | 25' |
| B7 | MVP | Test | **mới** `tests/test_agent_cases.py` | 20' |
| B8 | **MVP** | `POST /v1/risk/assess` (dry-run layer1, retrieval, 1 lần LLM khi có ngữ cảnh) | **mới** `agents/risk.py`, `routers/cases.py` | 25' |
| B8b | P1 | Tool giả lập `external_check(tactic_family) -> list[str]` (00 §7): một bước `kind:"TOOL", simulated:true` sau `retrieve_related`; chỉ được **nâng** UNCERTAIN → SUSPECTED_FRAUD, ghi nguồn "(mô phỏng)" trong giải thích; test: không bao giờ tạo ra LIKELY_LEGIT | **mới** `agents/external_check.py`, `backend/data/external_check_mock.json` | 10' |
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
- Chuỗi gọi:
  1. `await compile_rule_route(CompileRequest(incident_id=…), p=AGENT_PRINCIPAL, s=s)`, được SHADOW_LOG hoặc DRAFT_INVALID.
  2. Nếu có `rule_json`: `await regression_test(rule_id, p=AGENT_PRINCIPAL, s=s)`.
  3. Nếu `benign_flagged>0`: `await fix_suggestions(rule_id, p=AGENT_PRINCIPAL, s=s)`, lấy `suggestions[recommended]`.
- DRAFT_INVALID thì proposal `NEW_RULE` kèm `reason_vi` "Bản nháp chưa qua validator, cần chuyên viên sửa", không chạy bước 2–3.
- `regression_before` = kết quả bước 2. `fix_applied` = phương án đề xuất (chưa áp). `regression` = `fix_applied.regression` (đã thử trên bản sao).
- **Không gọi approve, không gọi edit_draft.** Lần gọi LLM duy nhất là `compile_rule`. `CACHED_FALLBACK` vẫn được, nhưng ghi rõ trong summary.
- `COMPILE_UNAVAILABLE` (503, Gemini quá tải và không có cache) → bước FAILED, case sang `NEEDS_REVIEW` với proposal `NONE` và lý do "AI quá tải, chuyên viên có thể biên dịch tay ở màn Luật". Không để case kẹt.

**B6. API.**
- `POST /v1/cases` trả 202 kèm `CaseDetail` ngay, rồi `background_tasks.add_task(run_case, case_id)`.
- Incident phải có `consent_handoff=true`, nếu không thì 403 `CONSENT_REQUIRED` (giống fraudops).
- `decision APPROVE` khi có `apply_fix: true` và `proposal.fix_applied`, chạy lần lượt dưới principal của **người duyệt** (nên `edited_by_human=true` là đúng sự thật):
  1. `edit_draft(rule_id, fix.draft, p, s)`
  2. `regression_test(rule_id, p, s)`
  3. `approve(rule_id, ApproveRequest(...), p, s)`
- Không có `apply_fix` thì chỉ chạy `approve`. Bắt `ApiError` và trả nguyên, để giữ mọi chặn cũ: INVALID_STAGE_TRANSITION, REGRESSION_REQUIRED, CORROBORATION_REQUIRED, APPROVE_LOCKED (thiếu `override_reason` khi còn khớp nhầm).
- `GET /v1/cases/{id}`: nếu run `RUNNING` quá 120 giây (Render khởi động lại sẽ giết background task) thì đánh dấu `FAILED` và case `NEEDS_REVIEW`. Không để trạng thái quay mãi.

**Interfaces (tên dùng chung giữa các task):**
- `AGENT_PRINCIPAL(workspace_id) -> Principal(workspace_id=…, username="agent", session_key="agent")`. Dùng cho mọi route function tác tử gọi. Nhật ký luật sẽ ghi actor "agent".
- `run_case(case_id: str) -> None` trong `agents/orchestrator.py`.
- `investigate(state: CaseState, s: Session) -> CaseState` trong `agents/investigation.py`.
- `defend(state: CaseState, s: Session) -> CaseState` trong `agents/defense.py`.
- `case_detail(case: CaseRecord, s: Session) -> CaseDetail` trong `routers/cases.py`, dùng chung cho GET, POST và decision.

## Review Focus (lỗi dễ gặp mà task chưa phủ; mỗi dòng có test trong B7)
1. Người dùng bỏ tick đồng ý chia sẻ → không được mở case (403 `CONSENT_REQUIRED`). Test 9.
2. Bấm reset demo → `agent_case` và `agent_run` của workspace bị xóa. Test 10.
3. Hai giám khảo báo cáo cùng lúc → lượt sau chờ lock. Lock nằm **ngoài** `wait_for(60)` để thời gian chờ không ăn vào ngân sách; bước đầu ghi "Đang chờ lượt". Test 11.
4. Gemini 429 hoặc compile 503 → case `NEEDS_REVIEW`, proposal `NONE`, không kẹt `RUNNING`. Test 12.
5. Cùng một incident gửi `POST /v1/cases` hai lần → 409 `CASE_EXISTS`, message chứa case_id. Test 13.

**B7. Test** (dùng fixture và mock trong `tests/_fixtures.py` + `conftest.py`):
1. `POST /v1/cases` → chạy `run_case` trực tiếp (không chờ background) → `NEEDS_REVIEW`, có ≥ 4 bước, `llm_calls ≤ 2`, proposal `NEW_RULE` có `rule_id` ở stage chưa chạy.
2. **Tác tử không bao giờ kích hoạt luật:** sau `run_case`, không có luật nào ở ASK_ONLY / ENFORCE_HOLD do run tạo ra.
3. `decision APPROVE` ASK_ONLY → luật sang ASK_ONLY → `evaluate-transfer` của W-HUNG với cùng ghi chú → bị hỏi (TACTIC flow cũ).
4. Phân loại: analysis giả có mode UNCLEAR và không có cue → `LIKELY_LEGIT`, không compile.
5. Hết giờ (patch `compile_for_incident` sleep) → `BUDGET_EXHAUSTED`, case `NEEDS_REVIEW`.
6. `AGENT_CASES=0` → 503 hoặc 404, `/v1/features` trả false.
7. Workspace khác không đọc được case (404).
8. Chạy lại toàn bộ suite: **351+ test vẫn xanh**.
9. Incident `consent_handoff=false` → `POST /v1/cases` trả 403.
10. Có case → `reset_workspace` → `select(CaseRecord)` của workspace rỗng.
11. Hai `run_case` gọi đồng thời → chạy tuần tự (thời điểm bắt đầu của run 2 ≥ thời điểm kết thúc của run 1), cả hai DONE.
12. Mock `compile_rule` ném `CompileUnavailable` → case `NEEDS_REVIEW`, proposal `NONE`.
13. `POST /v1/cases` lần 2 cùng incident → 409 `CASE_EXISTS`.
14. Decision APPROVE `apply_fix=true` → nhật ký luật có EDITED với actor là người duyệt, **không phải** "agent".

## Không làm
- Không sửa `frontend/**`, không sửa bảng cũ, không đổi `seed_workspace.json`, không đổi prompt hay ngưỡng.
- Không gọi web hay MCP. Không ghi PII vào trace.

Sau khi push: báo linh để chạy `npm run gen:types` (cần backend local chạy ở `/openapi.json`).
