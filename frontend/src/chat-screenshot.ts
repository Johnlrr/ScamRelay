// Vẽ ảnh chụp màn hình đoạn chat kiểu điện thoại từ nội dung tổng hợp của tình huống Judge Mode.
// Định dạng chat_text: mỗi dòng "Tên: nội dung" (tùy chọn "HH:MM " ở đầu). Tên "Tôi" (hoặc "Me") nằm bên phải.
// Dòng không có "Tên:" được coi là tin nhắn đến. Ảnh luôn có nhãn "Ảnh mô phỏng" để không bị nhầm là bằng chứng thật.

type Message = { from: string; text: string; time: string; mine: boolean };

const W = 750;
const PAD = 28;
const FONT = '"Segoe UI", -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif';
const TEXT_SIZE = 30;
const LINE = 40;
const BUBBLE_MAX = 500;
const AVATAR = 52;
const COLORS = ['#F6A04D', '#7C9CF0', '#5BC0A6', '#E57A9A', '#A88BEB'];
const cache = new Map<string, string>();

function parse(chat: string, startMinutes: number): Message[] {
  let minutes = startMinutes;
  return chat.split(/\r?\n/).map((raw) => raw.trim()).filter(Boolean).map((line) => {
    let time = '';
    const timeMatch = /^(\d{1,2}:\d{2})\s+/.exec(line);
    if (timeMatch) { time = timeMatch[1]; line = line.slice(timeMatch[0].length); }
    else { time = String(Math.floor(minutes / 60) % 24).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0'); minutes += 1 + (line.length % 3); }
    const m = /^([^:]{1,24}):\s*(.+)$/.exec(line);
    const from = m ? m[1].trim() : 'Người gửi';
    const text = m ? m[2].trim() : line;
    return { from, text, time, mine: /^(tôi|toi|me|mình)$/i.test(from) };
  });
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      const next = line ? line + ' ' + word : word;
      if (ctx.measureText(next).width > max && line) { out.push(line); line = word; } else line = next;
    }
    out.push(line);
  }
  return out;
}

function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

/** Trả base64 JPEG (không có tiền tố data:) của ảnh chụp màn hình chat. */
export function chatScreenshot(chat: string, options: { start?: string; dayLabel?: string } = {}): string {
  const key = chat + '|' + (options.start ?? '') + '|' + (options.dayLabel ?? '');
  const hit = cache.get(key);
  if (hit) return hit;
  const [h, mi] = (options.start ?? '09:12').split(':').map(Number);
  const messages = parse(chat, (h || 9) * 60 + (mi || 0));

  const measure = document.createElement('canvas').getContext('2d');
  if (!measure) return '';
  measure.font = `${TEXT_SIZE}px ${FONT}`;
  const layout = messages.map((m) => {
    const lines = wrap(measure, m.text, BUBBLE_MAX - 44);
    const width = Math.min(BUBBLE_MAX, Math.max(120, ...lines.map((l) => measure.measureText(l).width)) + 44);
    const height = lines.length * LINE + 26 + 34;
    return { ...m, lines, width, height };
  });
  const top = 150;
  const height = top + layout.reduce((sum, m) => sum + m.height + 22, 0) + 40;

  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = '#E3E8EF'; ctx.fillRect(0, 0, W, height);

  // Thanh trên: nhãn mô phỏng (bắt buộc) + nhãn ngày giờ ở giữa.
  ctx.fillStyle = '#5E6673'; ctx.font = `20px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText('Ảnh mô phỏng · dữ liệu tổng hợp', PAD, 36);
  const label = (options.start ?? layout[0]?.time ?? '09:12') + ' ' + (options.dayLabel ?? 'Hôm nay');
  ctx.font = `26px ${FONT}`;
  const lw = ctx.measureText(label).width + 44;
  ctx.fillStyle = '#C3C9D2'; rounded(ctx, (W - lw) / 2, 66, lw, 46, 23); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.fillText(label, W / 2, 98);

  const colorOf = new Map<string, string>();
  let y = top;
  for (const m of layout) {
    const x = m.mine ? W - PAD - m.width : PAD + AVATAR + 18;
    if (!m.mine) {
      if (!colorOf.has(m.from)) colorOf.set(m.from, COLORS[colorOf.size % COLORS.length]);
      ctx.fillStyle = colorOf.get(m.from)!;
      ctx.beginPath(); ctx.arc(PAD + AVATAR / 2, y + AVATAR / 2, AVATAR / 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.font = `600 24px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText(m.from.trim().charAt(0).toUpperCase(), PAD + AVATAR / 2, y + AVATAR / 2 + 9);
    }
    ctx.save();
    ctx.shadowColor = 'rgba(30, 40, 60, 0.10)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
    ctx.fillStyle = m.mine ? '#D5ECFB' : '#FFFFFF';
    rounded(ctx, x, y, m.width, m.height, 20); ctx.fill();
    ctx.restore();
    if (m.mine) { ctx.strokeStyle = '#B7D9F1'; ctx.lineWidth = 2; rounded(ctx, x, y, m.width, m.height, 20); ctx.stroke(); }

    ctx.fillStyle = '#1F2329'; ctx.font = `${TEXT_SIZE}px ${FONT}`; ctx.textAlign = 'left';
    m.lines.forEach((line, i) => ctx.fillText(line, x + 22, y + 46 + i * LINE));
    ctx.fillStyle = '#8A919C'; ctx.font = `20px ${FONT}`;
    ctx.fillText(m.time, x + 22, y + m.height - 16);
    y += m.height + 22;
  }

  const value = canvas.toDataURL('image/jpeg', 0.88).split(',')[1];
  cache.set(key, value);
  return value;
}

/** Tải ảnh xuống để giám khảo có thể tự upload ở luồng "Báo cáo giao dịch này". */
export function downloadChatScreenshot(chat: string, fileName: string, options?: { start?: string; dayLabel?: string }) {
  const a = document.createElement('a');
  a.href = 'data:image/jpeg;base64,' + chatScreenshot(chat, options);
  a.download = fileName.endsWith('.jpg') ? fileName : fileName + '.jpg';
  a.click();
}
