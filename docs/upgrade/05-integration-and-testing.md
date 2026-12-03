# 05 · Tích hợp, kiểm thử, deploy

## 1. Lịch (03/12)

| Giờ | bao | linh |
|---|---|---|
| 21:00–21:15 | Đọc 00–02, **khóa hợp đồng** (bao đã đồng ý) | Đọc 00–02, khóa hợp đồng |
| 21:15–22:15 | B1 → B6, B8 | L1 → L6 trên mock |
| **22:15 · Mốc 1** | Push `bao`; báo endpoint chạy local | Pull `origin/bao` vào nhánh thử, `gen:types`, tắt mock |
| 22:15–22:55 | B7 test, B8b, B9–B10 nếu kịp | Nối thật, L7–L8 nếu kịp |
| **22:55 · Mốc 2 (dừng cứng)** | `pytest -q` xanh | `npm run build` xanh + luồng tay 1–7 ở local |
| 22:55–23:05 | — | Merge `bao` rồi `linh` vào `main` (linh làm), chạy lại pytest + build trên `main` |
| **23:05** | — | `scripts/deploy.sh` từ `main` |
| 23:15–23:35 | Theo dõi log Render | Smoke trên live (mục 4) |
| **23:40 · Khóa** | Hỏng thì tắt công tắc (mục 5) | Không deploy code nữa; chỉ đổi biến môi trường đến 23:50 |

Không kịp Mốc 2 thì **không merge**, giữ bản `main` hiện tại. Nếu chỉ một phía xong: frontend tự ẩn UI mới khi `/v1/features` trả 404.
Slide sinh sau khi khóa (khoảng 15 phút), chỉ dựa trên những gì smoke trên live đã qua (mục 6).

## 2. Git

- Mỗi người làm trên nhánh mình. Không `git stash` khi agent khác đang chạy, không `push --force`, không rebase nhánh đã push.
- File chung: `docs/upgrade/*` (chỉ đọc), `frontend/src/api-schema.d.ts` (chỉ sinh bằng `gen:types`, chỉ linh commit).
- Không ai sửa file của người kia. Đổi hợp đồng thì nhắn nhau trước, sửa `02-api-contract.md` trong cùng commit.
- Không commit `ScamRelay.env`, `.env`, `.playwright-cli/`, `.taste-skill/`, `ScamRelay-main-wt/`.

## 3. Kiểm thử trước merge

- **Backend:** `cd backend && .venv/Scripts/pytest -q`, gồm `test_agent_cases.py` và toàn bộ test cũ.
- **Frontend:** `cd frontend && npm run build`.
- **QA cũ:** `guided-demo` (theo thứ tự đã biết), không làm vỡ.
- **Luồng tay trên local** (server tạm port 8001 như trước, judge_01/local-demo-only chỉ ở localhost):
  1. Judge Mode → KNOWN → ví hỏi lại.
  2. Judge Mode → LEGIT → cho qua.
  3. W-LAN chuyển ghi chú của tình huống MISSED → cho qua → "Báo cáo giao dịch này" → có hồ sơ.
  4. FraudOps: hồ sơ RUNNING → NEEDS_REVIEW, trace ≥ 4 bước, có kết quả kiểm thử.
  5. Duyệt ASK_ONLY.
  6. W-HUNG chuyển cùng thủ đoạn → bị hỏi.
  7. (P1) Judge Mode → NOVEL + chat → cảnh báo kèm giải thích; "Hủy" thì không tạo giao dịch.

## 4. Smoke trên live sau deploy

- `/healthz` 200.
- Chạy lại luồng 3 → 6 một lần. Ghi thời gian chạy tác tử thực tế (để nói trong video).
- Bấm "Đề xuất cách sửa" 2 lần: không có lỗi 502.

## 5. Công tắc tắt (không cần deploy lại code)

Render → Environment:
- `AGENT_CASES=0`: ẩn toàn bộ phần mới, app quay về luồng cũ.
- `RISK_ASSESS=0`: chỉ tắt đánh giá tình huống lạ.

Đổi biến môi trường thì Render tự khởi động lại, mất khoảng 1–2 phút. Làm muộn nhất 23:50.

## 6. Bằng chứng và slide

- Chụp màn hình trace thật và hồ sơ thật vào `docs/hackathon/judge-evidence/r5/`.
- Slide ghi: "3 tác tử chuyên trách, bộ điều phối có kiểm soát, AI đề xuất, code kiểm chứng, người duyệt".
  - Số liệu chỉ lấy từ chạy thật, dạng x/n.
  - Không ghi LangGraph.
  - Không ghi "tự học" khi luật còn phải chờ người duyệt; ghi "học từ vụ bị bỏ sót, sau khi chuyên viên duyệt".
