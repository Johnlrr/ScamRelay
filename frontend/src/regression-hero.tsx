import type { CSSProperties } from 'react';
import type { Schema } from './api';
import { ResponsiveDetail } from './responsive-surface';
import { Notice } from './workspace';
import { Icon } from './icon';

export function RegressionHero({ regression, approvalHint }: { regression: Schema<'RegressionResult'> | null | undefined; approvalHint: string }) {
  return <section id="rule-test" className="panel stack regression-hero" aria-labelledby="regression-heading">
    <h2 id="regression-heading">Kiểm thử hồi quy</h2>
    {regression ? <>
      <div className="regression-results" aria-live="polite">
        <div className={'metric ' + (regression.benign_flagged ? 'metric--warning' : 'metric--success')}>
          <span>Giao dịch sạch khớp nhầm</span><strong>{regression.benign_flagged}/{regression.benign_checked.toLocaleString('vi-VN')}</strong>
          <p>{regression.benign_flagged ? 'Sửa ngữ cảnh khớp nhầm trước khi duyệt.' : 'Không có khớp nhầm trong tập đã thử.'}</p>
        </div>
        <div className="metric variant-metric"><span>Biến thể khớp luật</span><strong>{regression.variants_triggered}/{regression.variants_checked}</strong>
          <div className="variant-chips" aria-hidden="true">{Array.from({ length: regression.variants_checked }, (_, index) =>
            <span key={index} className={index < regression.variants_triggered ? 'is-triggered' : ''} style={{ animationDelay: index * 55 + 'ms' } as CSSProperties} />)}</div>
        </div>
      </div>
      {approvalHint && <p className="approval-lock"><Icon name="lock" />{approvalHint}</p>}
      <ResponsiveDetail title="Chi tiết kiểm thử" trigger="Xem ma trận kiểm thử">
        <figure className="regression-figure">
          <div className="dot-grid" aria-hidden="true">{Array.from({ length: regression.benign_checked }, (_, index) => <span key={index} className={index < regression.benign_flagged ? 'is-flagged' : ''} />)}</div>
          <figcaption>Mỗi chấm là một giao dịch. Chấm khớp nhầm màu hổ phách, xếp đầu lưới. Kết quả của phiên bản {regression.rule_version}.</figcaption>
        </figure>
        {regression.variants_missed.length > 0 && <div className="stack"><h3>Biến thể chưa khớp</h3><ul>{regression.variants_missed.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}
      </ResponsiveDetail>
      {regression.degraded && <Notice tone="warning">Một phần kiểm thử dùng so khớp dự phòng.</Notice>}
    </> : <p className="muted">Chưa có kết quả cho phiên bản hiện tại. Lưu bản sửa rồi chạy lại kiểm thử.</p>}
  </section>;
}
