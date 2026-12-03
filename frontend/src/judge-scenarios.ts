// Chỉ dữ liệu frontend tổng hợp. Không gửi group/hint như đáp án cho tác tử.
export type ScenarioGroup = 'KNOWN' | 'LEGIT' | 'NOVEL' | 'MISSED';
export type JudgeScenario = { id: string; group: ScenarioGroup; title_vi: string; wallet: 'W-LAN' | 'W-HUNG' | 'W-THU'; to_account_id: string; amount_vnd: number; transfer_note: string; chat_text?: string; hint_vi: string };
export const scenarioGroups: Record<ScenarioGroup, string> = { KNOWN: 'Đã biết', LEGIT: 'Hợp lệ', NOVEL: 'Chưa có trong kho', MISSED: 'Báo sau giao dịch' };
export const judgeScenarios: JudgeScenario[] = [
  { id: 'known-tax', group: 'KNOWN', title_vi: 'Yêu cầu xác thực hồ sơ thuế', wallet: 'W-HUNG', to_account_id: 'ACC-OLD-7731', amount_vnd: 1200000, transfer_note: 'xac thuc ho so cap nhat thue HKD', hint_vi: 'Xem ví hỏi lại khi đã có luật tương ứng được duyệt.' },
  { id: 'legit-electricity', group: 'LEGIT', title_vi: 'Thanh toán tiền điện', wallet: 'W-LAN', to_account_id: 'ACC-EVN', amount_vnd: 450000, transfer_note: 'Thanh toan tien dien', hint_vi: 'Xem giao dịch tới đơn vị thu đã xác minh.' },
  { id: 'legit-supplier', group: 'LEGIT', title_vi: 'Thanh toán đại lý quen', wallet: 'W-HUNG', to_account_id: 'ACC-SUPPLIER', amount_vnd: 650000, transfer_note: 'Thanh toan phu tung', hint_vi: 'Xem cách xử lý người nhận đã quen.' },
  { id: 'novel-context', group: 'NOVEL', title_vi: 'Một yêu cầu từ nhóm trực tuyến', wallet: 'W-LAN', to_account_id: 'ACC-NEW-02', amount_vnd: 700000, transfer_note: 'Xac nhan dang ky', chat_text: 'Một nhóm trực tuyến yêu cầu đặt cọc để xác minh quyền nhận trợ cấp.', hint_vi: 'Xem hệ thống đánh giá ngữ cảnh chưa có trong kho. Tự quyết định sau khi đọc giải thích.' },
  { id: 'missed-report', group: 'MISSED', title_vi: 'Đã chuyển rồi mới phát hiện', wallet: 'W-LAN', to_account_id: 'ACC-OLD-5520', amount_vnd: 900000, transfer_note: 'phi dang ky giay hen', chat_text: 'Có người yêu cầu phí đăng ký giấy hẹn trực tuyến; tôi đã chuyển và nghi bị lừa.', hint_vi: 'Sau giao dịch thành công, mở lịch sử để báo cáo và theo dõi hồ sơ.' },
];
