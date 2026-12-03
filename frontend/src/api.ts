import type { components } from './api-schema';

export type Schema<Name extends keyof components['schemas']> = components['schemas'][Name];
export type Session = Schema<'LoginResponse'>;

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly details: unknown[] = []) {
    super(message);
  }
}

export async function request<T>(
  path: string,
  options: { method?: 'POST' | 'PUT'; body?: unknown; token?: string } = {},
): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' });
  if (options.token) headers.set('Authorization', 'Bearer ' + options.token);
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');
  const method = options.method ?? 'GET';
  const send = () => fetch(path, {
    method,
    headers,
    credentials: 'same-origin',
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  // Chỉ GET mới lặp lại an toàn. PUT /draft tăng phiên bản và ghi audit mỗi lần gọi, nên không tự thử lại.
  const idempotent = method === 'GET';
  let response: Response;
  try {
    response = await send();
    if (idempotent && [502, 503, 504].includes(response.status)) {
      await new Promise((resolve) => window.setTimeout(resolve, 1500));
      response = await send();
    }
  } catch {
    throw new Error('Không kết nối được với hệ thống. Kiểm tra kết nối trước khi thao tác lại.');
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok || payload === null) {
    const fallback = 'Hệ thống chưa trả về kết quả. Hãy kiểm tra lại và thử sau.';
    const wait = response.headers.get('Retry-After');
    const reason = payload?.error?.message_vi ?? fallback;
    throw new ApiError(response.status, payload?.error?.code ?? 'UNEXPECTED_RESPONSE',
      response.status === 429 && wait && /^\d+$/.test(wait) ? reason + ' Thử lại sau ' + wait + ' giây.' : reason,
      Array.isArray(payload?.error?.details) ? payload.error.details : []);
  }
  return payload as T;
}

export const messageOf = (error: unknown) => error instanceof Error ? error.message : 'Đã xảy ra lỗi.';
export const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
export const dateTime = (value: string) => new Date(value).toLocaleString('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});

export const decisionLabels: Record<Schema<'EvaluateResponse'>['decision'] & string, string> = {
  ALLOW: 'Đã chuyển tiền',
  ALLOW_WITH_WARNING: 'Đã chuyển tiền kèm cảnh báo',
  HOLD_15M: 'Tạm giữ 15 phút',
  STOP_AND_EXPLAIN: 'Đã dừng giao dịch',
  HOLD_UNTIL_VERIFIED: 'Tạm giữ đến khi xác minh',
  BLOCK: 'Giao dịch bị chặn',
};

export const modeLabels: Record<Schema<'AnalyzeResponse'>['mode'], string> = {
  MANIPULATION: 'Có dấu hiệu bị thao túng',
  COMPROMISE: 'Nghi lộ thông tin đăng nhập',
  UNCLEAR: 'Chưa đủ thông tin',
};

export const provenanceLabels: Record<Schema<'Fact'>['provenance'], string> = {
  OBSERVED_IN_EVIDENCE: 'Có trong bằng chứng',
  USER_REPORTED: 'Người dùng kể lại',
  INFERRED: 'Suy luận',
  UNKNOWN: 'Chưa rõ nguồn',
};
