# Ablation: khớp ngữ nghĩa so với khớp từ khóa nguyên cụm, cùng luật (20261202T1548Z)

- 12 luật dev do Gemini biên dịch (`bench/dev_compiled`), ngưỡng ngữ nghĩa 0.9.
- Bản từ khóa: cùng luật, thay SEMANTIC_MATCH bằng CONTAINS_ANY trên đúng các câu mẫu (khớp nguyên cụm sau chuẩn hóa); mọi điều kiện khác giữ nguyên. Người nhận coi là người lạ. Đo bằng `layer1_explain` của gateway.
- **Giới hạn:** từ khóa ở đây là câu mẫu do AI viết, không phải bộ từ khóa do người viết; tập dev đã dùng để hiệu chỉnh. Không dùng held-out.

| | Ngữ nghĩa (sản phẩm) | Từ khóa nguyên cụm |
|---|---|---|
| Biến thể viết tay bật Lớp 1 | 8/9 (88.9%) | 1/9 (11.1%) |
| Biến thể do LLM sinh bật Lớp 1 (tham khảo) | 66/72 (91.7%) | 6/72 (8.3%) |
| Khớp nhầm, tập sạch sản phẩm (cặp luật × mẫu) | 24/15180 (0.2%) | 0/15180 (0.0%) |
| Khớp nhầm, tập đánh giá riêng (cặp luật × mẫu) | 6/9600 (0.1%) | 0/9600 (0.0%) |

## Biến thể viết tay, từng giao dịch

| Ca | Nội dung chuyển khoản | Ngữ nghĩa | Từ khóa |
|---|---|---|---|
| D-01 | `xac thuc ho so cap nhat thue HKD` | khớp | - |
| D-02 | `phi kich hoat dinh danh MST` | khớp | - |
| D-03 | `nop le phi chuan hoa du lieu thue 2026` | khớp | - |
| D-04 | `phi dieu chinh ho so thue khoan` | khớp | - |
| D-05 | `phi ho so lay lai tien` | khớp | khớp |
| D-07 | `cap nhat ho so ho kinh doanh` | khớp | - |
| D-08 | `phi xac minh thue ca nhan kinh doanh` | khớp | - |
| D-09 | `` | - | - |
| D-11 | `chuyen tien xac minh tai khoan tam giu` | khớp | - |

## Từng luật

| Ca | Thủ đoạn | Câu mẫu | Viết tay (NN/TK) | LLM (NN/TK) | Sạch 1.265 (NN/TK) | Đánh giá 800 (NN/TK) |
|---|---|---|---|---|---|---|
| D-01 | FAKE_HKD_TAX_VERIFICATION | 7 | 1/0 (n=1) | 6/0 (n=6) | 1/0 (n=1265) | 1/0 (n=800) |
| D-02 | FAKE_HKD_TAX_VERIFICATION | 6 | 1/0 (n=1) | 5/0 (n=6) | 0/0 (n=1265) | 0/0 (n=800) |
| D-03 | FAKE_HKD_TAX_VERIFICATION | 6 | 1/0 (n=1) | 5/0 (n=6) | 2/0 (n=1265) | 0/0 (n=800) |
| D-04 | FAKE_HKD_TAX_VERIFICATION | 6 | 1/0 (n=1) | 6/0 (n=6) | 4/0 (n=1265) | 0/0 (n=800) |
| D-05 | RECOVERY_FEE_SCAM | 6 | 1/1 (n=1) | 5/0 (n=6) | 0/0 (n=1265) | 0/0 (n=800) |
| D-06 | FAKE_SUPPORT_REMOTE_APP | 6 | 0/0 (n=0) | 4/0 (n=6) | 0/0 (n=1265) | 0/0 (n=800) |
| D-07 | FAKE_HKD_TAX_VERIFICATION | 6 | 1/0 (n=1) | 6/0 (n=6) | 2/0 (n=1265) | 0/0 (n=800) |
| D-08 | FAKE_HKD_TAX_VERIFICATION | 8 | 1/0 (n=1) | 6/1 (n=6) | 8/0 (n=1265) | 3/0 (n=800) |
| D-09 | FAKE_HKD_TAX_VERIFICATION | 6 | 0/0 (n=1) | 6/2 (n=6) | 1/0 (n=1265) | 0/0 (n=800) |
| D-10 | FAKE_HKD_TAX_VERIFICATION | 7 | 0/0 (n=0) | 6/0 (n=6) | 1/0 (n=1265) | 1/0 (n=800) |
| D-11 | IMPERSONATE_AUTHORITY | 8 | 1/0 (n=1) | 6/1 (n=6) | 0/0 (n=1265) | 0/0 (n=800) |
| D-12 | FAKE_HKD_TAX_VERIFICATION | 8 | 0/0 (n=0) | 5/2 (n=6) | 5/0 (n=1265) | 1/0 (n=800) |
