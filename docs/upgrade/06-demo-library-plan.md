# 06 · Plan: kho tình huống demo (ảnh chat + text đi kèm + kết quả dự phòng + xoay vòng)

> **Chưa làm.** Bắt đầu sau khi bản 05 đã deploy và smoke xong.
> Viết lúc 22:16 ngày 03/12. Xem "Thời gian thực tế" ở cuối trước khi quyết định làm tối nay.

## 1. Mục tiêu

- Giám khảo chọn tình huống từ một kho **24 tình huống** có sẵn, rồi **hệ thống tự chạy cả luồng** để họ xem (§6). Mỗi tình huống có ảnh chụp màn hình chat kiểu điện thoại, nhìn như thật.
- Màn hình chỉ hiện **6 thẻ**. Thẻ nào đã dùng thì rời chỗ, thẻ mới chưa dùng nhảy vào thế chỗ.
- **Ảnh chỉ để giám khảo nhìn.** Backend nhận **text đi kèm ảnh** (transcript soạn sẵn) để nhận diện, nhanh và ổn định hơn đọc ảnh.
  - Ảnh do giám khảo tự upload (không thuộc kho) vẫn đi đường đọc ảnh như hiện có.
- **Gemini lỗi hoặc hết quota thì vẫn có kết quả** cho mọi tình huống trong kho: dùng kết quả Gemini thật đã chạy sẵn, gắn nhãn rõ.

## 2. Luật trung thực (không đổi)

1. **Kết quả dự phòng phải là output Gemini thật, không viết tay** (AGENTS §6, giống `fallback_tactics.json`).
   - Sinh bằng script chạy Gemini thật một lần trên transcript, lưu nguyên văn.
   - Khi dùng: `degraded=true`, UI ghi "Kết quả AI đã chạy trước (Gemini đang quá tải)".
2. **Dự phòng chỉ thay lần gọi LLM, không vào kho tri thức.**
   - Không seed vào Incident hay RelayRule, không đưa vào retrieval hay `external_check`.
   - Tình huống NOVEL vẫn "lạ" với tác tử: retrieval không thấy nó cho đến khi giám khảo thật sự báo cáo.
3. **UI nói đúng cách đang xử lý.**
   - Thẻ kho ghi: "Hệ thống phân tích nội dung chữ đi kèm ảnh".
   - **Không** ghi "AI đọc ảnh" cho tình huống trong kho.
   - Ảnh vẫn giữ nhãn "Ảnh mô phỏng · dữ liệu tổng hợp".
4. **Nội dung chat:** 4–6 dòng ngắn, đủ để kiểm thử, không viết thành kịch bản lừa đảo hoàn chỉnh. Không có số điện thoại, link, STK hay OTP.
5. **Tình huống NOVEL không dùng 3 họ đã có:** thuế HKD, phí lấy lại tiền, giả hỗ trợ cài app. Có thể dùng `JOB_TASK_SCAM`, `IMPERSONATE_AUTHORITY`, `OTHER_NEW`, miễn là chưa có luật hay incident seed.

## 3. Dữ liệu: một file nguồn duy nhất

**`frontend/src/demo-library/scenarios.json`** (linh sở hữu; script backend chỉ đọc):

```json
{ "version": 1, "scenarios": [ {
  "id": "known-hkd-01", "group": "KNOWN", "family_hint": "FAKE_HKD_TAX_VERIFICATION",
  "title_vi": "Cán bộ thuế đòi phí xác minh", "try_vi": "Xem ví hỏi lại trước khi chuyển",
  "wallet": "W-HUNG", "to_account_id": "ACC-OLD-7731", "amount_vnd": 1200000,
  "transfer_note": "xac thuc ho so thue HKD",
  "chat": ["Cán bộ thuế: …", "Tôi: …"], "chat_start": "09:12",
  "transcript_vi": "…bản chữ của đoạn chat, gửi cho backend…",
  "image": "/demo-chats/known-hkd-01.jpg"
} ] }
```

- **24 tình huống:**

  | Nhóm | Số lượng | Nội dung |
  |---|---|---|
  | KNOWN | 8 | 3 họ đã có × biến thể: không dấu, teencode, số tiền khác, ví khác |
  | LEGIT | 6 | tiền điện, nhà cung cấp, học phí, tiền nhà, người thân, hoàn tiền đơn hàng |
  | NOVEL | 6 | nhiệm vụ "like dạo" đặt cọc, phí giải ngân vay online, phí nhận quà hải quan, phí giữ suất trợ cấp, cọc việc làm thêm, giả shipper thu phí COD |
  | MISSED | 4 | đã chuyển xong mới phát hiện, dùng cho "Báo cáo giao dịch này" |

- `family_hint` **chỉ dùng cho QA và báo cáo**. Không bao giờ gửi cho backend hay tác tử.
- Ai viết nội dung: bao (đã nhận việc ở tin nhắn trước) hoặc agent, theo luật §2.4–2.5. Người duyệt nội dung: linh.

## 4. Ảnh chat (sinh sẵn thành file tĩnh)

- **Script** `frontend/qa/render-demo-chats.mjs`:
  - Bundle `src/chat-screenshot.ts` bằng esbuild (đã có trong `node_modules`).
  - Mở Chrome headless (cách đã thử lúc 22:01).
  - Vẽ từng tình huống và ghi ra `frontend/public/demo-chats/<id>.jpg`.
  - 24 ảnh, khoảng 70 KB mỗi ảnh, tổng khoảng 1,7 MB.
- File tĩnh giúp giám khảo bấm **"Tải ảnh"** rồi tự upload ở luồng báo cáo, và giúp ảnh không đổi giữa các lần tải trang.
- Kiểm tra: mở 3 ảnh bất kỳ, xem nhãn mô phỏng, chữ không tràn, dấu tiếng Việt đúng.

## 5. Backend: transcript và dự phòng (bao)

- **Không đổi API.** Frontend gửi `transcript_vi` vào:
  - `context_text` của `/v1/risk/assess` (ví dụ NOVEL/KNOWN trong Judge Mode);
  - `text` của `/v1/incidents/analyze` (MISSED).
  
  Ảnh của tình huống kho **không gửi** (`image_base64: null`), nên nhanh hơn.
- **Script** `bench/gen_scenario_fallback.py`:
  - Đọc `scenarios.json`.
  - Với mỗi transcript: `mask_pii`, gọi **Gemini thật** `analyze_incident` một lần (xoay key bằng keyring).
  - Ghi `backend/data/scenario_fallback.json`: `{ sha256(norm(masked_text)): {analysis, model, generated_at} }`.
  - 24 lần gọi, khoảng 2–4 phút.
- **`backend/app/ai/incident_ai.py`:** khi LLM lỗi, timeout hoặc 429, tra `scenario_fallback.json` theo hash **trước** `keyword_fallback`.
  - Trúng thì trả analysis đó, `degraded=True`, nguồn ghi "cached".
  - Không trúng thì đi `keyword_fallback` như cũ.
  - Không đổi prompt, không đổi ngưỡng.
- **Compile luật** đã có `CACHED_FALLBACK` theo họ. NOVEL không có cache compile, nên khi Gemini lỗi thì hồ sơ dừng ở NEEDS_REVIEW với lý do rõ ràng, theo đúng thiết kế 04 B5.
- **Test:**
  1. LLM mock ném lỗi + transcript có trong file → `degraded` và analysis trùng file.
  2. Transcript lạ → `keyword_fallback`.
  3. File dự phòng không làm retrieval thấy tình huống NOVEL (kho incident rỗng → `novelty == NEW`).

## 6. Trang "Kịch bản demo": hệ thống tự chạy, giám khảo chỉ xem (linh)

**Chốt 03/12, 22:17 (linh):** "Kịch bản demo" là một **trang hướng dẫn tự chạy**, không bắt giám khảo tự thao tác. Mỗi kịch bản là một chuỗi bước. Mỗi bước có:
- ảnh chụp màn hình minh họa đã chụp sẵn;
- lời giải thích 1–2 câu;
- hành động **do hệ thống tự làm bằng API thật**.

Giám khảo bấm **"Chạy kịch bản"** rồi xem. Có nút Tạm dừng / Bước tiếp, và "Tự làm lại bằng tay" để mở màn thật ở đúng bước đó.

**Bố cục** (trang `/demo/scenarios`, nút lớn "Kịch bản demo" ở landing và trong Judge Mode):
- **Trái:** danh sách kịch bản, mỗi thẻ có ảnh chat thu nhỏ, chip nhóm, tiêu đề, thời lượng ("≈ 40 giây"). Hiện 6 thẻ, xoay vòng như dưới.
- **Phải:** trình chạy dạng stepper dọc (Bước 1/5…). Bước đang chạy có spinner. Bước xong có kết quả thật thu gọn (quyết định của ví, phân loại, số kiểm thử x/n, mã hồ sơ). Bước chưa tới hiện ảnh chụp sẵn làm xem trước.

**Kịch bản mẫu "Bỏ sót → học → bảo vệ người sau"** (mỗi bước là lời gọi API thật đã có):
1. Ảnh chat + Lan chuyển tiền: `POST /v1/gateway/evaluate-transfer` (W-LAN), cho qua.
2. Lan phát hiện, báo cáo: `POST /v1/incidents/analyze` (text = transcript) + `POST /v1/cases`.
3. Tác tử điều tra và đề xuất luật: poll `GET /v1/cases/{id}` đến NEEDS_REVIEW, hiện dòng thời gian tác tử.
4. Chuyên viên duyệt: `POST /v1/cases/{id}/decision` APPROVE, ASK_ONLY, `apply_fix` theo đề xuất. Ghi rõ "Bước này mô phỏng thao tác của chuyên viên; trong thực tế người duyệt bấm."
5. Hùng gặp cùng thủ đoạn: `POST /v1/gateway/evaluate-transfer` (W-HUNG), bị hỏi lại.

Kịch bản theo nhóm:
- **KNOWN:** bước 1 bị hỏi ngay.
- **LEGIT:** cho qua, Risk ghi "Có vẻ hợp lệ".
- **NOVEL:** `POST /v1/risk/assess` với transcript, đọc giải thích, rồi đi tiếp như kịch bản mẫu.

**Trung thực:**
- Kết quả hiện trong stepper là **kết quả chạy thật lần này**.
- Ảnh chụp sẵn chỉ để xem trước và có nhãn "Ảnh minh họa, chụp ngày …".
- Bước lỗi thì hiện lỗi thật kèm nút "Thử lại". **Không** thay bằng ảnh rồi coi như đã chạy.
- `degraded` thì hiện Notice "Kết quả AI đã chạy trước".

**Chụp ảnh minh họa:** script `frontend/qa/capture-scenario-steps.mjs` (dùng `browser-cli` như các QA cũ) chạy từng kịch bản trên local, chụp màn hình mỗi bước vào `frontend/public/demo-steps/<scenario>/<step>.jpg` (390×844 cho bước ví, 1280×800 cho bước FraudOps).

**Xoay vòng:**
- `used` lưu `localStorage` theo workspace.
- Kịch bản đã chạy chuyển xuống dải "Đã chạy", kịch bản chưa chạy cùng nhóm thế chỗ.
- Hết thì "Trộn lại". Reset demo thì xóa.
- Kịch bản NOVEL đã chạy xong có huy hiệu "Đã thành thủ đoạn đã biết".

**Kỹ thuật:**
- Trình chạy là một mảng `steps: {id, title_vi, explain_vi, screenshot, run: (ctx) => Promise<StepResult>}`.
- `ctx` giữ `incident_id`, `case_id`, `rule_id` giữa các bước.
- Chạy tuần tự, có hủy khi rời trang (`AbortController`).
- Mỗi kịch bản cần ví sạch, nên trước khi chạy gọi `POST /v1/demo/reset` (đã có) và báo rõ cho giám khảo.

## 6b. Làm sao để giám khảo hiểu trong 60 giây

Giám khảo không biết RelayRule, regression hay StagePolicy. Trang phải kể **một câu chuyện có người thật**, mỗi màn chỉ một ý.

1. **Trước khi chạy:** một câu + sơ đồ 3 ô.
   - Câu: "Một người bị lừa → báo lại → người sau được bảo vệ."
   - Sơ đồ: `Lan bị lừa` → `ScamRelay học từ báo cáo` → `Hùng được hỏi lại trước khi chuyển`.
   - Nút "Chạy kịch bản (≈ 40 giây)".
2. **Mỗi bước trả lời 3 câu hỏi**, chữ to, không thuật ngữ:
   - **Ai** (avatar + tên: Lan, Tác tử điều tra, Tác tử phòng vệ, Chuyên viên Mai, chú Hùng).
   - **Đang làm gì** (1 câu).
   - **Để ý điều gì** (1 dòng highlight). Ví dụ: "Ví KHÔNG chặn vì chưa ai báo thủ đoạn này"; "Luật được thử trên 1.265 giao dịch sạch: 0 khớp nhầm" (số thật của lần chạy).

   Thuật ngữ kỹ thuật chỉ nằm trong "Xem chi tiết" thu gọn.
3. **Cùng một giao dịch, hai kết cục:**
   - Kết thúc bằng thẻ so sánh 2 cột: "Lan (trước khi có báo cáo): tiền đã đi" | "Hùng (sau khi duyệt): ví hỏi lại, chưa mất tiền".
   - Kèm thời gian thật từ báo cáo đến khi bảo vệ được người sau (ví dụ "1 phút 52 giây"). Đây là câu chốt giám khảo nhớ.
4. **Vì sao tin được:**
   - Dưới thẻ so sánh có 3 link: "Xem tác tử đã làm gì" (dòng thời gian), "Xem kiểm thử luật", "Ai duyệt và khi nào".
   - Ghi rõ "AI đề xuất, code kiểm chứng, người duyệt".
5. **Thử lại theo cách của bạn:** sau khi xem, nút "Tự làm bằng tay" mở Judge Mode ở đúng tình huống, cho ai muốn tự bấm.

Kiểm tra: đưa trang cho một người ngoài nhóm xem 60 giây, hỏi lại "hệ thống làm gì". Trả lời được ý "báo cáo của một người bảo vệ người sau" là đạt.

## 6c. Hành trình của giám khảo: Demo → Người dùng → FraudOps (chốt 03/12, 22:20)

Landing và sau đăng nhập chỉ có **một nút chính**: "Bắt đầu xem demo · 3 phần · khoảng 5 phút". Thanh tiến trình 3 chặng luôn hiện ở đầu trang. Bấm được để nhảy chặng; công tắc vai vẫn còn cho ai muốn tự đi.

| Chặng | Giám khảo làm gì | Kết thúc bằng |
|---|---|---|
| **1. Xem kịch bản** (`/demo/scenarios`) | Bấm "Chạy kịch bản", hệ thống tự chạy cả luồng bằng API thật (§6, §6b) | Thẻ so sánh Lan / Hùng, rồi nút "Tiếp: tự thử như người dùng" |
| **2. Người dùng** (`/judge`) | Tự chọn tình huống trong kho, chèn vào ví, chuyển. Checklist 3 việc nên thử: 1 đã biết, 1 hợp lệ, 1 lạ | Tick đủ 3, hoặc bấm "Tiếp: xem phía chuyên viên" bất cứ lúc nào |
| **3. FraudOps** (`/ops/cases`) | Hồ sơ vừa tạo ở chặng 1–2 được **ghim đầu danh sách**, có nhãn "Từ lần chạy của bạn". Gợi ý xem 3 chỗ: dòng thời gian tác tử, kiểm thử luật, nút duyệt | Thẻ "Bạn đã xem hết" kèm link quay lại bất kỳ chặng nào |

- Tiến trình lưu `localStorage` theo workspace; reset demo thì xóa.
- Chặng 2 và 3 dùng màn đã có (Judge Mode, Hồ sơ). Chỉ thêm thanh 3 chặng, checklist, ghim hồ sơ và nút "Tiếp".
- Chặng 1 tạo hồ sơ thật, nên chặng 3 luôn có ít nhất một hồ sơ có dòng thời gian tác tử để xem. Nhờ vậy giải quyết được chuyện dashboard trống khi giám khảo vào lần đầu.

## 7. Thứ tự và ước lượng

| # | Ai | Việc | Ước lượng |
|---|---|---|---|
| D1 | bao/agent | Viết 24 tình huống vào `scenarios.json` theo §2–3 | 25' |
| D2 | linh | `render-demo-chats.mjs` + 24 ảnh | 15' |
| D3 | bao | `gen_scenario_fallback.py`, chạy Gemini thật, `scenario_fallback.json`, tra cứu trong `incident_ai.py`, 3 test | 30' |
| D4 | linh | Trang Kịch bản demo tự chạy: stepper, chạy API thật, xoay vòng, ảnh minh họa | 50' |
| D4c | linh | Thanh 3 chặng + checklist chặng 2 + ghim hồ sơ chặng 3 (§6c) | 25' |
| D4b | linh | Script chụp ảnh minh họa từng bước (`capture-scenario-steps.mjs`) | 20' |
| D5 | cả hai | Luồng tay: 1 KNOWN, 1 LEGIT, 1 NOVEL→báo cáo→duyệt→ví khác, 1 MISSED; tắt key Gemini thử dự phòng | 15' |

D1 làm trước (D2 và D3 cần nó). D2 và D3 chạy song song.

## 8. Thời gian thực tế

Tổng khoảng 1,5–2 giờ. Bản 05 deploy lúc 23:05 và khóa lúc 23:40, nên **không kịp đưa toàn bộ lên trước 23:59**. Hai lựa chọn:

- **A. Bản rút gọn kịp trước 23:40:**
  - 12 tình huống (4 KNOWN, 3 LEGIT, 3 NOVEL, 2 MISSED).
  - Ảnh vẽ ngay trên trình duyệt (không cần D2).
  - Gửi transcript.
  - Xoay vòng 6 thẻ.
  - Dự phòng D3 nếu bao rảnh.
  
  Bắt buộc `npm run build` + pytest xanh trước khi deploy lần 2. Không xanh lúc 23:35 thì giữ bản đang chạy.
- **B. Làm đủ sau cuộc thi** nếu ban tổ chức cho phép cập nhật.

Gợi ý: **A**, và **D1 bắt đầu ngay bây giờ** vì chỉ là viết nội dung, không đụng code đang deploy.
