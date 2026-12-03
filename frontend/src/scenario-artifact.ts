// Ảnh bằng chứng tổng hợp được dựng từ chính nội dung scenario, không thêm lời thoại hay đáp án.
const cache = new Map<string, string>();
export function chatArtifact(text: string): string {
  if (cache.has(text)) return cache.get(text)!;
  const canvas = document.createElement('canvas'); canvas.width = 560; canvas.height = 220;
  const context = canvas.getContext('2d'); if (!context) return '';
  context.fillStyle = '#F6F5F2'; context.fillRect(0, 0, 560, 220);
  context.fillStyle = '#686570'; context.font = '18px sans-serif'; context.fillText('Ảnh chat mô phỏng · dữ liệu tổng hợp', 24, 34);
  context.fillStyle = '#F1E4E8'; context.fillRect(20, 54, 520, 144);
  context.fillStyle = '#2D1420'; context.font = '20px sans-serif';
  const words = text.split(/\s+/); let line = '', y = 88;
  for (const word of words) {
    const next = line ? line + ' ' + word : word;
    if (context.measureText(next).width > 468) { context.fillText(line, 34, y); line = word; y += 29; } else line = next;
  }
  if (line) context.fillText(line, 34, y);
  const value = canvas.toDataURL('image/jpeg', .9).split(',')[1]; cache.set(text, value); return value;
}
