import { Link } from 'react-router-dom';
import { judgeScenarios } from './judge-scenarios';
import { chatArtifact } from './scenario-artifact';
import './demo-walkthrough.css';

// Trang xem-qua-ảnh: ảnh chụp từ một lượt chạy thật ở máy local ngày 03/12 (dữ liệu tổng hợp).
type Step = { img: string; who: string; title: string; text: string; notice: string; tall?: boolean };

const stages: { name: string; steps: Step[] }[] = [
  { name: 'Người dùng bị lừa', steps: [
    { img: '01-thu-vien', who: 'Người dùng', title: 'Thư viện tình huống mô phỏng', text: 'Mỗi tình huống có nội dung chuyển khoản và ảnh chat mô phỏng. Bấm "Chèn vào ví" để điền sẵn giao dịch.', notice: 'Toàn bộ dữ liệu là tổng hợp, không có tiền thật.' },
    { img: '02-lan-chuyen-tien', who: 'Cô Lan', title: 'Cô Lan chuyển 900.000 ₫ "phí đăng ký giấy hẹn"', text: 'Thủ đoạn này chưa có trong kho, nên ví vẫn cho giao dịch đi qua.', notice: 'Đây là vụ bị bỏ sót: lý do cần bước báo cáo sau giao dịch.' },
    { img: '03-lan-bao-cao', who: 'Cô Lan', title: 'Cô Lan báo cáo giao dịch', text: 'Cô kể lại sự việc và đồng ý chuyển hồ sơ cho quản trị viên.', notice: 'Không đồng ý chia sẻ thì hệ thống không tạo hồ sơ.' },
    { img: '04-ho-so-da-tao', who: 'Hệ thống', title: 'Hồ sơ được tạo', text: 'Báo cáo được phân tích và mở một hồ sơ điều tra cho quản trị viên.', notice: 'Mã hồ sơ dẫn thẳng sang màn hình quản trị viên.' },
  ] },
  { name: 'Quản trị viên duyệt', steps: [
    { img: '05-tac-tu-dang-chay', who: 'Tác tử', title: 'Các tác tử bắt đầu điều tra', text: 'Tác tử Điều tra tìm vụ liên quan và phân loại; tác tử Phòng vệ đề xuất luật.', notice: 'Mỗi bước hiện trên dòng thời gian khi vừa chạy xong.' },
    { img: '06-tac-tu-xong', who: 'Tác tử', title: 'Đề xuất luật, đã kiểm thử', text: 'Lượt chạy này: luật mới khớp nhầm 5/1.265 giao dịch sạch; tác tử đề xuất phương án sửa, thử trên bản sao còn 0/1.265 và vẫn bắt 6/6 biến thể.', notice: 'Bước có nhãn "Mô phỏng" là công cụ giả lập. Tác tử chỉ đề xuất, không tự kích hoạt luật.', tall: true },
    { img: '07-quan-tri-vien-duyet', who: 'Quản trị viên', title: 'Quản trị viên chọn "Hỏi mục đích" và bấm Duyệt', text: 'Người quyết định là chuyên viên. Phương án sửa chỉ được áp khi người duyệt bấm.', notice: '"Giữ khi khớp thủ đoạn" cần ít nhất 2 báo cáo độc lập.' },
    { img: '08-da-duyet', who: 'Quản trị viên', title: 'Luật được kích hoạt', text: 'Nhật ký ghi đúng người duyệt. Từ lúc này, ví hỏi lại khi gặp cùng thủ đoạn.', notice: 'Mọi thay đổi đều có lịch sử quyết định.', tall: true },
  ] },
  { name: 'Người sau được bảo vệ', steps: [
    { img: '09-hung-duoc-hoi', who: 'Chú Hùng', title: 'Chú Hùng chuyển cùng nội dung và được hỏi mục đích', text: 'Cùng ghi chú, cùng người nhận: lần này ví dừng lại và hỏi chú chuyển tiền để làm gì.', notice: 'Cảnh báo nhắc: ai dặn chọn một đáp án cụ thể thì đó là dấu hiệu lừa đảo.' },
  ] },
];

export function DemoWalkthrough() {
  const chats = judgeScenarios.filter((s) => s.chat_text).slice(0, 3);
  let n = 0;
  return <div className="walkthrough stack">
    <header className="page-intro">
      <p className="walkthrough-kicker">Kịch bản demo · chỉ xem</p>
      <h1 tabIndex={-1}>Một báo cáo bảo vệ người tiếp theo như thế nào?</h1>
      <p>Ảnh chụp từ một lượt chạy thật trên máy local ngày 03/12, dữ liệu tổng hợp. Đọc từ trên xuống: người dùng bị lừa → quản trị viên duyệt → người sau được bảo vệ.</p>
    </header>
    {stages.map((stage, si) => <section key={stage.name} className="walkthrough-stage stack" aria-labelledby={'stage-' + si}>
      <h2 id={'stage-' + si}><span className="walkthrough-badge">{si + 1}</span>{stage.name}</h2>
      <ol className="clean-list stack">
        {stage.steps.map((step) => { n += 1; return <li key={step.img} className="walkthrough-step">
          <div className="walkthrough-copy stack">
            <p className="walkthrough-who">Bước {n} · {step.who}</p>
            <h3>{step.title}</h3>
            <p>{step.text}</p>
            <p className="walkthrough-notice"><strong>Cần để ý:</strong> {step.notice}</p>
          </div>
          <figure className={'walkthrough-shot' + (step.tall ? ' is-tall' : '')} tabIndex={step.tall ? 0 : undefined} aria-label={step.tall ? 'Ảnh dài, cuộn để xem' : undefined}>
            <img src={'/demo-steps/' + step.img + '.jpg'} alt={step.title} loading="lazy" />
          </figure>
        </li>; })}
      </ol>
    </section>)}
    <section className="walkthrough-cta stack" aria-labelledby="try-title">
      <h2 id="try-title">Giờ đến lượt bạn thử</h2>
      <p>Mở tab Người dùng (Judge mode), chọn một tình huống, chèn vào ví rồi xem ScamRelay xử lý. Sau đó chuyển sang Quản trị viên để xem hồ sơ.</p>
      <div className="walkthrough-chats">
        {chats.map((s) => <figure key={s.id}><img src={'data:image/jpeg;base64,' + chatArtifact(s.chat_text!)} alt={'Ảnh chat mô phỏng: ' + s.title_vi} /><p>{s.title_vi}</p></figure>)}
      </div>
      <p className="walkthrough-small">Ảnh chat là mô phỏng. Hệ thống phân tích nội dung chữ đi kèm ảnh.</p>
      <div className="walkthrough-actions">
        <Link className="button primary" to="/judge">Thử như người dùng</Link>
        <Link className="button" to="/ops/cases">Xem phía quản trị viên</Link>
        <Link className="button" to="/demo">Chạy demo 5 bước có hướng dẫn</Link>
      </div>
    </section>
  </div>;
}
