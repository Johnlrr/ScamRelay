# 03 · Plan frontend: linh

Nhánh `linh`. Chỉ sửa `frontend/**`. Trước 22:00 code trên mock (`VITE_MOCK_AGENT=1`), sau đó nối backend thật.
Mục tiêu: `npm run build` xanh ở mọi commit. Commit nhỏ, không ghi tên AI.

## Thứ tự task

| # | Ưu tiên | Task | File | Ước lượng |
|---|---|---|---|---|
| L1 | MVP | Type + mock + client | **mới** `src/case-types.ts`, `src/mocks/cases.ts`, `src/agent-api.ts` | 15' |
| L2 | MVP | Công tắc vai góc trên trái, đọc `/v1/features` | **mới** `src/role-switch.tsx`; sửa `src/main.tsx` (thêm route `/judge`, `/ops/cases`, `/ops/cases/:id`) | 15' |
| L3 | MVP | Judge Mode: ví trái + thư viện tình huống phải, nút "Chèn" | **mới** `src/judge.tsx`, `src/judge-scenarios.ts`; dùng lại `WalletPage` (`src/wallet.tsx`) | 35' |
| L4 | MVP | Lịch sử giao dịch + "Báo cáo giao dịch này" → analyze → `POST /v1/cases` → hỗ trợ nạn nhân + link hồ sơ | sửa `src/wallet.tsx`; **mới** `src/report-transaction.tsx` | 30' |
| L5 | MVP | Danh sách hồ sơ + chi tiết hồ sơ + dòng thời gian tác tử + nút quyết định | **mới** `src/cases.tsx`, `src/agent-trace.tsx`; dùng lại `RegressionHero` | 40' |
| L6 | **MVP** | Risk Assessment trong Judge Mode: chèn chat → `POST /v1/risk/assess` → cảnh báo, "Vẫn chuyển" / "Hủy" | sửa `src/judge.tsx` | 20' |
| L7 | P2 | Tổng quan FraudOps | **mới** `src/ops-overview.tsx` | 15' |
| L8 | P2 | Kéo-thả artifact (HTML5 DnD, giữ nút Chèn cho bàn phím) | `src/judge.tsx` | 10' |

## Chi tiết

**L1.** `case-types.ts` copy đúng §3 của 02. `agent-api.ts` gồm:
- `getFeatures`, `createCase`, `listCases`, `getCase`, `decideCase`, `assessRisk`. Dùng `request()` trong `api.ts`, mock khi `import.meta.env.VITE_MOCK_AGENT === '1'`.
- Mock RUNNING phải tăng bước theo thời gian để test poll.

**L2.** Hai nút chuyển vai (`role="tablist"`, ≥ 44px): `Người dùng` → `/judge` (mặc định gợi ý) hoặc `/wallet`; `FraudOps` → `/ops/cases`. Đặt trong header của `workspace.tsx`, hoặc làm component gắn trong `App`. **Không đổi luồng đăng nhập hay `/demo` hiện có.** Feature `agent_cases=false` thì ẩn tab Hồ sơ và Judge Mode.

**L3. Judge Mode.**
- Desktop 2 cột: khung điện thoại (component ví hiện có) | thư viện. Mobile 390px: thư viện thành sheet dưới, mở bằng nút "Tình huống".
- `judge-scenarios.ts`: mỗi tình huống `{id, group: 'KNOWN'|'LEGIT'|'NOVEL'|'MISSED', title_vi, wallet: 'W-LAN'|'W-HUNG'|'W-THU', to_account_id, amount_vnd, transfer_note, chat_text?, hint_vi}`.
  - Dùng account seed có sẵn: `ACC-NEW-01/02/03`, `ACC-SUPPLIER`, `ACC-EVN`, `ACC-OLD-*`.
  - Chat chỉ là đoạn ngắn tổng hợp, **không viết thành kịch bản lừa đảo hoàn chỉnh**.
  - Tình huống NOVEL dùng thủ đoạn chưa có luật trong seed, chỉ tồn tại ở file này.
- "Chèn": điền form chuyển tiền của ví (người nhận, số tiền, nội dung). Cần một prop `prefill` cho component chuyển tiền trong `wallet.tsx`, thêm tối thiểu, giữ hành vi cũ khi không truyền.
- Mỗi thẻ hiện "Kỳ vọng xem gì" (ví dụ "Xem ví hỏi lại") nhưng **không hiện đáp án** cho tình huống NOVEL.

**L4.** Lịch sử đã có từ `GET /v1/wallets/{id}/transactions`. Giao dịch `COMMITTED` có nút "Báo cáo giao dịch này", mở form gồm:
- mô tả (bắt buộc), ảnh tùy chọn, checkbox "Đồng ý chuyển hồ sơ cho FraudOps" (mặc định bật).

Gửi `POST /v1/incidents/analyze {text, image_base64, consent_handoff, protect_wallet_id}`, rồi `POST /v1/cases {incident_id, transaction_id, source:"POST_TX_REPORT"}`.
- **Chỉ gọi `/v1/cases` khi đã tick đồng ý.** Bỏ tick thì chỉ hiện hỗ trợ nạn nhân.
- 409 `CASE_EXISTS` thì lấy case_id trong message và hiện link.

Màn kết quả gồm:
- 3 việc cần làm (`actions`, đã có component hiện thẻ hành động: dùng lại, **không tự thêm hotline**);
- "Giữ bằng chứng: chụp màn hình, không xóa tin nhắn";
- mã hồ sơ.

**L5. FraudOps.**
- `/ops/cases`: bộ lọc phân loại (3 chip + Tất cả) và trạng thái, bảng hồ sơ. Hồ sơ `is_seed` có nhãn "Mô phỏng".
- `/ops/cases/:id` gồm các khối:
  1. Bằng chứng gốc.
  2. Phân loại + mức mới + giải thích.
  3. Thông tin còn thiếu.
  4. Vụ và luật liên quan (link sang luật).
  5. Đề xuất phòng vệ kèm `RegressionHero` (truyền `regression` và `previousRegression = regression_before`).
  6. Dòng thời gian tác tử (bước `simulated:true` có chip "Mô phỏng" kèm tooltip "Bước giả lập, không ảnh hưởng kết luận"; `agent-trace.tsx`: mỗi bước có agent, node, kind, summary, ms; RUNNING thì có spinner và `aria-live="polite"`).
  7. Thanh quyết định: Duyệt (chọn stage, **mặc định ASK_ONLY**; ENFORCE_HOLD vẫn chọn được nhưng ghi chú "cần ≥ 2 báo cáo cùng thủ đoạn", lỗi `CORROBORATION_REQUIRED` hiện nguyên văn; ô `override_reason` khi `benign_flagged>0`), Sửa (sang `/ops?rule=`), Từ chối, Yêu cầu thêm.
     - Khi `proposal.fix_applied` có giá trị: checkbox **"Áp phương án sửa đề xuất trước khi duyệt"**, mặc định bật, gửi `apply_fix`. Hiện "trước → sau" bằng `RegressionHero`. Ghi rõ "Tác tử chỉ đề xuất; phương án được áp khi bạn duyệt".
     - Lỗi 409 từ approve (`APPROVE_LOCKED`, `CORROBORATION_REQUIRED`, `INVALID_STAGE_TRANSITION`): hiện nguyên `message_vi` ngay cạnh nút, không đóng màn.
- Poll 2 giây khi RUNNING, dừng ở 90 giây.

## Tiêu chí xong (MVP)
- Judge Mode: chèn tình huống KNOWN → chuyển → ví hỏi lại; chèn LEGIT → cho qua.
- Báo cáo giao dịch đã chuyển → có mã hồ sơ → FraudOps thấy hồ sơ đó (dữ liệu thật, không mock) → trace hiện các bước → Duyệt → chèn cùng thủ đoạn ở ví Tuấn (W-HUNG) → bị hỏi.
- 390×844 và 1440×900 không tràn ngang; nút ≥ 44px; trang Judge Mode dùng được bằng bàn phím.
- `npm run build` xanh; `node qa/browser-cli.mjs` chạy lại `guided-demo` vẫn qua (không làm vỡ demo cũ).

## Không làm
Không sửa `backend/**`, không đổi `api-schema.d.ts` bằng tay (chỉ `npm run gen:types`), không dùng tên hoặc logo MoMo.
