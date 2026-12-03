"""Ba tác tử (Risk Assessment, Investigation, Defense) và bộ điều phối có kiểm soát, viết bằng Python thuần.

Node là hàm async nhận và trả state; mỗi bước ghi vào bảng AgentRun. Tác tử không kích hoạt luật, không đổi ngưỡng,
không quyết định hành động với giao dịch: luật chỉ chạy khi chuyên viên duyệt (docs/upgrade/01).
"""
