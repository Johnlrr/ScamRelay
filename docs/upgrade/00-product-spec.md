# 00 · Product spec: ScamRelay Agent Upgrade (bản tối 03/12)

> Đọc file này trước. Hạn: **code xanh 22:55, deploy 23:05, khóa 23:40.** Hạn nộp 23:59, sau đó không deploy lại.
> Bao đã đồng ý phần backend và hợp đồng (03/12).
> Thứ tự ưu tiên: chạy được trên live > đúng sự thật > đẹp. Có gì không kịp thì cắt theo §6.

## 1. Câu chuyện sản phẩm

ScamRelay không chỉ nhận diện thủ đoạn đã biết. Hệ thống điều tra được tình huống lạ, học từ vụ bị bỏ sót, đề xuất phòng vệ đã kiểm thử, và chỉ chia sẻ phòng vệ cho người sau khi chuyên viên đã duyệt.

Ba tác tử, một bộ điều phối có kiểm soát:

| Tác tử | Làm gì | Dùng lại code nào |
|---|---|---|
| Risk Assessment | Trước khi chuyển: luật đã duyệt → vụ tương tự → AI phân tích khi lạ | `core/layer1.py`, `core/semantic.py`, `ai/incident_ai.analyze_incident` |
| Investigation | Với báo cáo: phân tích, truy xuất vụ/luật liên quan, phân loại, xác định mới/biến thể/đã biết | `analyze_incident`, `semantic` |
| Defense | Quyết định dùng lại / cập nhật / tạo luật; biên dịch, kiểm thử, sửa 1 vòng | `ai/rule_ai.compile_rule`, `core/regression.py`, `core/rule_edit.suggest_fixes` |

**Ranh giới không đổi:** tác tử không kích hoạt luật, không đổi ngưỡng, không quyết định hành động với giao dịch. Hành động vẫn do `StagePolicy` + mức sàn quyết định. Luật chỉ chạy khi chuyên viên bấm duyệt.

## 2. Hai trải nghiệm

**Công tắc vai ở góc trên trái:** `Người dùng` | `FraudOps`. Chỉ là điều hướng trên frontend, dùng cùng phiên đăng nhập giám khảo.

### 2.1 Người dùng (ví)
- **Chế độ thường:** ví hiện có (`/wallet`), thêm lịch sử giao dịch và nút **"Báo cáo giao dịch này"** cho giao dịch đã chuyển.
- **Judge Mode** (`/judge`, được gợi ý nổi bật): ví bên trái, **thư viện tình huống** bên phải. Bấm "Chèn" hoặc kéo-thả nội dung chuyển khoản, chi tiết giao dịch hoặc ảnh chat vào ví.
  - Nhóm tình huống: Đã biết · Hợp lệ · Lạ (chưa có trong kho) · Bỏ sót rồi báo sau.
  - Tình huống "Lạ" chỉ nằm ở frontend (`judge-scenarios.ts`). **Không seed vào backend, không đưa đáp án cho tác tử.**
- Lan, Tuấn: người dùng ví. Dung chỉ cầm máy giúp Lan, không có vai riêng.
- **Hỗ trợ nạn nhân sau báo cáo:** giữ bằng chứng, kênh báo chính thức **chỉ lấy từ `action_registry.json`** (đã có trong `AnalyzeResponse.actions`). Báo cáo đồng ý chia sẻ sẽ đi sang FraudOps.

### 2.2 FraudOps (quản trị)
- **Tổng quan:** đếm hồ sơ theo phân loại và trạng thái, số luật đang chạy, lượt chạy tác tử gần nhất.
- **Hồ sơ:** lọc theo Nghi lừa đảo / Có vẻ hợp lệ / Chưa rõ, và theo trạng thái chờ duyệt.
- **Chi tiết hồ sơ:** bằng chứng gốc (đã che PII), phân loại kèm giải thích có dẫn chứng, vụ và luật liên quan, thông tin thiếu hoặc mâu thuẫn, đề xuất phòng vệ, kết quả kiểm thử (dùng lại `RegressionHero`), trạng thái duyệt, **dòng thời gian chạy tác tử**.
- **Thao tác:** Duyệt · Sửa (mở editor luật hiện có) · Từ chối · Yêu cầu điều tra thêm.
- **Luật:** màn quản lý luật hiện có (`ops.tsx`) giữ nguyên.

## 3. Bảy điều giám khảo tự thử được

1. **Thủ đoạn đã biết:** chèn nội dung khớp luật đã duyệt → ví hỏi hoặc chặn ngay (đường KNOWN_RULE, không gọi AI).
2. **Giao dịch hợp lệ:** chèn tiền điện hoặc tiền hàng → cho qua, đánh giá ghi "Có vẻ hợp lệ" kèm lý do.
3. **Tình huống lạ:** chèn ảnh hoặc đoạn chat chưa có trong kho → Risk Assessment gọi AI → cảnh báo kèm giải thích. Người dùng tự chọn tiếp tục hay hủy.
4. **Bỏ sót rồi báo sau:** chuyển xong mới phát hiện → "Báo cáo giao dịch này" → mở hồ sơ.
5. **Điều tra và duyệt:** FraudOps thấy hồ sơ mới thật, xem tác tử chạy từng bước.
6. **Sửa luật và duyệt:** Defense đề xuất luật, kiểm thử trên 1.265 giao dịch sạch, sửa 1 vòng; chuyên viên duyệt.
7. **Bảo vệ người sau:** Tuấn chuyển với cùng thủ đoạn → bị hỏi hoặc giữ nhờ luật vừa duyệt.

## 4. Trung thực

- Mọi lượt chạy tác tử, bước, số đo đều sinh từ thực thi thật. **Không seed lượt chạy giả.**
- Hồ sơ mẫu seed sẵn mang nhãn "Dữ liệu mô phỏng" và không có lượt chạy tác tử.
- Không bịa hotline hay link, không bịa số liệu, không gọi là "LangGraph" khi không dùng.

## 5. Giới hạn hạ tầng

- Render 0,1 CPU, 1 worker; Gemini dùng quota miễn phí.
- **Ngân sách mỗi lượt chạy:** tối đa 2 lần gọi LLM, 1 vòng sửa, 60 giây.
- Chạy nền bằng `BackgroundTasks`, frontend poll mỗi 2 giây.
- DB chỉ `create_all`: **chỉ thêm bảng mới, không thêm cột vào bảng cũ.**
- Không thêm dependency. Không cài LangGraph tối nay; bộ điều phối là Python thuần, chia node như LangGraph (mục 01).

## 6. Thứ tự cắt khi trễ (cắt từ dưới lên)

1. **MVP, bắt buộc:** báo cáo sau giao dịch → hồ sơ → Investigation + Defense chạy thật, có trace → FraudOps duyệt → Tuấn được bảo vệ. Judge Mode có thư viện tình huống bấm "Chèn". **Risk Assessment cho tình huống lạ (`POST /v1/risk/assess`) chạy thật** (nhóm có nhiều key Gemini, xoay vòng bằng keyring hiện có).
2. Tool giả lập `external_check` (B8b).
3. Trang Tổng quan.
4. Kéo-thả (giữ nút "Chèn").
5. Hồ sơ seed mẫu; "Yêu cầu điều tra thêm".

## 7. Giả lập trước cho phần lớn/phức tạp (chốt 03/12, 21:00)

Phần nào quá lớn để làm thật tối nay thì **giả lập có nhãn**, rồi thay bằng bản thật sau cuộc thi. Hai luật cứng:

1. **Có nhãn ở mọi nơi.**
   - Bước trace có `simulated: true`; UI hiện chip "Mô phỏng" cạnh bước đó.
   - Slide và video gọi đúng tên: "kiểm tra nguồn ngoài (mô phỏng)".
2. **Được dùng trong phân loại, có giới hạn** (linh chốt 03/12: dữ liệu giả lập có căn cứ).
   - `external_check` có kết quả khớp `tactic_family` thì **chỉ được nâng** phân loại (UNCERTAIN → SUSPECTED_FRAUD). Không bao giờ hạ xuống LIKELY_LEGIT.
   - Không đụng StagePolicy, hành động giao dịch, mức mới hay luật.
   - `explanation_vi` phải ghi nguồn: "…theo kiểm tra nguồn ngoài (mô phỏng)".
   - File giả lập **không được chứa** thủ đoạn của các tình huống NOVEL trong `judge-scenarios.ts`, để không lộ đáp án cho tác tử.
   - Không chứa hotline, link hay số tài khoản (kênh liên hệ vẫn chỉ lấy từ `action_registry.json`).

| Phần | Tối nay | Thay bằng thật khi |
|---|---|---|
| MCP web search ("kiểm tra nguồn ngoài") | Tool giả lập `external_check`: đọc `backend/data/external_check_mock.json` (dữ liệu tổng hợp, 3–5 mục chung chung như "thủ đoạn X đang được cảnh báo rộng rãi"), chỉ nhận `tactic_family` (**không bao giờ gửi PII hay ghi chú giao dịch**) | Có MCP server tìm kiếm + allowlist |
| Bộ điều phối LangGraph | Python thuần, các node như LangGraph (không gọi là LangGraph) | Sau cuộc thi |
| Trang Tổng quan (P2) | Đếm thật từ `GET /v1/cases` ở frontend, không cần endpoint | Khi B9 xong |

Phần **không được giả lập**: Risk Assessment, Investigation, Defense, kiểm thử hồi quy, duyệt, bảo vệ người sau. Đây là lõi của câu chuyện và phải chạy thật.
