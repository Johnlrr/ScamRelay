import { Link } from 'react-router-dom';
import { Icon } from './icon';

const stages = [
  { icon: 'message' as const, label: 'Báo cáo' },
  { icon: 'review' as const, label: 'Chuyên viên duyệt' },
  { icon: 'wallet' as const, label: 'Bảo vệ giao dịch' },
];

const journey = [
  { to: '/demo/kich-ban', title: 'Xem kịch bản demo', detail: 'Đi qua đủ các bước: người dùng bị lừa, quản trị viên duyệt luật, người sau được bảo vệ.' },
  { to: '/judge', title: 'Thử như người dùng', detail: 'Chọn tình huống có sẵn, chèn vào ví và chuyển tiền.' },
  { to: '/ops/cases', title: 'Xem phía quản trị viên', detail: 'Hồ sơ, nhận định của AI, kiểm thử luật và phê duyệt.' },
];

export function LandingPage(_props: { loginRequest: number; onSignedIn: () => void }) {
  return <section className="landing-hero" aria-labelledby="landing-title">
    <div className="landing-intro">
      <h1 id="landing-title" tabIndex={-1}>Báo cáo. Để không ai trở thành nạn nhân tiếp theo.</h1>
      <p>Nhận tin nhắn hay cuộc gọi lạ? Kiểm tra trước khi chuyển tiền. Mỗi báo cáo được chuyên viên duyệt thành luật, để người sau gặp cùng thủ đoạn được cảnh báo kịp.</p>
    <nav className="landing-journey" aria-labelledby="journey-title">
      <h2 id="journey-title">Xem demo theo 3 bước</h2>
      <ol className="clean-list">{journey.map((step, index) => <li key={step.to} className={index === 0 ? 'is-first' : undefined}>
        <Link to={step.to}><span className="journey-index" aria-hidden="true">{index + 1}</span>
          <span className="journey-text"><strong>{step.title}</strong><small>{step.detail}</small></span>{index === 0 && <span className="journey-start">Bắt đầu ở đây</span>}</Link>
      </li>)}</ol>
    </nav>
      <ol className="landing-relay clean-list" aria-label="Từ báo cáo đến bảo vệ giao dịch">{stages.map(stage => <li key={stage.label}>
        <Icon name={stage.icon} /><span>{stage.label}</span>
      </li>)}</ol>
    </div>
    <figure className="relay-scene">
      <figcaption>Từ một báo cáo đến sự bảo vệ cộng đồng</figcaption>
      <div className="relay-stage">
        <svg className="relay-lines" viewBox="0 0 590 520" preserveAspectRatio="none" aria-hidden="true"><path d="M100 100C520 100 110 300 420 270S520 440 200 430" pathLength="1" /></svg>
        <ol className="relay-cards clean-list">
          <li className="relay-card relay-message"><span className="mini-label">Một thủ đoạn mới xuất hiện</span><h2>Người dùng báo cáo lừa đảo.</h2><p>Chia sẻ bằng chứng về tình huống gặp phải.</p></li>
          <li className="relay-card relay-rule"><span className="mini-label">Hệ thống thích ứng</span><h2>AI học từ vụ việc mới.</h2><p>Điều tra, xây dựng luật phòng vệ, kiểm thử và trình chuyên viên phê duyệt.</p></li>
          <li className="relay-card relay-outcome"><div><span className="mini-label">Một người khác gặp cùng thủ đoạn</span><h2>Cảnh báo trước khi quá muộn.</h2><p>Nhờ kinh nghiệm từ những báo cáo trước.</p></div></li>
        </ol>
      </div>
    </figure>
  </section>;
}
