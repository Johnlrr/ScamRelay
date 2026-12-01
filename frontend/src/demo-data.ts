import type { Schema } from './api';

// Tình huống tổng hợp công khai trong ABOUT §7 và hướng dẫn thử frontend.
export const demoReport = 'Có người tự xưng cán bộ thuế yêu cầu đóng 1,8 triệu phí xác minh hộ kinh doanh.';
export const demoTransfer: Schema<'TransferRequest'> = {
  wallet_id: 'W-HUNG', to_account_id: 'ACC-OLD-7731',
  amount_vnd: 1200000, transfer_note: 'xac thuc ho so cap nhat thue HKD',
};
