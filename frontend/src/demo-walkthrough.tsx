import { Link } from 'react-router-dom';
import { judgeScenarios } from './judge-scenarios';
import { chatArtifact } from './scenario-artifact';
import './demo-walkthrough.css';

// Trang xem-qua-ảnh: ảnh chụp từ một lượt chạy thật ở máy local ngày 03/12 (dữ liệu tổng hợp).
type Step = { img: string; who: string; title: string; text: string; notice: string; tall?: boolean };

const stages: { name: string; steps: Step[] }[] = [
  { name: 'Người dùng bị lừa', steps: [
    { img: '01-thu-vien', who: 'Người dùng', title: 'Judge mode: thư viện tình huống mô phỏng', text: 'Mỗi tình huống có nội dung chuyển khoản và ảnh chat mô phỏng. Bấm "Chèn vào ví" để điền sẵn giao dịch.', notice: 'Thư viện và gợi ý chỉ hiện khi bật Judge mode. Gạt tắt Judge mode ở thanh trên thì ví hiện như với người dùng thật.' },
    { img: '02-lan-dien-vi', who: 'Cô Lan', title: 'Ví được điền sẵn, kèm ảnh đoạn chat', text: 'Ảnh chat của tình huống hiện trong ô "Ảnh đoạn chat". Người dùng cũng có thể dán hoặc tải ảnh của mình để kiểm tra trước khi chuyển.', notice: 'Ảnh là mô phỏng. Hệ thống đọc phần chữ đi kèm ảnh.' },
    { img: '03-lan-chuyen-tien', who: 'Cô Lan', title: 'Cô Lan chuyển 900.000 ₫ "phí đăng ký giấy hẹn"', text: 'Thủ đoạn này chưa có trong kho, nên ví vẫn cho giao dịch đi qua.', notice: 'Đây là vụ bị bỏ sót: lý do cần bước báo cáo sau khi bị lừa.' },
  ] },
  { name: 'Báo cáo sau khi bị lừa', steps: [
    { img: '04-lich-su', who: 'Cô Lan', title: 'Mở Lịch sử giao dịch, bấm nút đỏ "Báo cáo bị lừa"', text: 'Mỗi giao dịch đã chuyển thành công có nút báo cáo. Giao dịch có nhãn "Mô phỏng" chỉ để lịch sử không trống.', notice: 'Đã chuyển rồi mới phát hiện vẫn báo cáo được.' },
    { img: '05-bao-cao-anh-chat', who: 'Cô Lan', title: 'Kể lại sự việc và đính kèm ảnh chụp đoạn chat', text: 'Tải ảnh của mình hoặc chọn một ảnh chat mẫu. Giữ dấu "Đồng ý chuyển hồ sơ cho quản trị viên" để hồ sơ được điều tra.', notice: 'Không đồng ý chia sẻ thì vẫn nhận hướng dẫn, nhưng không tạo hồ sơ.' },
    { img: '06-ho-so-da-tao', who: 'Hệ thống', title: 'Nhận hướng dẫn xử lý và mã hồ sơ', text: 'Cô Lan nhận các bước cần làm ngay. Báo cáo được chuyển thành hồ sơ cho quản trị viên.', notice: 'Nút "Theo dõi hồ sơ" dẫn sang màn hình quản trị viên.' },
  ] },
  { name: 'Quản trị viên duyệt', steps: [
    { img: '07-tac-tu-dang-chay', who: 'Tác tử', title: 'Các tác tử bắt đầu điều tra', text: 'Tác tử Điều tra tìm vụ liên quan và phân loại; tác tử Phòng vệ đề xuất luật.', notice: 'Mỗi bước hiện trên dòng thời gian khi vừa chạy xong.' },
    { img: '08-tac-tu-xong', who: 'Tác tử', title: 'Hồ sơ có ảnh chat, nhận định và luật đã kiểm thử', text: 'Lượt chạy này: luật mới không khớp nhầm giao dịch sạch nào (0/1.265) và bắt 5/6 biến thể. Ảnh chat người báo cáo gửi hiện ngay trong "Bằng chứng gốc".', notice: 'Bước có nhãn "Mô phỏng" là công cụ giả lập. Tác tử chỉ đề xuất, không tự kích hoạt luật.', tall: true },
    { img: '09-cho-duyet', who: 'Quản trị viên', title: 'Tab "Chờ duyệt" gom hồ sơ cần quyết định', text: 'Các hồ sơ tác tử đã điều tra xong dừng ở đây, chờ chuyên viên duyệt, sửa luật, từ chối hoặc hỏi thêm thông tin.', notice: 'Không luật nào chạy khi chưa có người duyệt.' },
    { img: '10-quan-tri-vien-duyet', who: 'Quản trị viên', title: 'Chọn "Hỏi mục đích" và bấm Duyệt', text: 'Người quyết định là chuyên viên. Nhật ký ghi đúng người duyệt.', notice: '"Giữ khi khớp thủ đoạn" cần ít nhất 2 báo cáo độc lập.' },
    { img: '11-da-duyet', who: 'Quản trị viên', title: 'Luật được kích hoạt', text: 'Từ lúc này, ví hỏi lại khi gặp cùng thủ đoạn.', notice: 'Mọi thay đổi đều có lịch sử quyết định.' },
  ] },
  { name: 'Người sau được bảo vệ', steps: [
    { img: '12-hung-duoc-hoi', who: 'Chú Hùng', title: 'Chú Hùng chuyển cùng nội dung và được hỏi mục đích', text: 'Cùng ghi chú, cùng người nhận: lần này ví dừng lại và hỏi chú chuyển tiền để làm gì.', notice: 'Cảnh báo nhắc: ai dặn chọn một đáp án cụ thể thì đó là dấu hiệu lừa đảo.' },
    { img: '13-hung-canh-bao', who: 'Chú Hùng', title: 'Chọn đúng mục đích thật: giao dịch dừng, 0 ₫ rời ví', text: 'Chú Hùng chọn "Nộp phí giữ chỗ hoặc đăng ký lịch khám". Mục đích này khớp thủ đoạn vừa được duyệt nên ví dừng giao dịch và cảnh báo: đã có người bị lừa với thủ đoạn này.', notice: 'Ví hướng dẫn 3 bước: tạm ngưng liên lạc, không đưa OTP hay mật khẩu, xác minh qua kênh chính thức.' },
  ] },
];

export function DemoWalkthrough() {
  const chats = judgeScenarios.filter((s) => s.chat_text).slice(0, 3);
  let n = 0;
  return <div className="walkthrough stack">
    <header className="page-intro">
      <p className="walkthrough-kicker">Kịch bản demo · chỉ xem</p>
      <h1 tabIndex={-1}>Một báo cáo bảo vệ người tiếp theo như thế nào?</h1>
      <p>Ảnh chụp từ một lượt chạy thật trên máy local ngày 03/12, dữ liệu tổng hợp. Đọc từ trên xuống: người dùng bị lừa → báo cáo sau khi bị lừa → quản trị viên duyệt → người sau được bảo vệ.</p>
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
      <p>Mở tab Người dùng (Judge mode), chọn một tình huống, chèn vào ví rồi xem ScamRelay xử lý. Bị lừa rồi thì vào Lịch sử giao dịch, bấm "Báo cáo bị lừa". Sau đó chuyển sang Quản trị viên, mở tab Chờ duyệt để xem hồ sơ.</p>
      <div className="walkthrough-chats">
        {chats.map((s) => <figure key={s.id}><img src={'data:image/jpeg;base64,' + chatArtifact(s.chat_text!)} alt={'Ảnh chat mô phỏng: ' + s.title_vi} /><p>{s.title_vi}</p></figure>)}
      </div>
      <p className="walkthrough-small">Ảnh chat là mô phỏng. Hệ thống phân tích nội dung chữ đi kèm ảnh.</p>
      <div className="walkthrough-actions">
        <Link className="button primary" to="/judge">Thử như người dùng</Link>
        <Link className="button" to="/ops/cases">Xem phía quản trị viên</Link>
      </div>
    </section>
  </div>;
}
