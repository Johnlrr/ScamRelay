import { chatScreenshot } from './chat-screenshot';

// Ảnh chụp màn hình chat tổng hợp dựng từ chính nội dung scenario (có nhãn "Ảnh mô phỏng"), không thêm lời thoại hay đáp án.
export function chatArtifact(text: string): string {
  return chatScreenshot(text);
}
