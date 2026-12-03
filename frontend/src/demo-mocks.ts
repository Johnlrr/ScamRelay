// Dữ liệu mô phỏng chỉ để giao diện không trống trong bản demo. Luôn hiển thị kèm nhãn "Mô phỏng".
import { judgeScenarios } from './judge-scenarios';

export type MockTransaction = { id: string; note: string; to: string; amount: number; daysAgo: number; result: string };

export const mockHistory: Record<string, MockTransaction[]> = {
  'W-LAN': [
    { id: 'M-LAN-1', note: 'Thanh toan tien dien thang 11', to: 'ACC-EVN', amount: 412000, daysAgo: 3, result: 'Cho qua' },
    { id: 'M-LAN-2', note: 'Chuyen tien cho con hoc phi', to: 'ACC-FAMILY-02', amount: 2500000, daysAgo: 6, result: 'Cho qua' },
    { id: 'M-LAN-3', note: 'Mua thuoc nha thuoc', to: 'ACC-SHOP-11', amount: 186000, daysAgo: 9, result: 'Cho qua' },
  ],
  'W-HUNG': [
    { id: 'M-HUNG-1', note: 'Tra tien hang nha cung cap', to: 'ACC-SUPPLIER', amount: 3200000, daysAgo: 2, result: 'Cho qua' },
    { id: 'M-HUNG-2', note: 'Tien nuoc thang 11', to: 'ACC-WATER', amount: 154000, daysAgo: 5, result: 'Cho qua' },
    { id: 'M-HUNG-3', note: 'xac thuc ho so cap nhat thue HKD', to: 'ACC-OLD-7731', amount: 1200000, daysAgo: 8, result: 'Hỏi mục đích · người dùng đã hủy' },
  ],
  'W-THU': [
    { id: 'M-THU-1', note: 'Nap tien dien thoai', to: 'ACC-TELCO', amount: 100000, daysAgo: 1, result: 'Cho qua' },
    { id: 'M-THU-2', note: 'Chia tien an trua', to: 'ACC-FRIEND-07', amount: 85000, daysAgo: 4, result: 'Cho qua' },
    { id: 'M-THU-3', note: 'phi xu ly ho so hoan tien', to: 'ACC-NEW-03', amount: 2500000, daysAgo: 7, result: 'Hỏi mục đích · người dùng đã hủy' },
  ],
};

/** Các đoạn chat mẫu (tổng hợp) để chọn thay cho ảnh chụp thật. */
export const sampleChats = judgeScenarios.filter((s) => s.chat_text).map((s) => ({ id: s.id, title: s.title_vi, chat: s.chat_text!, note: s.transfer_note }));

const KEY = 'scamrelay-case-images';
/** Lưu ảnh chat người dùng gửi kèm báo cáo để màn hồ sơ hiển thị lại (chỉ trong trình duyệt này). */
export function rememberCaseImage(caseId: string, image: string) {
  try { const map = JSON.parse(sessionStorage.getItem(KEY) || '{}'); map[caseId] = image; sessionStorage.setItem(KEY, JSON.stringify(map)); } catch { /* bộ nhớ đầy thì bỏ qua */ }
}
export function caseImage(caseId: string): string | null {
  try { return JSON.parse(sessionStorage.getItem(KEY) || '{}')[caseId] ?? null; } catch { return null; }
}
/** Tình huống mẫu có cùng nội dung chuyển khoản, để hiện ảnh chat mô phỏng tương ứng. */
export function chatForNote(note: string | null | undefined): string | null {
  if (!note) return null;
  const n = note.trim().toLowerCase();
  return judgeScenarios.find((s) => s.chat_text && s.transfer_note.trim().toLowerCase() === n)?.chat_text ?? null;
}
