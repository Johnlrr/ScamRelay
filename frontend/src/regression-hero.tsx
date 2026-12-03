import type { CSSProperties } from 'react';
import { money, type Schema } from './api';
import { ResponsiveDetail } from './responsive-surface';
import { Notice } from './workspace';
import { InfoHint } from './info-hint';

export function RegressionHero({ regression, previousRegression, approvalHint }: { regression: Schema<'RegressionResult'> | null | undefined; previousRegression?: Schema<'RegressionResult'> | null; approvalHint: string }) {
  const previous = regression && previousRegression && previousRegression.rule_version < regression.rule_version && previousRegression.benign_checked === regression.benign_checked ? previousRegression : null;
  return <section id="rule-test" className="panel stack regression-hero" aria-labelledby="regression-heading">
    <header className="regression-heading"><div className="heading-with-info"><h2 id="regression-heading">Kiểm thử luật phòng vệ</h2>
      <InfoHint label="Giải thích kết quả kiểm thử luật">
        <strong>Giao dịch sạch khớp nhầm</strong>
        <span>Giao dịch hợp lệ trong tập mô phỏng nhưng bị luật nhận diện nhầm. Số này càng thấp càng tốt.</span>
        <strong>Biến thể khớp luật</strong>
        <span>Số ca biến thể mô phỏng khớp điều kiện luật, trên tổng số ca đã thử. Khớp luật chưa đồng nghĩa tiền bị chặn: quyết định còn qua câu hỏi và mức bảo vệ.</span>
        <span>Đây là kết quả tính toán của kiểm thử, không phải đánh giá của mô hình hay tỉ lệ hiệu quả trên người thật.</span>
      </InfoHint>
    </div><p>Kết quả tính toán trên dữ liệu mô phỏng, trước khi chuyên viên quyết định.</p></header>
    <div className="regression-body">
    {regression ? <>
      <div className="regression-results" aria-live="polite">
        <div className={'metric ' + (regression.benign_flagged ? 'metric--warning' : 'metric--success')}>
          <span>Giao dịch sạch khớp nhầm</span>
          {previous ? <div className="comparison-values" aria-label={`Khớp nhầm: phiên bản ${previous.rule_version} là ${previous.benign_flagged}, phiên bản ${regression.rule_version} là ${regression.benign_flagged}`}>
            <div className="before-value"><strong>{previous.benign_flagged}</strong><small>v{previous.rule_version} · / {previous.benign_checked.toLocaleString('vi-VN')}</small></div>
            <span className="comparison-arrow" aria-hidden="true">→</span>
            <div className="after-value metric-value" key={regression.rule_version + ':' + regression.benign_flagged}><strong>{regression.benign_flagged}</strong><small>v{regression.rule_version} · / {regression.benign_checked.toLocaleString('vi-VN')}</small></div>
          </div> : <strong className="metric-value" key={regression.rule_version + ':' + regression.benign_flagged}>{regression.benign_flagged}<span className="metric-denominator">/ {regression.benign_checked.toLocaleString('vi-VN')}</span></strong>}
          <p>{regression.benign_flagged ? 'Sửa ngữ cảnh khớp nhầm trước khi duyệt.' : 'Không có khớp nhầm trong tập đã thử.'}</p>
          {regression.benign_flagged > 0 && regression.flagged_examples.length > 0 && <div className="flagged-examples">
            <span>Giao dịch sạch bị hỏi nhầm</span>
            <ul>{regression.flagged_examples.slice(0, 2).map((item, index) => <li key={index}>
              <q>{item.transfer_note}</q><small>{money(item.amount_vnd)}</small>
            </li>)}</ul>
          </div>}
        </div>
        <div className="metric variant-metric"><span>Biến thể khớp luật</span><strong className={regression.variants_triggered === regression.variants_checked ? 'variant-complete' : undefined}>{regression.variants_triggered}/{regression.variants_checked}</strong>
          <div className="variant-chips" aria-hidden="true">{Array.from({ length: regression.variants_checked }, (_, index) =>
            <span key={index} className={index < regression.variants_triggered ? 'is-triggered' : ''} style={{ animationDelay: index * 55 + 'ms' } as CSSProperties} />)}</div>
        </div>
      </div>
      {approvalHint && <p className="approval-lock">{approvalHint}</p>}
      <ResponsiveDetail title="Chi tiết kiểm thử" trigger="Xem ma trận kiểm thử" desktopDisclosure>
        <p className="muted regression-provenance">{regression.benign_checked.toLocaleString('vi-VN')} giao dịch sạch · {regression.variants_checked} biến thể · phiên bản {regression.rule_version}</p>
        <figure className="regression-figure">
          <div className="dot-grid" aria-hidden="true">{Array.from({ length: regression.benign_checked }, (_, index) => <span key={index} className={index < regression.benign_flagged ? 'is-flagged' : ''} />)}</div>
          <figcaption>Mỗi chấm là một giao dịch. Chấm khớp nhầm màu hổ phách, xếp đầu lưới. Kết quả của phiên bản {regression.rule_version}.</figcaption>
        </figure>
        {regression.variants_missed.length > 0 && <div className="stack"><h3>Biến thể chưa khớp</h3><ul>{regression.variants_missed.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}
      </ResponsiveDetail>
      {regression.degraded && <Notice tone="warning">Một phần kiểm thử dùng so khớp dự phòng.</Notice>}
    </> : <p className="muted">Chưa có kết quả cho phiên bản hiện tại. Lưu bản sửa rồi chạy lại kiểm thử.</p>}
    </div>
  </section>;
}
