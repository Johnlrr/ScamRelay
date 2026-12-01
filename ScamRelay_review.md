# ScamRelay: review chi tiết và đề xuất cải tiến

**Ngày review:** 01/12/2026
**Phiên bản được review:** nhánh `main`, commit `41c4d0d` ("Merge quynh vào main: hoàn thiện giao diện trước freeze")
**Người review:** rà soát độc lập theo yêu cầu của nhóm; mục 7–8 do bao bổ sung ngày 01/12

---

## Cách review và giới hạn

Không truy cập được bản deploy `scamrelay.onrender.com` từ môi trường review (domain bị chặn), nên mọi nhận xét dựa trên các bước sau:

| Việc đã làm | Kết quả |
|---|---|
| Clone repo, đọc `README.md`, `SCAMRELAY_ABOUT.md`, `SPEC.md`, toàn bộ `frontend/src`, các module chính trong `backend/app/core` | — |
| `pytest -q` trong `backend/` | 298/298 test qua |
| Chạy server local, SQLite, **không có Gemini** (chế độ dự phòng) | `/healthz` OK, `gemini_configured: false` |
| `REHEARSAL_LLM_DOWN=1 python bench/demo_rehearsal.py` bằng `judge_01` | 17/17 bước PASS |
| Gọi API thử luồng ẩn danh, đọc `action_registry.json`, `fallback_tactics.json` | Phát hiện lỗi ở mục 1.1 và 1.6 |
| Xem ảnh `docs/frontend-review/*.png`, đọc `bench/results/*` | Dùng cho mục 2, 3, 5 |

**Giới hạn:** chưa thử được so khớp embedding thật (Gemini bị chặn trong môi trường review). Mọi nhận xét về độ phủ biến thể dựa trên số liệu bench của nhóm, không phải đo lại.

---

## 0. Tóm tắt

Phần kỹ thuật vững hơn mặt bằng hackathon: tách quyền giữa LLM và server, validator V1–V8, kiểm thử hồi quy khóa nút Duyệt, chế độ dự phòng, số liệu ghi dạng x/n, phần giới hạn đã biết viết trung thực. Đây là tài sản thật và nên được đặt lên trước khi pitch.

Ba vấn đề chính:

1. **Sản phẩm chưa khớp với những gì tài liệu hứa.** Kênh liên hệ chính thức trống hoàn toàn, giám khảo tự trải nghiệm rất dễ đi vào ngõ cụt, bảng theo dõi luật đã có ở backend nhưng không hiện trên giao diện.
2. **Câu chuyện bị chôn dưới thuật ngữ.** Ba luồng, bốn nhân vật, hàng chục khái niệm. Khoảnh khắc đắt nhất (AI sai → kiểm thử bắt → con người sửa) chỉ hiện bằng một dòng chữ nhỏ.
3. **Lỗ hổng kỹ thuật lớn nhất là Lớp 1 phụ thuộc vào nội dung chuyển khoản.** Bộ dữ liệu dev do nhóm tự viết nên che mất lỗ hổng này. Giám khảo làm chống gian lận sẽ hỏi ngay.

Bảng ưu tiên:

| Mức | Hạng mục | Mục |
|---|---|---|
| **P0** (phải sửa) | Điền registry kênh liên hệ | 1.1 |
| P0 | Chế độ demo có dẫn dắt, chặn ngõ cụt | 1.2 |
| P0 | Chạy held-out, công bố nguyên văn | 1.4 |
| P0 | Sửa lỗi hiển thị nhỏ | 1.6 |
| **P1** (nâng mạnh chất lượng) | Tín hiệu "dòng tiền hội tụ" phía người nhận | 4.1 |
| P1 | AI đề xuất cách sửa luật kèm xem trước tác động | 4.3 |
| P1 | Hiện bảng theo dõi luật (backend đã có) | 4.4 |
| P1 | Dựng lại kịch bản demo và màn FraudOps | 2 |
| **P2** (làm sản phẩm trông như thật) | Shadow mode với luồng giao dịch mô phỏng | 4.4 |
| P2 | Gom báo cáo thành đợt thủ đoạn | 4.5 |
| P2 | Mở rộng tập sạch, báo cáo khoảng tin cậy | 5 |
| P2 | Phát hiện mâu thuẫn câu trả lời và nội dung | 4.2 |
| **P3** (rủi ro cao, thưởng cao) | Giám khảo tự nghĩ ra thủ đoạn mới | 4.6 |

---

## 1. Những lỗi phải sửa (P0)

### 1.1. Registry kênh liên hệ chính thức đang trống

**Hiện trạng.** Trong `backend/data/action_registry.json`, cả 4 mục (`CALL_WALLET_HOTLINE_LOCK`, `CALL_BANK_HOTLINE`, `VERIFY_TAX_OFFICIAL`, `REPORT_SCAM_PORTAL`) đều có `contact`, `source_url`, `verified_at` là `null`. `/healthz` trả về cả 4 trong `registry_unverified`. Theo `git log`, file này chưa được sửa lần nào kể từ commit `8aea187`.

Hệ quả trên giao diện: màn "Việc nên làm ngay" chỉ có 3 dòng chữ, không có nút gọi hay nút mở link nào (đúng như ảnh `help-mobile.png`). Gói hồ sơ "Kể 1 lần" cũng không có kênh liên hệ.

**Vì sao nghiêm trọng.** README viết rằng kênh liên hệ được lấy từ trang chính thức và mỗi mục có `source_url`, `verified_at`. ABOUT §3.1 hứa "nút thao tác lớn" trong giao diện chống hoảng loạn. Giám khảo nào đọc code sẽ thấy tài liệu và sản phẩm nói hai điều khác nhau, và điều này làm giảm uy tín của toàn bộ phần số liệu mà nhóm đã làm rất cẩn thận.

**Cách sửa.** `docs/frontend-review/pre-freeze-20261130.md` đã liệt kê nguồn cho từng mục. Việc còn lại là người trong nhóm tự mở nguồn gốc, chép số hoặc URL, ghi ngày kiểm chứng.

| ID | Gợi ý xử lý |
|---|---|
| `VERIFY_TAX_OFFICIAL` | Cổng dịch vụ công của ngành thuế, đối chiếu với khuyến cáo của cơ quan thuế đã dẫn trong file rà soát |
| `REPORT_SCAM_PORTAL` | Cổng cảnh báo an toàn thông tin. Nếu không truy cập được để kiểm chứng thì **để trống và ghi rõ lý do**, đừng điền theo trí nhớ |
| `CALL_WALLET_HOTLINE_LOCK` | VietWallet là ví giả lập. Có hai cách trung thực: (a) dùng một số giả có nhãn rõ "Số mô phỏng của VietWallet Sandbox", bấm vào thì hiện hộp thoại giải thích thay vì gọi thật; (b) giữ chữ nhưng thêm dòng "Trong sản phẩm thật, đây là tổng đài của ví đối tác". Không dùng tổng đài thật của MoMo |
| `CALL_BANK_HOTLINE` | Không có ngân hàng cụ thể, nên hướng dẫn "gọi số in sau thẻ hoặc trong ứng dụng ngân hàng của bạn" là cách đúng; không cần số |

**Tiêu chí xong.** `/healthz` chỉ còn những mục có lý do chính đáng để trống; mỗi mục đã điền có `source_url` và `verified_at`; README sửa lại cho khớp hiện trạng.

### 1.2. Giám khảo tự trải nghiệm rất dễ đi vào ngõ cụt

**Ngõ cụt thứ nhất: báo cáo không sang được FraudOps.** Trang chủ có nút "Mở Trợ lí" dẫn thẳng tới `/help` mà không cần đăng nhập. Trong `help.tsx`, ô đồng ý chia sẻ chỉ hiện khi đã đăng nhập (`session && <Consent ... />`). API `/v1/incidents/analyze` vẫn chạy được khi không có token (đã thử: trả về `MANIPULATION` bình thường). Kết quả là giám khảo nhận được hướng dẫn, nhưng báo cáo không vào hàng đợi của workspace, và khi mở `/ops` họ thấy "Chưa có báo cáo đồng ý chia sẻ". Cả câu chuyện đứt ngay bước 2.

**Ngõ cụt thứ hai: giao dịch của chú Hùng không khớp luật.** Ở `/wallet`, ô nội dung chuyển khoản để trống, placeholder chỉ ghi "Nhập nội dung giao dịch". Hướng dẫn 5 bước ở trang chủ chỉ ghi "thử chuyển tiền từ ví chú Hùng", không nói nội dung gì. Giám khảo gõ "test" hay "chuyen tien" sẽ không khớp luật nào, và họ sẽ kết luận "luật không hoạt động".

**Ngõ cụt thứ ba: không biết phải sửa gì ở FraudOps.** Sau khi biên dịch, Approve bị khóa. Giám khảo phải tự hiểu rằng cần thêm "dịch vụ kế toán" vào cụm loại trừ. Màn hình có hiện ví dụ khớp nhầm, nhưng không có lời gợi ý.

**Đề xuất: Chế độ demo có dẫn dắt.** Thêm một thanh tiến trình cố định ở đầu trang khi đã đăng nhập:

```
[1 Báo cáo] → [2 Trước khi có luật] → [3 Biên dịch & sửa] → [4 Duyệt] → [5 Sau khi có luật]
```

Mỗi bước có một nút hành động chính, đúng một việc cần làm:

| Bước | Nút chính | Dữ liệu điền sẵn |
|---|---|---|
| 1 | "Dùng báo cáo của cô Lan" | Đoạn chat `LAN_CHAT` trong `bench/demo_rehearsal.py`, tick sẵn "người thân kích hoạt hộ", chọn sẵn "Ví cô Lan", tick sẵn đồng ý chia sẻ |
| 2 | "Thử giao dịch của chú Hùng" | `HUNG_TX`: 1.200.000đ tới `ACC-OLD-7731`, nội dung "xac thuc ho so cap nhat thue HKD" |
| 3 | "Biên dịch luật" rồi một chip gợi ý: "Giao dịch sạch bị khớp nhầm: *phí dịch vụ kế toán hộ kinh doanh*. Thử thêm cụm loại trừ." | Không điền sẵn cụm loại trừ; để giám khảo tự gõ, đó là khoảnh khắc con người |
| 4 | "Duyệt: Hỏi mục đích" | Chọn sẵn ASK_ONLY, TTL 24 giờ |
| 5 | "Chạy lại giao dịch của chú Hùng" và các nút phụ "Mua hàng thật", "Nộp thuế qua kênh chính thức", "Tự gõ biến thể" | Ba giao dịch mẫu có sẵn trong bench |

Đồng thời chặn ngõ cụt thứ nhất bằng một trong hai cách: (a) khi chưa đăng nhập, ô đồng ý vẫn hiện nhưng bấm gửi thì mở form đăng nhập ngay tại chỗ; hoặc (b) cho phép bật đồng ý chia sẻ sau khi đã nhận kết quả (đã có ở form "Thêm tình tiết", chỉ cần hiện cả khi chưa đăng nhập kèm lời nhắc đăng nhập).

**Tiêu chí xong.** Một người chưa từng thấy sản phẩm, chỉ bấm nút chính ở mỗi bước, đi hết 5 bước và thấy chú Hùng bị hỏi mà không phải gõ gì ngoài cụm loại trừ.

### 1.3. Gói hồ sơ "Kể 1 lần" xuất ra file `.md`

**Hiện trạng.** Nút "Kể 1 lần, dùng mọi nơi · Tải .md" (`exportReport` trong `help.tsx`) tải một file Markdown.

**Vấn đề.** Người dùng của luồng này là cô chủ tiệm đang hoảng loạn, con trai cô, nhân viên CSKH, cán bộ công an. Không ai trong số họ mở file `.md` một cách tự nhiên; trên điện thoại, file này thường hiện như văn bản thô hoặc không mở được.

**Cách sửa, theo thứ tự công sức tăng dần:**
1. Nút "Sao chép hồ sơ" (copy văn bản thuần vào clipboard) và nút "Chia sẻ" dùng `navigator.share` (mở Zalo, tin nhắn, email trên điện thoại).
2. Trang in được: một route `/help/report/:id` với CSS in ấn, nút "In hoặc lưu PDF" gọi `window.print()`. SPEC §1 đã để PDF ở mức "có thể có"; cách này không cần thư viện server.
3. Giữ `.md` như một lựa chọn phụ cho đối tác tích hợp.

### 1.4. Held-out chưa có kết quả

**Hiện trạng.** Kịch bản demo (ABOUT §7, đoạn 2:30–3:00) và `bench/results/slide_numbers_draft_20261128.md` đều nói số chính trên slide phải lấy từ held-out. Repo chưa có file kết quả held-out nào.

**Việc cần làm.** Chạy đúng một lượt như PLAN §9, commit kết quả nguyên văn. Nếu held-out xấu hơn dev, **đưa lên slide nguyên văn** kèm phân rã từng ca bị lọt. Với giám khảo kỹ thuật, một con số trung thực kèm giải thích có giá trị hơn một con số đẹp.

### 1.5. Màu giao diện gần với nhận diện của MoMo

**Hiện trạng.** Bảng màu hồng và hồng đậm (ảnh `landing-desktop.png`) rất gần nhận diện thương hiệu MoMo, trong khi README ghi "Không dùng tên, logo hay màu của MoMo".

**Việc cần làm.** Đọc lại thể lệ. Nếu thể lệ cấm dùng nhận diện thương hiệu, đổi bảng màu (một màu trung tính như xanh mòng két hoặc tím than cho VietWallet). Nếu không cấm, sửa câu trong README để không tự mâu thuẫn. Đừng để giám khảo phát hiện ra sự không nhất quán trước.

### 1.6. Lỗi nhỏ nhưng lộ ra trên màn hình

| Lỗi | Vị trí | Cách sửa |
|---|---|---|
| Câu mẫu dính chữ "thanh toanphi xac thuc thue hkd" | `backend/data/fallback_tactics.json` dòng 35; hiện trong ảnh `ops-desktop.png` | Đây là output LLM thật được chép nguyên văn, nên có hai lựa chọn: thay bằng một lần biên dịch khác sạch hơn (chạy lại `bench/save_fallback.py`), hoặc thêm kiểm tra vào validator để phát hiện từ dính nhau không có trong từ điển. Không sửa tay vào file vì sẽ phá cam kết "output thật" |
| Slogan "Khoanh vùng. Chặn đúng. Tiếp sức." không theo thứ tự luồng | README, ABOUT, tiêu đề trang | Đổi thành "Khoanh vùng. Tiếp sức. Chặn đúng." hoặc chọn một slogan không liệt kê |
| Đồng hồ kích hoạt chỉ hiện ở `/ops` ngay sau khi duyệt, mất khi tải lại | `ops.tsx`, state `clock` | Lưu `ai_seconds`, `human_seconds`, `report_to_live_seconds` trong `RuleView` và hiện cố định trên thẻ luật |
| Backend đã có `GET /rules/{id}/stats` nhưng frontend không gọi | `backend/app/core/stats.py`, `ops.tsx` | Xem mục 4.4 |

---

## 2. Câu chuyện, pitch và demo

### 2.1. Chọn nhân vật trung tâm

Chủ đề là *Imagine the Future Workspace*. Nhân vật trung tâm nên là **chị Mai (FraudOps)**. Cô Lan là sự kiện kích hoạt, chú Hùng là cái kết. Tuấn chỉ cần một câu nhắc qua.

### 2.2. Câu nối ba luồng thành một vòng

Tài liệu hiện mô tả ba luồng như ba tính năng. Câu hỏi đầu tiên của giám khảo về mô hình "relay" sẽ là: *vì sao nạn nhân lại chịu báo cáo, và báo cáo ngay trong vài phút?*

Câu trả lời đã nằm sẵn trong sản phẩm, chỉ chưa được nói ra:

> **Khoanh vùng là lý do để nạn nhân báo cáo** (họ được bảo vệ ví và có hồ sơ ngay).
> **Báo cáo là nhiên liệu cho Tiếp sức** (chuyên viên có hồ sơ có cấu trúc thay vì ảnh chụp rời rạc).
> **Tiếp sức tạo ra Chặn đúng** (người kế tiếp được bảo vệ mà không cần tự báo cáo).

Nói được ba câu này thì ba luồng trở thành một vòng khép kín. Nên đặt nó thành một slide riêng.

### 2.3. Cao trào ở FraudOps đang bị chìm

Ảnh `ops-desktop.png` cho thấy màn FraudOps là một form dài cuộn dọc. Khoảnh khắc "AI sai, kiểm thử bắt được, con người sửa" chỉ hiện bằng chữ nhỏ "· 1 khớp nhầm" cạnh một câu mẫu, và dòng "Duyệt đang khóa…" nằm cuối trang.

Đề xuất bố cục lại theo ba cột, đọc từ trái sang phải đúng như câu chuyện:

| Cột trái: Hồ sơ | Cột giữa: Luật AI đề xuất | Cột phải: Kiểm thử và quyết định |
|---|---|---|
| Tóm tắt thủ đoạn, số báo cáo cùng loại, dòng thời gian | Câu mẫu, cụm loại trừ, xem trước câu hỏi trên ví | Thẻ cảnh báo lớn khi có khớp nhầm, đặt giao dịch sạch cạnh câu mẫu gây ra nó; nút Duyệt bị khóa ngay bên dưới, có lý do; đồng hồ hai mốc |

Khi có khớp nhầm, thẻ cảnh báo nên chiếm diện tích lớn và có màu khác hẳn phần còn lại. Đây là màn hình giám khảo cần nhớ.

### 2.4. Kịch bản demo đề xuất (3 phút)

Xương sống của kịch bản là **một đồng hồ chạy suốt video**. Dữ liệu cho đồng hồ đã có (`ActivationClock`).

| Thời điểm | Trên màn hình | Câu nói |
|---|---|---|
| 0:00–0:15 | Màn đen, chữ: "10:00 · Cô Lan mất 1,8 triệu" | "Lừa đảo diễn ra ngoài app. Ví chỉ thấy phút cuối." |
| 0:15–0:40 | Tuấn dán đoạn chat; 3 việc cần làm, có nút gọi kênh chính thức; ví của mẹ được tạm giữ; bật đồng ý chia sẻ | "Tuấn được giúp ngay. Đổi lại, báo cáo của cậu đi tiếp." |
| 0:40–0:55 | Chú Hùng chuyển 1,2 triệu, nội dung khác chữ. Lọt | "Cùng thủ đoạn, chữ khác. Hệ thống hôm nay không thấy." |
| 0:55–1:50 | Màn ba cột. AI biên dịch. Thẻ đỏ: "phí dịch vụ kế toán hộ kinh doanh" bị khớp nhầm, Duyệt khóa. Chị Mai thêm "dịch vụ kế toán", chạy lại, 0/265. Duyệt. Đồng hồ: "AI 5 giây · Con người 40 giây" | "AI làm phần nặng và sai một chỗ. Kiểm thử bắt được. Con người sửa và chịu trách nhiệm." |
| 1:50–2:25 | Đồng hồ: "10:06". Chú Hùng chạy lại. Câu hỏi mục đích hiện lên. Chọn "nộp phí theo yêu cầu cơ quan". Dừng, 0đ rời ví. Thử giao dịch mua hàng thật: qua bình thường | "Chú Hùng không phải tự nhận mình bị lừa. Người mua hàng thật không bị làm phiền." |
| 2:25–3:00 | Số held-out dạng x/n, kể cả ca lọt. Mở `/docs` 3 giây | "Đây là lớp cộng thêm trên hệ thống sẵn có, không thay thế nó." |

Nếu làm mục 4.1, thêm cảnh 2:10–2:25: chị Thu chuyển với nội dung **để trống** tới cùng tài khoản và vẫn bị hỏi. Đây là cảnh trả lời trước câu hỏi khó nhất của giám khảo.

### 2.5. Đổi thuật ngữ trên slide

Giữ thuật ngữ kỹ thuật trong code và API. Trên slide và giao diện người dùng, dùng lời thường:

| Thuật ngữ hiện tại | Trên slide |
|---|---|
| StagePolicy, `ASK_ONLY`, `ENFORCE_HOLD` | "Hỏi mục đích", "Giữ lại khi khớp" |
| Containment `MANIPULATION` / `COMPROMISE` | "Bị dẫn dụ" / "Đã lộ OTP" |
| `SEMANTIC_MATCH`, anchor | "Câu mẫu nhận diện" |
| Layer 1, Layer 2 | "Lưới rộng", "Câu hỏi" |
| Separation of Authority, V1–V8 | "AI không có quyền chặn hay cho qua" |
| Regression test | "Thử trên 265 giao dịch sạch trước khi bật" |

---

## 3. Những câu giám khảo chống gian lận sẽ hỏi

Mỗi câu dưới đây kèm vì sao nó là điểm yếu thật, câu trả lời nên chuẩn bị, và hạng mục nâng cấp liên quan.

### 3.1. "Kẻ gian dặn ghi 'tien hang' hoặc để trống thì sao?"

**Vì sao là điểm yếu thật.** Lớp 1 chỉ so nội dung chuyển khoản (V3 cố ý loại điều kiện hành vi). README đã thừa nhận ca nội dung trống, và bench dev bắt được 0/1 ca `EMPTY_NOTE`.

Vấn đề sâu hơn nằm ở dữ liệu. Cả 12 ca dev do nhóm viết, và các giao dịch lừa đều có nội dung lặp lại đúng thủ đoạn: "xac thuc ho so cap nhat thue HKD", "phi kich hoat dinh danh MST", "nop le phi chuan hoa du lieu thue 2026"… Ca D-01 còn ghi thẳng trong đoạn chat rằng kẻ gian dặn ghi "cap nhat thue HKD". Hai ca `COACHED` cũng không thực tế: D-07 bị dặn chọn "chuyển cho người quen" nhưng vẫn ghi "cap nhat ho so ho kinh doanh"; D-08 bị dặn chọn "mua hàng" nhưng vẫn ghi "phi xac minh thue ca nhan kinh doanh". Kẻ gian đã dặn câu trả lời thì cũng dặn luôn nội dung. Ngoài đời, những ca này sẽ rơi thẳng vào nhóm nội dung trống hoặc nội dung vô hại.

**Câu trả lời nên chuẩn bị.** "Đúng, nội dung chuyển khoản là tín hiệu kẻ gian kiểm soát được. Vì vậy chúng tôi có thêm tín hiệu phía người nhận mà kẻ gian không kiểm soát được: tiền từ nhiều người lạ dồn về cùng một tài khoản." Câu này chỉ nói được nếu làm mục 4.1.

### 3.2. "Câu hỏi mục đích này sao không hỏi cố định cho mọi giao dịch rủi ro?"

**Vì sao là điểm yếu thật.** Trong lượt tập dượt, phương án `TACTIC_MATCH` là "Nộp phí hoặc tiền xử lý thủ tục liên quan đến cơ quan nhà nước hay tổ chức". Câu này gần như dùng được cho mọi thủ đoạn giả danh cơ quan. Nếu câu hỏi hội tụ về một câu chung, phần AI biên dịch câu hỏi trông thừa.

**Câu trả lời nên chuẩn bị.** "Giá trị không nằm ở câu hỏi mà ở việc **chọn ai để hỏi**. Hỏi mọi giao dịch trên 200 nghìn tới người lạ thì friction rất lớn. Lưới ngữ nghĩa giữ friction ở 0/11 trên dev và chỉ hỏi đúng những giao dịch giống thủ đoạn vừa được báo cáo." Nên đưa câu này vào slide, và đưa số friction lên cạnh số unsafe allow.

### 3.3. "265 mẫu sạch sinh từ template có đại diện cho giao dịch thật không?"

**Vì sao là điểm yếu thật.** Nội dung chuyển khoản thật của người Việt lộn xộn hơn nhiều: không dấu, teencode, viết tắt tùy hứng, tên người, mã đơn hàng. Về mặt thống kê, 0/265 khớp nhầm chỉ cho biết tỷ lệ báo nhầm thật **có thể lên tới khoảng 1,4%** với độ tin cậy 95% (cận trên Wilson cho 0/265). Áp lên hàng triệu giao dịch mỗi ngày, 1,4% là rất lớn.

**Câu trả lời nên chuẩn bị.** "Bộ kiểm thử hồi quy là sản phẩm; 265 mẫu chỉ chứng minh cơ chế. Ở đối tác thật, cổng này chạy trên hàng triệu nội dung giao dịch lịch sử của chính họ, và nút Duyệt vẫn khóa theo đúng quy tắc." Xem thêm mục 5.1.

### 3.4. "Baseline 7/10 lọt là baseline nào?"

**Vì sao là điểm yếu thật.** Baseline là bộ chấm hành vi do nhóm tự viết (`baseline.py`, 66 dòng). Đặt "baseline lọt 7/10, ScamRelay lọt 2/10" trước người của MoMo, những người biết hệ thống thật của họ mạnh hơn nhiều, dễ bị hiểu là so với hình nộm.

**Câu trả lời nên chuẩn bị.** Trình bày là "ScamRelay là lớp cộng thêm, quyết định cuối luôn là mức nghiêm nhất giữa lớp đối tác và ScamRelay, nên không bao giờ yếu hơn hệ thống sẵn có". Câu "baseline lọt 7/10" chỉ dùng để chỉ ra những giao dịch mà tín hiệu hành vi thuần không thấy, và nói rõ đây là baseline mô phỏng.

### 3.5. "Một báo cáo giả có tạo luật làm phiền khách hàng thật không?"

**Vì sao là điểm yếu thật.** Một báo cáo đã đủ để biên dịch luật và duyệt ở mức hỏi mục đích. Đối thủ cạnh tranh có thể gửi báo cáo giả mô tả một dịch vụ hợp pháp như thủ đoạn.

**Câu trả lời nên chuẩn bị.** Ba lớp chặn đã có: chuyên viên phải duyệt; luật chỉ hỏi chứ không chặn ở `ASK_ONLY`; `ENFORCE_HOLD` cần ít nhất 2 báo cáo độc lập và lần duyệt thứ hai. Thêm một điểm nên làm: hiển thị "số người dùng chọn 'Báo nhầm'" ngay trên thẻ luật (mục 4.4), để luật bị đầu độc lộ ra nhanh.

### 3.6. "Cụm loại trừ có phải là cửa hậu không?"

**Vì sao là điểm yếu thật.** `NOT_CONTAINS_ANY` loại bỏ khớp ngay khi nội dung chứa cụm loại trừ. Sau khi chị Mai thêm "dịch vụ kế toán", kẻ gian chỉ cần dặn ghi "phi dich vu ke toan HKD" là mọi biến thể đều lọt. Câu hỏi này chưa có trong tài liệu nào của nhóm, nhưng một giám khảo tinh ý sẽ nghĩ ra ngay khi xem demo, vì đó chính là cảnh nhóm dàn dựng.

**Câu trả lời nên chuẩn bị.** Xem đề xuất "loại trừ có điều kiện" ở mục 4.3.3: cụm loại trừ chỉ có hiệu lực khi người nhận là người quen hoặc đã từng nhận tiền từ ví này. Kế toán thật là người nhận quen; tài khoản của kẻ gian là người nhận mới.

---

## 4. Đề xuất nâng cấp chi tiết

Các thiết kế dưới đây bám vào code hiện có (`app/core/gateway.py`, `stage_policy.py`, `regression.py`, `stats.py`, `models.py`). Mọi đề xuất đều giữ các nguyên tắc nhóm đã đặt ra: LLM không quyết định chặn hay cho qua, quyết định cuối là mức nghiêm nhất, mọi thứ có thể thu hồi.

### 4.1. Tín hiệu "dòng tiền hội tụ" phía người nhận (P1)

**Ý tưởng.** Nội dung chuyển khoản do kẻ gian kiểm soát. Tài khoản nhận tiền thì không: mỗi đợt lừa phải dồn tiền của nhiều nạn nhân về một số ít tài khoản. Khi một tài khoản đã nhận tiền từ một nạn nhân có bằng chứng, các khoản tiếp theo **từ người gửi lần đầu** tới tài khoản đó được hỏi cùng câu hỏi của luật liên quan, kể cả khi nội dung để trống.

Đây là nghĩa đen của chữ "Relay": tín hiệu được chuyển tiếp từ nạn nhân này sang nạn nhân kế tiếp qua chính dòng tiền.

**Vì sao không vi phạm V4 (luật không nhắm vào tài khoản).** V4 cấm LLM đưa số tài khoản vào luật, để luật không thành danh sách đen tĩnh. Tín hiệu này khác ở bốn điểm: nó sinh ra từ hành vi trong sổ cái, không từ LLM; nó tự hết hạn sau một cửa sổ thời gian; nó chỉ áp cho người gửi lần đầu, nên khách quen của một cửa hàng thật không bị ảnh hưởng; và nó chỉ dẫn tới câu hỏi, không bao giờ tự chặn.

#### 4.1.1. Định nghĩa

Với tài khoản nhận `R`, trong cửa sổ `W` (đề xuất 6 giờ):

| Đại lượng | Định nghĩa |
|---|---|
| **Bằng chứng** `E(R)` | Các giao dịch tới `R` thỏa một trong hai: (E1) người gửi đã chọn phương án `TACTIC_MATCH` của một luật đang hiệu lực; (E2) giao dịch xuất phát từ ví đang bị khoanh vùng sau một báo cáo có đồng ý chia sẻ |
| **Người gửi lần đầu** `F(R)` | Số ví khác nhau đã chuyển tới `R` trong `W` mà lúc đó `R` là người nhận mới với ví ấy |
| **Luật liên kết** | Luật đang hiệu lực của giao dịch bằng chứng gần nhất (E1), hoặc luật đang hiệu lực có `tactic_family` trùng với báo cáo của ví bị khoanh vùng (E2) |

**Điều kiện kích hoạt:** `|E(R)| ≥ 1` và `F(R) ≥ 2`.

**Hành động** cho giao dịch mới tới `R`, khi người nhận là mới với ví gửi, không phải biller đã xác minh, không phải người quen:
- Nếu có luật liên kết ở `ASK_ONLY` hoặc `ENFORCE_HOLD`: phát câu hỏi của luật đó, mã lý do `INFLOW_CONVERGENCE`. Câu trả lời đi qua StagePolicy như bình thường.
- Nếu không có luật liên kết (chỉ có E2): nâng mức sàn lên `HOLD_15M`, mã lý do `INFLOW_CONVERGENCE_NO_RULE`, và đẩy một mục vào hàng đợi FraudOps.

#### 4.1.2. Thay đổi dữ liệu

`Transaction` hiện không lưu người nhận có phải mới hay không. Thêm một cột:

```python
# app/models.py, class Transaction
recipient_was_new: bool = False      # lấy từ DerivedTx.recipient_is_new lúc evaluate
```

Ghi giá trị này trong `evaluate()` ngay khi tạo `row_tx`. Không cần bảng mới: tín hiệu tính trực tiếp từ `Transaction`, `Challenge` (đã có `answered_outcome`) và `ContainmentPolicy`.

#### 4.1.3. Module mới

```python
# app/core/inflow.py
"""Tín hiệu dòng tiền hội tụ phía người nhận. Tất định, không gọi AI, không tự chặn."""

from dataclasses import dataclass
from datetime import timedelta

from sqlmodel import Session, select

from app.core import containment
from app.models import Challenge, Transaction, utcnow

INFLOW_WINDOW = timedelta(hours=6)
MIN_FIRST_TIME_SENDERS = 2


@dataclass
class InflowSignal:
    evidence_tx_ids: list[str]
    first_time_senders: int
    linked_rule_id: str | None


def inflow_signal(s: Session, workspace_id: str, to_account_id: str,
                  sender_wallet_id: str) -> InflowSignal | None:
    since = utcnow() - INFLOW_WINDOW
    txs = s.exec(select(Transaction).where(
        Transaction.workspace_id == workspace_id,
        Transaction.to_account_id == to_account_id,
        Transaction.created_at >= since,
    )).all()
    if not txs:
        return None

    evidence: list[tuple[Transaction, str | None]] = []
    for t in txs:
        # E1: người gửi tự chọn phương án khớp thủ đoạn
        ch = s.exec(select(Challenge).where(Challenge.tx_id == t.id)).first()
        if ch is not None and ch.answered_outcome == "TACTIC_MATCH":
            evidence.append((t, ch.rule_id))
            continue
        # E2: ví gửi đang bị khoanh vùng sau báo cáo có đồng ý
        pol = containment.active_policy(s, workspace_id, t.wallet_id)
        if pol is not None and incident_of(pol).consent_handoff:   # consent_handoff nằm ở Incident
            evidence.append((t, None))

    senders = {t.wallet_id for t in txs if t.recipient_was_new}
    senders.add(sender_wallet_id)                             # tính cả người đang gửi
    if not evidence or len(senders) < MIN_FIRST_TIME_SENDERS:
        return None

    evidence.sort(key=lambda x: x[0].created_at, reverse=True)
    linked = next((rid for _, rid in evidence if rid), None)
    return InflowSignal([t.id for t, _ in evidence], len(senders), linked)
```

`incident_of(pol)` là hàm phụ cần viết thêm để lấy `Incident` đã tạo ra chính sách khoanh vùng (trường `consent_handoff` nằm ở `Incident` trong `models.py`). Với E2 không có `rule_id`, tìm luật liên kết bằng `tactic_family` của incident đó. Đoạn trên để `None` cho gọn.

#### 4.1.4. Chỗ gắn vào gateway

Trong `evaluate()` (`app/core/gateway.py`), sau bước 2 (tính `live`) và trước bước 3:

```python
    # 2b) dòng tiền hội tụ: chỉ khi luật nội dung không khớp
    if not live and not trusted and tx.recipient_is_new:
        sig = inflow.inflow_signal(s, workspace_id, tx.to_account_id, wallet.id)
        if sig is not None:
            row = s.get(RelayRuleRow, sig.linked_rule_id) if sig.linked_rule_id else None
            if row is not None and row.stage in LIVE_STAGES and row.rule_json:
                row_tx.reason_codes = [*floor.reasons, "INFLOW_CONVERGENCE"]
                if SEVERITY[floor.decision] < SEVERITY["STOP_AND_EXPLAIN"]:
                    return _issue_challenge(s, row_tx, row, rule_of(row), floor, baseline)
            else:
                floor.raise_to("HOLD_15M", "INFLOW_CONVERGENCE_NO_RULE")
```

`_issue_challenge` hiện ghi đè `reason_codes` bằng `[*floor.reasons, "RULE_MATCH"]`. Cần thêm tham số `reason: str = "RULE_MATCH"` để mã lý do đúng là `INFLOW_CONVERGENCE`, và ghi sự kiện `INFLOW_HIT` vào `RuleEvent` để bảng theo dõi luật đếm riêng.

#### 4.1.5. Bất biến và test cần thêm

| Mã | Bất biến | Test |
|---|---|---|
| INV-17 | Người nhận là người quen hoặc biller đã xác minh không bao giờ bị ảnh hưởng bởi tín hiệu hội tụ | Tạo bằng chứng tới `ACC-LANDLORD`, chú Hùng chuyển tiền nhà: `ALLOW` |
| INV-18 | Tín hiệu hội tụ không bao giờ tự tạo `BLOCK` hoặc `HOLD_UNTIL_VERIFIED` | Duyệt mọi tổ hợp, mức tối đa từ riêng tín hiệu là câu hỏi hoặc `HOLD_15M` |
| INV-19 | Tín hiệu hết hạn sau `INFLOW_WINDOW` | Dịch thời gian giả 6 giờ 1 phút: không còn hỏi |
| INV-20 | Luật bị thu hồi hoặc hết hạn thì tín hiệu không còn phát câu hỏi của luật đó | Rollback luật, chuyển tiền trống nội dung: không hỏi theo luật cũ |
| INV-21 | Một ví không thể tự tạo đủ điều kiện kích hoạt | Một ví gửi 3 lần tới `R`: `F(R) = 1`, không kích hoạt |

#### 4.1.6. Sandbox và demo

`seed_workspace.json` hiện chỉ có hai ví gửi (W-LAN, W-HUNG). Thêm một ví thứ ba (ví dụ `W-THU`, "Chị Thu, tiệm may") để có đủ hai người gửi lần đầu ngoài nạn nhân. Theo ghi chú trong file seed, chỉ được thêm id, không đổi id cũ, nên thay đổi này an toàn.

Cảnh demo: sau khi chú Hùng bị dừng ở `ACC-OLD-7731`, chị Thu chuyển 900.000đ tới cùng tài khoản với nội dung **để trống**. Câu hỏi vẫn hiện, kèm dòng "Tài khoản này vừa nhận tiền từ nhiều người lạ". Cảnh này trả lời câu 3.1 trước khi giám khảo kịp hỏi.

**Lưu ý về đánh giá.** Trong dev, D-09 (nội dung trống) gửi tới `ACC-OLD-7731`, cùng tài khoản với D-01 và D-07. Đừng dùng điều này để khoe "giờ bắt được D-09", vì ca được viết trước khi có tín hiệu nhưng tình cờ hợp với nó. Viết ca mới cho held-out lượt sau, do người không thiết kế tín hiệu viết.

#### 4.1.7. Rủi ro còn lại

- **Kẻ gian xoay vòng nhiều tài khoản nhận.** Tín hiệu yếu đi khi mỗi tài khoản chỉ nhận từ một nạn nhân. Đây là chi phí áp lên kẻ gian (cần nhiều tài khoản hơn), không phải lời giải hoàn toàn. Nói thẳng điều này.
- **Đầu độc tín hiệu.** Đối thủ dùng hai ví giả gửi tới một cửa hàng thật và chọn `TACTIC_MATCH`. Hệ quả chỉ là khách mới của cửa hàng bị hỏi một câu trong 6 giờ. Có thể giảm thêm bằng cách loại các tài khoản nhận có tuổi cao và lượng khách quen lớn.

### 4.2. Phát hiện mâu thuẫn giữa câu trả lời và nội dung (P2)

**Ý tưởng.** Nội dung khớp rất mạnh với thủ đoạn mà người dùng lại chọn "chuyển cho người quen" là dấu hiệu bị dặn trước. Lúc đó, thay vì `ALLOW_WITH_WARNING`, nâng lên `HOLD_15M` để người dùng có 15 phút bình tĩnh lại.

**Thay đổi.**

```python
# app/models.py, class Challenge
match_score: float | None = None      # điểm Lớp 1 cao nhất lúc phát câu hỏi
```

Trong `_issue_challenge`, lưu `match_score`. Trong `submit()`, sau khi tính `action`:

```python
STRONG_MATCH = config.STRONG_MATCH_THRESHOLD     # hiệu chỉnh trên dev, xem bên dưới

if outcome == "BENIGN" and ch.match_score is not None and ch.match_score >= STRONG_MATCH:
    action = max_severity(action, "HOLD_15M")
    reasons.append("ANSWER_NOTE_MISMATCH")
```

**Hiệu chỉnh `STRONG_MATCH`.** Phải đặt cao hơn điểm của mọi giao dịch sạch bị khớp nhầm trong lượt calibrate (nếu không, người dùng thật bị khớp nhầm sẽ bị giữ 15 phút). `calibration_20261128T0933Z.json` đã có điểm từng cặp, nên chỉ cần lấy phân vị cao nhất của các cặp sạch vượt 0,90 rồi cộng biên.

**Giới hạn phải nói rõ.** Như mục 3.1, kẻ gian dặn câu trả lời thì thường cũng dặn nội dung. Tín hiệu này chỉ bắt được kẻ gian cẩu thả. Đừng trình bày đây là lời giải cho ca bị dặn trước; lời giải thật là mục 4.1.

### 4.3. AI đề xuất cách sửa luật, kèm xem trước tác động (P1)

**Ý tưởng.** Khi kiểm thử hồi quy bắt được khớp nhầm, hệ thống đưa ra 2–3 phương án sửa. Mỗi phương án đã được chạy kiểm thử sẵn trên một bản sao của luật. Chuyên viên so sánh rồi chọn. Đây là "AI đề xuất, con người quyết" ở dạng cụ thể nhất, và khớp chủ đề Future Workspace hơn một form để tự gõ cụm từ.

Không vi phạm tách quyền: phương án nào cũng phải qua validator và kiểm thử, con người vẫn bấm chọn và bấm duyệt.

#### 4.3.1. Sinh phương án (tất định trước, LLM sau)

| Loại phương án | Cách sinh |
|---|---|
| Thêm cụm loại trừ | Từ mỗi giao dịch sạch bị khớp nhầm, lấy các cụm 2–3 từ (sau `norm_match`) **có** trong giao dịch sạch nhưng **không có** trong bất kỳ câu mẫu hay biến thể nào. Ví dụ "phi dich vu ke toan ho kinh doanh" sinh "dich vu ke toan", "ke toan" |
| Xóa câu mẫu | Mỗi câu mẫu có trong `flags_by_anchor` là một phương án |
| Thu hẹp câu mẫu | (Tùy chọn, dùng LLM) Viết lại câu mẫu gây nhầm cho hẹp hơn. Kết quả phải qua V4 như mọi câu mẫu khác |

#### 4.3.2. Chấm từng phương án

```python
# app/core/fix_suggest.py (phác thảo)
async def suggest_fixes(rule: RelayRule, reg: RegressionResult, anchors: AnchorSet) -> list[FixCandidate]:
    candidates = exclusion_candidates(rule, reg.flagged_examples) + removal_candidates(rule, reg.flags_by_anchor)
    scored = []
    for c in candidates[:12]:                        # giới hạn để giữ độ trễ thấp
        patched = apply_patch(rule, c)               # bản sao, không ghi DB
        errs = validate(patched)                     # chạy lại validator
        if errs:
            continue
        r = await run_regression(patched, await anchors_for_patched(patched, anchors))
        scored.append(FixCandidate(patch=c, benign_flagged=r.benign_flagged,
                                   variants_triggered=r.variants_triggered,
                                   variants_checked=r.variants_checked,
                                   evasion_risk=evasion_risk(c)))
    return sorted(scored, key=lambda x: (x.benign_flagged, -x.variants_triggered, x.evasion_risk))[:3]
```

Embedding của tập sạch đã được cache lúc khởi động (`seed_benign_cache`), nên mỗi lượt kiểm thử chủ yếu là phép nhân ma trận. Thêm cụm loại trừ không cần embed gì mới. Xóa câu mẫu cũng không. Chỉ phương án "thu hẹp câu mẫu" cần embed câu mới.

Endpoint: `POST /v1/fraudops/rules/{rule_id}/fix-suggestions`, trả 3 phương án. Áp dụng phương án vẫn đi qua `PUT /rules/{id}/draft` như hiện tại, để audit log không đổi.

#### 4.3.3. Loại trừ có điều kiện (xử lý câu 3.6)

Đổi ngữ nghĩa của cụm loại trừ do chuyên viên thêm: **chỉ có hiệu lực khi người nhận là người quen hoặc đã từng nhận tiền từ ví này** (`is_known_contact or paid_before`, đã có trong `derive_signals`). Giao dịch tới người nhận mới vẫn bị so khớp như chưa có loại trừ.

Lý do: phí kế toán, tiền thuê nhà, tiền hàng là khoản trả định kỳ cho người quen. Khoản kẻ gian yêu cầu luôn tới tài khoản mới. Một điều kiện nhỏ đóng được cửa hậu mà không làm tăng khớp nhầm với khách thật.

Cụm loại trừ do LLM sinh sẵn (nhóm "thuê nhà / mặt bằng / xe" để xử lý trùng "thuế/thuê") nên giữ nguyên ngữ nghĩa cũ, vì chúng giải quyết vấn đề ngôn ngữ chứ không phải vấn đề người nhận.

Hiển thị trên mỗi phương án loại trừ một dòng "Rủi ro né tránh: kẻ gian có thể chèn cụm này vào nội dung. Đã giới hạn: chỉ áp với người nhận quen".

#### 4.3.4. Giao diện

Ba thẻ cạnh nhau ngay dưới thẻ cảnh báo khớp nhầm:

```
┌──────────────────────────┐ ┌──────────────────────────┐ ┌──────────────────────────┐
│ Thêm loại trừ            │ │ Xóa câu mẫu              │ │ Thêm loại trừ            │
│ "dịch vụ kế toán"        │ │ "phi xac minh thong tin  │ │ "kế toán"                │
│                          │ │  ho kinh doanh"          │ │                          │
│ Khớp nhầm   0/265  ✓     │ │ Khớp nhầm   0/265  ✓     │ │ Khớp nhầm   0/265  ✓     │
│ Biến thể    6/6    ✓     │ │ Biến thể    5/6    ▼     │ │ Biến thể    6/6    ✓     │
│ Chỉ áp với người quen    │ │                          │ │ Rộng hơn, dễ bị lợi dụng │
│        [ Chọn ]          │ │        [ Chọn ]          │ │        [ Chọn ]          │
└──────────────────────────┘ └──────────────────────────┘ └──────────────────────────┘
                         hoặc  [ Tự sửa ]
```

Giữ nút "Tự sửa" để chuyên viên vẫn có toàn quyền.

Bench đã có sẵn dữ liệu để báo cáo hiệu quả: `demo_edit_eval_20261128T1034Z.md` cho thấy thêm loại trừ giữ câu demo khớp 9/9, xóa câu mẫu chỉ 8/9. Màn hình ba thẻ biến kết quả đo đó thành một quyết định mà giám khảo nhìn thấy được.

### 4.4. Bảng theo dõi luật, shadow mode và luồng giao dịch mô phỏng (P1 và P2)

#### 4.4.1. Hiện bảng theo dõi luật (P1, gần như chỉ là frontend)

`app/core/stats.py` và `GET /v1/fraudops/rules/{rule_id}/stats` đã có: số lần hỏi, số câu trả lời theo nhãn, số lần khớp ở shadow, số lần báo nhầm, gợi ý nâng giai đoạn. `ops.tsx` không gọi endpoint này. Đây là phần khép vòng "Relay" mà ABOUT §3.2 mô tả, đã làm xong ở backend nhưng giám khảo không nhìn thấy.

Thêm một thẻ "Sau khi bật" trên màn luật đang hiệu lực:

```
Sau khi bật · 12 phút
  Đã hỏi                 4
  Tự chọn khớp thủ đoạn  2   ← tín hiệu xác nhận
  Chọn mục đích lành     1
  Chọn "Khác"            1
  Báo nhầm               0
  Hỏi do dòng tiền hội tụ 1   (nếu làm 4.1)

  Gợi ý: 2 người dùng đã tự chọn mục đích khớp thủ đoạn.
         Cân nhắc nâng lên "Giữ khi khớp" (cần báo cáo độc lập thứ hai và duyệt lần hai).
```

#### 4.4.2. Shadow mode thật (P2)

Hiện `SHADOW_LOG` chỉ có nghĩa là "bản nháp đã qua validator"; gateway có ghi `SHADOW_HIT` nhưng trong sandbox gần như không có lưu lượng nào để khớp. Đội fraud thật bật luật ngầm trên lưu lượng thật trước khi cho nó ảnh hưởng người dùng.

Thêm endpoint `POST /v1/demo/simulate-traffic`, sinh `N` giao dịch tổng hợp trộn từ:
- tập sạch (`benign_corpus.json`), chiếm phần lớn;
- biến thể của các luật đang có, tỷ lệ nhỏ;
- một vài giao dịch nội dung trống tới tài khoản đã có bằng chứng (nếu làm 4.1).

Các giao dịch này chạy qua `layer1_explain` và tín hiệu hội tụ, **không đi qua sổ cái**, nên không ảnh hưởng số dư. Kết quả ghi `SHADOW_HIT` như gateway thật.

Giao diện: một dải "lưu lượng" chạy ngang trên màn FraudOps, mỗi giao dịch là một chấm nhỏ, chấm khớp luật sáng lên. Bên cạnh là con số "Nếu bật, luật này sẽ hỏi 7/1.000 giao dịch; 5 trong số đó là biến thể thủ đoạn". Đây là màn hình vừa có tính trình diễn, vừa đúng nghiệp vụ, và biến câu "friction thấp" thành thứ giám khảo nhìn thấy.

### 4.5. Gom báo cáo thành đợt thủ đoạn (P2)

**Ý tưởng.** FraudOps thật không viết một luật cho mỗi báo cáo; họ làm việc theo cụm. Hàng đợi nên hiển thị:

```
Giả danh thuế hộ kinh doanh      7 báo cáo · 2 giờ qua · ▲ đang tăng     [Biên dịch từ cụm]
Dịch vụ thu hồi tiền             2 báo cáo · 1 ngày qua
Giả danh công an                 1 báo cáo · 3 giờ qua
```

**Thiết kế.**
- Khi một báo cáo có đồng ý chia sẻ được phân tích, embed `tactic_summary_vi` (một lần gọi embedding, hạ tầng đã có).
- Gán vào cụm có tâm gần nhất nếu cosine ≥ ngưỡng (hiệu chỉnh trên dev; khởi điểm 0,85), trong cùng `tactic_family` nếu có; nếu không thì tạo cụm mới.
- `corroboration_count` hiện tính theo `tactic_family` và phiên (`fraudops.py`, hàm `corroboration`). Có thể giữ cách tính đó và chỉ hiển thị theo cụm.
- "Biên dịch từ cụm" gửi tối đa 5 tóm tắt cho LLM thay vì một. Nhiều cách diễn đạt của cùng thủ đoạn thường cho câu mẫu đa dạng hơn, nên có khả năng tăng độ phủ biến thể. Cần đo lại trên dev trước khi khẳng định.

Màn hình này là thứ làm FraudOps trông như "không gian làm việc của tương lai": chuyên viên nhìn thấy làn sóng thủ đoạn đang hình thành, chứ không phải một danh sách báo cáo rời rạc.

### 4.6. Giám khảo tự nghĩ ra một thủ đoạn mới (P3)

**Ý tưởng.** Câu "thủ đoạn mới, có luật sau vài phút" chỉ thật sự được chứng minh khi thủ đoạn không phải do nhóm chuẩn bị. Thêm một lối vào "Thử với thủ đoạn của bạn": giám khảo tự mô tả một chiêu (ví dụ giả danh điện lực đòi phí thay công tơ), xem luật được biên dịch trực tiếp, duyệt, rồi chính giao dịch họ tự gõ bị hỏi.

**Điều kiện tiên quyết.**
- Gemini gói miễn phí từng trả 503 hoặc treo quá 30 giây (README, mục Model) và embedding chạm 429 sau khoảng 100–150 câu mỗi phút. Thủ đoạn mới không có output dự phòng. Cần key trả phí, hoặc ít nhất `GEMINI_API_KEYS` với nhiều key, trong suốt thời gian chấm.
- Tập sạch phải đủ rộng để luật cho thủ đoạn lạ không khớp nhầm hàng loạt (mục 5.1).
- Luôn có đường lùi: nếu biên dịch lỗi, hiện rõ "Không biên dịch được lúc này" và nút quay về ca cô Lan. Không giả làm output trực tiếp.

Đây là màn rủi ro cao. Chỉ làm khi các mục P0, P1 đã xong.

---

## 5. Dữ liệu và đánh giá

### 5.1. Mở rộng tập sạch

**Vấn đề.** `bench/gen_benign.py` sinh 240 mẫu từ template, cộng 25 ca bẫy viết tay. Template cho nội dung sạch sẽ, có cấu trúc; nội dung thật thì không.

**Đề xuất.** Viết thêm bộ sinh "nội dung lộn xộn" với các phép biến đổi có seed cố định:

| Phép biến đổi | Ví dụ |
|---|---|
| Bỏ dấu, viết thường, viết hoa ngẫu nhiên | "Tiền nhà tháng 12" → "TIEN NHA T12" |
| Viết tắt và teencode | "chuyển khoản" → "ck", "không" → "ko", "tháng" → "th" |
| Chèn tên người, mã đơn hàng, số điện thoại giả | "tra tien hang don 88231 chi Hoa" |
| Cắt cụt, dính chữ, sai chính tả nhẹ | "tienhang", "tien hnag" |
| Nội dung rất ngắn hoặc rỗng | "ok", "." |

Mục tiêu từ vài nghìn mẫu trở lên. Báo cáo tỷ lệ khớp nhầm kèm khoảng tin cậy 95% (Wilson), ví dụ "0/3.000, cận trên 0,13%". So với "0/265, cận trên 1,4%", con số này có sức nặng hơn hẳn và vẫn trung thực.

Lưu ý: tập sạch dùng để **mở khóa nút Duyệt**, nên mở rộng nó sẽ làm nhiều luật bị khóa hơn. Đó là điều tốt, và mục 4.3 làm cho việc gỡ khóa nhanh hơn.

### 5.2. Biến thể đối kháng có cấu trúc

Hiện biến thể do chính LLM biên dịch luật sinh ra, nên có xu hướng giống câu mẫu. Thêm một bộ biến đổi tất định áp lên biến thể (cùng các phép ở bảng trên, cộng đổi trật tự từ và thay từ đồng nghĩa trong một từ điển nhỏ) để đo luật chịu được bao nhiêu. Bộ này chỉ sinh **nội dung chuyển khoản**, không sinh kịch bản lừa, nên vẫn đúng tinh thần V4 và VAR.

Báo cáo theo từng phép biến đổi, ví dụ "bỏ dấu 6/6, teencode 4/6, đổi trật tự 5/6". Bảng này cho thấy chính xác luật yếu ở đâu.

### 5.3. Quy trình held-out cho các lượt sau

Quy trình hiện tại (người không chỉnh prompt viết ca, chạy đúng một lượt sau freeze) là đúng. Hai điều nên thêm:
- Held-out phải có ca nội dung trống, ca nội dung vô hại do kẻ gian dặn, ca nhiều nạn nhân cùng tài khoản nhận, và ca thủ đoạn không thuộc ba họ đã có output dự phòng.
- Báo cáo theo nhóm ca, không gộp thành một con số.

### 5.4. Cách trình bày số liệu

| Nên | Không nên |
|---|---|
| "Trên held-out, ScamRelay dừng x/n giao dịch lừa; trong đó y ca bị dặn trước vẫn lọt" | "Giảm 70% lừa đảo" |
| Đặt friction cạnh unsafe allow trên cùng một slide | Chỉ khoe số giao dịch lừa bị dừng |
| "Baseline mô phỏng tín hiệu hành vi" | "Hệ thống hiện tại" |
| Cận trên khoảng tin cậy cho tỷ lệ khớp nhầm | "0% báo nhầm" |

---

## 6. Lộ trình gợi ý

Thứ tự dưới đây ưu tiên những việc vừa sửa được điểm yếu thật vừa hiện được trên màn hình. Cỡ việc là ước lượng thô cho một người đã quen codebase (S: vài giờ, M: khoảng một ngày, L: vài ngày).

| # | Việc | Cỡ | Phụ thuộc |
|---|---|---|---|
| 1 | Điền registry kênh liên hệ, sửa README cho khớp (1.1) | S | — |
| 2 | Sửa lỗi nhỏ: câu mẫu dính chữ, slogan, đồng hồ cố định (1.6) | S | — |
| 3 | Chặn ngõ cụt đồng ý chia sẻ khi chưa đăng nhập (1.2) | S | — |
| 4 | Chế độ demo có dẫn dắt với dữ liệu điền sẵn (1.2) | M | 3 |
| 5 | Chạy held-out, commit nguyên văn (1.4) | S | — |
| 6 | Hiện bảng theo dõi luật từ endpoint `/stats` có sẵn (4.4.1) | S | — |
| 7 | Hồ sơ: sao chép, chia sẻ, trang in (1.3) | S–M | 1 |
| 8 | Dòng tiền hội tụ: cột mới, module, gắn gateway, INV-17 đến INV-21, ví W-THU (4.1) | L | — |
| 9 | Loại trừ có điều kiện (4.3.3) | S–M | — |
| 10 | Đề xuất sửa luật kèm xem trước tác động (4.3) | M–L | 9 |
| 11 | Bố cục ba cột cho FraudOps (2.3) | M | 10 |
| 12 | Mở rộng tập sạch, báo cáo khoảng tin cậy (5.1) | M | — |
| 13 | Shadow mode với luồng giao dịch mô phỏng (4.4.2) | M–L | 6 |
| 14 | Gom báo cáo thành đợt (4.5) | M–L | — |
| 15 | Mâu thuẫn câu trả lời và nội dung (4.2) | S | hiệu chỉnh trên dev |
| 16 | Biến thể đối kháng có cấu trúc (5.2) | M | 12 |
| 17 | Thủ đoạn do giám khảo tự nghĩ ra (4.6) | M | 12, key ổn định |
| 18 | Quay lại video theo kịch bản mới (2.4) | M | các mục đã chọn làm |

Sau mỗi mục động vào gateway hoặc luật, chạy lại `pytest -q`, `bench/demo_rehearsal.py` (cả chế độ thường và `REHEARSAL_LLM_DOWN=1`) và `bench/run_bench.py --auto bench/cases/dev`, rồi so với lượt `dev_20261130T0428Z` để chắc không làm hỏng số cũ.

---

## 7. Đánh giá lại sau khi đối chiếu code và chạy thử (01/12)

Bổ sung sau khi nhóm đọc báo cáo. Bốn điểm cần chỉnh so với các mục trên:

| Mục | Báo cáo nói | Thực tế sau khi kiểm |
|---|---|---|
| 4.6 Giám khảo tự nghĩ thủ đoạn | Rủi ro cao, làm sau cùng | **Đã chạy được trên bản deploy.** Thử "giả danh điện lực thu phí thay công tơ": phân tích 2,4 giây, biên dịch 5,1 giây (nguồn LLM, không lỗi validator), kiểm thử 2,2 giây; khớp nhầm 0/265, biến thể 5/6; luật tự loại trừ "hóa đơn tiền điện" thật; câu hỏi mục đích đúng ngữ cảnh. Chỉ thiếu lối vào trên giao diện, nên **nâng lên ưu tiên cao** |
| 4.3 Đề xuất cách sửa luật | Cỡ M–L, viết mới | Thuật toán chọn cụm loại trừ đã có trong `bench/_expert.py` và đã đo (`demo_edit_eval_20261128T1034Z.md`): giữ câu demo khớp 9/9, xóa câu mẫu 8/9. Chỉ cần đưa vào backend |
| 4.1 Dòng tiền hội tụ | Thêm cột `recipient_was_new` vào `Transaction` | Thêm cột thì phải sửa bảng trên Neon. **Không cần cột mới:** "người gửi lần đầu" tính được từ lịch sử `Transaction` (ví đó chưa từng chuyển tới `R` trước giao dịch này) và `known_contacts` của ví |
| 3.6 Cụm loại trừ là cửa hậu | "Chưa có trong tài liệu nào" | ABOUT §10 đã có câu trả lời. Mục 4.3.3 (loại trừ chỉ áp với người nhận quen) đóng hẳn lỗ này |

Đã kiểm thêm: 1.1 (registry trống 4/4), 1.2 (ba ngõ cụt: `/help` khi chưa đăng nhập không có ô đồng ý và không nhắc đăng nhập; hướng dẫn 5 bước không có đoạn chat mẫu của cô Lan; không ghi nội dung chuyển khoản của chú Hùng), 1.5 (màu chính `#c62173`) đều đúng.

**Ba giới hạn nhóm vẫn giữ** dù tăng tốc: số trên slide là số đo thật; không điền hotline hay link chưa kiểm chứng (bản deploy công khai, người thật có thể bấm gọi); không đổi prompt hay ngưỡng sau khi mở held-out, nên held-out chạy **sau** freeze mới.

---

## 8. Phân công 3 ngày cuối (01/12 – 03/12)

### 8.1. Mốc chung (cả nhóm cần đồng ý, thay mốc trong PLAN)

| Mốc | Thời điểm | Ghi chú |
|---|---|---|
| Bắt đầu làm nhóm A | 01/12, ngay khi chốt | Mỗi lần merge vào `main` thì linh deploy, bao chạy lại tập dượt trên URL thật |
| **Freeze mới** | **02/12, 12:00** | Việc nào chưa ổn định lúc này thì tắt, sản phẩm quay về bản `41c4d0d` đang chạy tốt |
| **Held-out chính thức** | **02/12, 13:00** | quynh chạy; bao không xem nội dung, chỉ nhận số |
| Quay video | 02/12, chiều | Theo kịch bản mục 2.4, thêm cảnh chị Thu (nội dung trống) và cảnh thủ đoạn tự nghĩ |
| Nộp bài | 03/12, trước 18:00 | quynh nộp; bao và linh xác nhận |

Các việc nhóm A, B ở dưới lấy theo mục 3 của bảng ưu tiên mới:

| Mã | Việc | Mục gốc |
|---|---|---|
| A1 | Chế độ demo có dẫn dắt, chặn 3 ngõ cụt | 1.2 |
| A2 | Đề xuất cách sửa luật (2–3 phương án đã kiểm thử sẵn) + loại trừ có điều kiện | 4.3, 4.3.3 |
| A3 | Dòng tiền hội tụ + ví W-THU | 4.1 |
| A4 | Lối vào "Thử với thủ đoạn của bạn" | 4.6 |
| A5 | Thẻ "Sau khi bật" (thống kê luật) | 4.4.1 |
| A6 | Registry kênh liên hệ + chốt màu | 1.1, 1.5 |
| B1 | Mở rộng tập sạch lên vài nghìn mẫu, báo cáo cận trên Wilson | 5.1 |
| B2 | Bố cục FraudOps 3 cột | 2.3 |
| B3 | Đồng hồ kích hoạt cố định trên thẻ luật; hồ sơ có nút sao chép/chia sẻ | 1.6, 1.3 |
| B4 | Slogan đúng thứ tự luồng; tạo lại output dự phòng bằng Gemini thật (hết lỗi "toanphi") | 1.6 |
| C | Shadow mode, gom đợt thủ đoạn, mâu thuẫn câu trả lời: **chỉ đưa lên slide "Hướng phát triển"** | 4.2, 4.4.2, 4.5 |

### 8.2. bao (AI, luật, đo lường, route FraudOps)

**01/12**

| Buổi | Việc | Xong khi |
|---|---|---|
| Sáng | Bug bash `/ops` trên URL public (30 phút, đã có script trình duyệt tự động) | Lỗi ghi vào commit message cho người phụ trách |
| Sáng → chiều | **A2 backend:** module chọn phương án sửa (đưa `exclusion_for` từ `bench/_expert.py` vào backend, thêm phương án xóa câu mẫu), endpoint `POST /v1/fraudops/rules/{id}/fix-suggestions` trả tối đa 3 phương án, mỗi phương án đã chạy validator và kiểm thử trên bản sao (không ghi DB) | Có test; với luật demo, phương án đầu là thêm "dich vu ke toan", 0/265, biến thể 6/6; báo quynh dạng response để làm thẻ |
| Chiều | **A2 loại trừ có điều kiện:** cụm loại trừ do chuyên viên thêm chỉ có hiệu lực khi người nhận quen hoặc đã từng nhận tiền; cụm do LLM sinh (thuê nhà, thuê phòng…) giữ như cũ. Cần một trường tùy chọn trên điều kiện (file hợp đồng `schemas/rule.py`, báo nhóm trước) | Có test cho cả hai nhánh; luồng demo vẫn về được 0/265; chú Hùng (người nhận mới, nội dung có "kế toán") vẫn bị hỏi |
| Chiều → tối | **A3 dòng tiền hội tụ** (khi linh đồng ý): `core/inflow.py`, gắn vào `evaluate()` trong gateway, ví W-THU trong seed (chỉ thêm id), công tắc tắt bằng biến môi trường, test INV-17 đến INV-21 | 298 test cũ + test mới xanh; chị Thu chuyển nội dung trống tới `ACC-OLD-7731` sau khi chú Hùng bị dừng thì bị hỏi; người nhận quen và biller không bị ảnh hưởng |
| Tối | **A4 phần backend:** thủ đoạn mới không có output dự phòng mà Gemini lỗi thì trả mã lỗi và câu tiếng Việt rõ ràng, giao diện hiện "Không biên dịch được lúc này" | Có test với LLM giả lỗi |
| Tối | Thêm cảnh chị Thu và cảnh đề xuất sửa luật vào `bench/demo_rehearsal.py`; chạy tập dượt (cả `REHEARSAL_LLM_DOWN=1`) và bench dev trên bản deploy mới nhất, so với `dev_20261130T0428Z` | Tập dượt PASS hết; bench không tụt so với lượt cũ |

**02/12**

| Buổi | Việc | Xong khi |
|---|---|---|
| Sáng | **B1:** bộ sinh mẫu sạch "lộn xộn" có seed cố định (bỏ dấu, teencode, mã đơn, tên người, nội dung rất ngắn), embedding lưu sẵn vào seed; chạy lại kiểm thử cho các luật dev | Báo cáo dạng "x/n, cận trên 95%"; luồng demo vẫn qua (nếu khóa thêm thì A2 gỡ được) |
| Sáng | **B4:** chạy lại `bench/save_fallback.py` bằng Gemini thật để thay output có lỗi dính chữ; chạy lại tập dượt chế độ Gemini lỗi | Output mới là output thật, tập dượt PASS |
| 11:00–12:00 | Kiểm tra trước freeze: `pytest`, `npm run build`, tập dượt hai chế độ, bench dev trên URL | Tất cả xanh, hoặc đã tắt việc chưa ổn |
| 13:00 | Held-out: **không xem nội dung**, chỉ nhận file kết quả sau lượt chạy | — |
| Chiều | Slide phần AI và số liệu: held-out dạng x/n kèm ca lọt; friction đặt cạnh unsafe allow; cận trên khớp nhầm; ghi rõ "baseline mô phỏng"; slide Q&A từ mục 3; slide "Hướng phát triển" (nhóm C) | quynh nhận bản nháp |
| Tối | README: cập nhật tính năng mới; **tự viết** mục "Công cụ AI đã sử dụng"; hỗ trợ quay video | — |

**03/12**

| Buổi | Việc | Xong khi |
|---|---|---|
| Sáng | Kiểm chứng số liệu bên ngoài theo ABOUT Phụ lục B (mở bản gốc, không xác minh được thì xóa); rà slide | — |
| Trưa | Đóng gói: `git archive --format=zip --prefix=ScamRelay/ -o ScamRelay.zip main`, quét không có `.env`, key, `.env.deploy` | Đưa linh kiểm tra lại |
| Trước 18:00 | Xác nhận bài đã nộp | — |

### 8.3. linh (API, DB, auth, gateway, deploy)

**01/12**

| Buổi | Việc | Xong khi |
|---|---|---|
| Ngay | **Sửa ping giữ thức** (cron-job.org gọi `/healthz` mỗi 10 phút). Lần đo 30/11: mở trang đầu mất 22,7 giây và 28,5 giây | Để yên 20 phút rồi mở lại: dưới 2 giây |
| Ngay | **Thêm nhiều key Gemini** vào `GEMINI_API_KEYS` trên Render: A4 (thủ đoạn tự nghĩ) không có output dự phòng, cần Gemini ổn định | `/healthz` báo đã cấu hình |
| Sáng | Bug bash `/help` trên URL public | Lỗi gửi người phụ trách |
| Sáng | Đồng ý cho bao sửa `core/gateway.py`, thêm W-THU vào seed, thêm biến công tắc trong `config.py`; đồng ý các trường mới trong `schemas/` (response đề xuất sửa luật, trường tùy chọn của cụm loại trừ) | Trả lời bao |
| Chiều → tối | **Duyệt code A3** (gateway là phần của linh): xem logic người gửi lần đầu, cửa sổ thời gian, chỉ hỏi chứ không tự chặn | Duyệt xong trước khi merge |
| Cả ngày | Deploy sau mỗi lần merge vào `main` (`scripts/deploy.sh`), chạy `scripts/smoke.sh` | Smoke PASS |
| Nếu dư giờ | Test `test_challenge_replay_and_skip_rejected` cho INV-08 theo SPEC §10 | — |

**02/12**

| Buổi | Việc | Xong khi |
|---|---|---|
| Trước 12:00 | Deploy bản freeze, smoke, kiểm Neon và quota Gemini | URL chạy đúng bản freeze |
| Trước 13:00 | Tạo tài khoản giám khảo trong `JUDGE_ACCOUNTS` cho hướng dẫn A4; reset workspace | Gửi quynh danh sách tài khoản qua kênh riêng |
| Chiều | Slide kiến trúc và an toàn; hỗ trợ quay video | — |

**03/12**

| Buổi | Việc | Xong khi |
|---|---|---|
| Sáng | Kiểm tra file zip bao đóng gói (không có secret) | Xác nhận |
| Trước 18:00 | Mở URL bằng trình duyệt ẩn danh, đăng nhập tài khoản giám khảo, chạy 5 bước; đảm bảo ping chạy tới 11/12 | — |

### 8.4. quynh (frontend, held-out, pitch)

**01/12**

| Buổi | Việc | Xong khi |
|---|---|---|
| Sáng | **A1 chặn ngõ cụt:** `/help` khi chưa đăng nhập hiện "Đăng nhập để chia sẻ báo cáo với FraudOps" kèm nút đăng nhập; hướng dẫn 5 bước ghi sẵn câu mẫu của cô Lan và nội dung chuyển khoản của chú Hùng (`xac thuc ho so cap nhat thue HKD`) | Người chưa từng dùng đi hết 5 bước không phải đoán |
| Sáng → chiều | **A1 chế độ demo có dẫn dắt:** thanh 5 bước khi đã đăng nhập, mỗi bước một nút chính điền sẵn dữ liệu (mục 1.2) | Như tiêu chí ở 1.2 |
| Chiều | **A5 thẻ "Sau khi bật":** gọi `GET /v1/fraudops/rules/{id}/stats` (backend đã có) | Thẻ hiện trên luật đang hiệu lực |
| Chiều | **A6:** tự mở nguồn chính thức, điền registry (tối thiểu `VERIFY_TAX_OFFICIAL`; ví và ngân hàng dùng `detail_vi`, không cần số); chốt màu: đổi bảng màu ở `style.css`, hoặc giữ màu và bỏ câu "không dùng màu MoMo" trong README | `/healthz` chỉ còn mục có lý do để trống |
| Tối | **A2 giao diện:** 2–3 thẻ phương án dưới thẻ khớp nhầm, nút "Chọn" áp phương án qua `PUT /rules/{id}/draft` rồi chạy lại kiểm thử; giữ nút "Tự sửa". Chạy `npm run gen:types` sau khi backend đổi schema | Luồng demo sửa luật chỉ cần một lần bấm "Chọn" |
| Tối | **A4:** ô "Thử với thủ đoạn của bạn" ở trang chủ dẫn vào `/help`, sau đó hướng dẫn sang `/ops` | Thủ đoạn tự nghĩ đi hết luồng như lượt thử điện lực ở mục 7 |
| Tối | **Viết held-out** bằng tay, 10–12 ca, có ca nội dung trống, ca nhiều nạn nhân cùng một tài khoản nhận, ca thủ đoạn ngoài ba họ đã có; chạy `--check` | In `OK`, file giữ trên máy riêng |

**02/12**

| Buổi | Việc | Xong khi |
|---|---|---|
| Sáng | **B2** bố cục FraudOps 3 cột, thẻ cảnh báo khớp nhầm thật to; **B3** đồng hồ cố định, nút sao chép/chia sẻ hồ sơ; slogan trên giao diện (B4) | Xong trước 12:00, hoặc bỏ phần chưa xong |
| 13:00 | **Chạy held-out chính thức** theo PLAN §9, commit kết quả nguyên văn | Gửi bao file kết quả |
| Chiều | **Video ≤ 3 phút** theo kịch bản mục 2.4 (đồng hồ chạy suốt video, cảnh chị Thu, cảnh thủ đoạn tự nghĩ); **hướng dẫn 1 trang A4** (URL, tài khoản giám khảo, 5 bước kèm câu mẫu) | — |
| Tối | Ghép 10 slide từ phần của bao và linh | — |

**03/12**

| Buổi | Việc | Xong khi |
|---|---|---|
| Sáng | Hoàn thiện slide; xem lại zip và hướng dẫn | — |
| Trước 18:00 | **Nộp bài** | bao, linh xác nhận |

### 8.5. Phụ thuộc giữa các người

| Ai chờ | Chờ gì | Từ ai | Hạn |
|---|---|---|---|
| bao (A3) | Đồng ý sửa gateway, seed, config, schemas | linh | 01/12 sáng |
| quynh (thẻ A2) | Endpoint đề xuất sửa luật và dạng response | bao | 01/12 chiều |
| quynh (A4) | Mã lỗi khi thủ đoạn mới không biên dịch được | bao | 01/12 tối |
| bao (tập dượt trên URL) | Bản deploy sau mỗi lần merge | linh | Liên tục |
| bao (slide số liệu) | Kết quả held-out | quynh | 02/12, 13:30 |
| quynh (hướng dẫn A4) | Danh sách tài khoản giám khảo | linh | 02/12, 13:00 |
| quynh (video) | Bản freeze đã deploy | linh | 02/12, 12:00 |

---

## Phụ lục A. Lệnh đã chạy khi review

```bash
git clone https://github.com/Johnlrr/ScamRelay && cd ScamRelay/backend
pip install -r requirements.txt -r requirements-dev.txt
python -m pytest -q                                   # 298 passed

# server local, không có Gemini
DATABASE_URL=sqlite:///./dev.db JWT_SECRET=<40 ký tự> JUDGE_ACCOUNTS=judge_01:<mật khẩu> \
  python -m uvicorn app.main:app --port 8000
curl 127.0.0.1:8000/healthz                           # gemini_configured: false, registry_unverified: 4 mục

cd .. && SCAMRELAY_URL=http://127.0.0.1:8000 DEMO_USER=judge_01 DEMO_PASS=<mật khẩu> \
  REHEARSAL_LLM_DOWN=1 python bench/demo_rehearsal.py # 17/17 PASS

# luồng ẩn danh: analyze chạy được khi không có token
curl -X POST 127.0.0.1:8000/v1/incidents/analyze -H 'Content-Type: application/json' \
  -d '{"text":"Có người xưng cán bộ thuế ...","is_proxy":false,"consent_handoff":false}'
```

## Phụ lục B. Điểm mạnh nên giữ và đặt lên trước

Để công bằng, những thứ dưới đây tốt hơn đa số bài hackathon và nên xuất hiện rõ trong pitch:

- **Tách quyền thật sự.** LLM chỉ viết nội dung và nhãn ý nghĩa; ngưỡng, điều kiện sàn, hành động, giai đoạn do server gắn; trường quyền LLM tự thêm bị gỡ và ghi cảnh báo (V8). Có test cho từng bất biến.
- **Kiểm thử hồi quy dùng đúng hàm gateway dùng** (`layer1_explain` trong `regression.py`), nên kết quả kiểm thử phản ánh đúng hành vi thật.
- **Không bao giờ yếu hơn lớp đối tác** (D9, INV-13), hiện thực bằng `Floor.raise_to` chỉ nâng không hạ.
- **Chế độ dự phòng trung thực**: output dự phòng là output LLM thật đã lưu, gắn `CACHED_FALLBACK` và `degraded`, không giả làm kết quả trực tiếp.
- **Kỷ luật đo lường**: số liệu dạng x/n, giải thích vì sao chọn ngưỡng 0,90 chứ không phải 0,93, ghi cả ca lọt, có thử prompt injection.
- **Xử lý tranh chấp đồng thời cẩn thận**: khóa dòng ví trước khi trừ tiền, claim câu hỏi nguyên tử, có `test_race.py`.
