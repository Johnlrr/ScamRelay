export const unclassifiedIncidentTitle = 'Báo cáo chưa phân loại';

// Các thông báo hệ thống không mô tả nội dung sự việc.
const systemSummaries = new Set([
  'Chưa xác định được thủ đoạn; hệ thống đang dùng chế độ dự phòng.',
  'Phân tích tự động tạm gián đoạn; kết quả dựa trên từ khóa, cần chuyên viên xem lại.',
]);

export function incidentTitle(summary: string | undefined): string {
  const title = summary?.replace(/\s+/g, ' ').trim();
  return title && !systemSummaries.has(title) ? title : unclassifiedIncidentTitle;
}
