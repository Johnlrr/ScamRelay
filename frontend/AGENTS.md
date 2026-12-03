# UI/UX ScamRelay — các quyết định đã chốt

Áp dụng cho mọi thay đổi trong `frontend/**`, cùng với AGENTS.md ở gốc. Đây là preferences của linh, không phải đề xuất thiết kế mới. Yêu cầu mới trực tiếp của người dùng được ưu tiên; không tự thay hướng sáng tạo theo khuyến nghị chung của skill.

## 1. Nhận diện và bố cục

- Giữ landing page đã duyệt: bố cục, nền, ba thẻ nghiêng và đường nối. Headline: **“Báo cáo. Để không ai trở thành nạn nhân tiếp theo.”** Ba thẻ kể chuyện báo cáo → AI điều tra/đề xuất phòng vệ → cảnh báo người tiếp theo; không tên nhân vật, thuật ngữ demo, lời hứa ngăn chặn tuyệt đối hay ngụ ý huấn luyện lại mô hình.
- Hướng **Architectural Fintech**: chuyên nghiệp như Mercury/Ramp, phân cấp thông tin tài chính như Stripe Radar/Modern Treasury; giữ bản sắc wine–rose–ivory của ScamRelay. Mockup đã duyệt và `docs/design/background.svg`, `docs/design/palette.svg` là tham chiếu chính.
- Chỉ top navigation ngang, không sidebar hay điều hướng trùng. Bố cục editorial, bất đối xứng có chủ đích, điểm nhấn rõ; khoảng trắng vừa đủ, không để màn hình trống trải. Không chia mọi nội dung thành card hoặc lồng nhiều hộp.

## 2. Nền, bề mặt, màu

- Nền kiến trúc xuyên suốt trang: gradient tông nhẹ, mặt phẳng hình học chồng lớp, đường cấu trúc mảnh, ánh sáng và chiều sâu rõ nhưng tiết chế. Không chỉ một hình trang trí rời trên nền trắng; không sóng hồng đại trà, blob, neon hay hiệu ứng kính mờ nặng. Tránh đồ họa sau vùng chữ/dữ liệu dày.
- Bề mặt trắng ấm/blush **bán trong suốt, gradient opacity**, cho nền hiện nhẹ qua. Tránh hộp trắng đục 100%, mảng hồng phủ quá lớn, viền và bóng nặng. Tổng thể sáng, sạch, có chiều sâu, không xám lì hoặc hồng rực.
- Dùng token tập trung trong `src/design-tokens.css`: wine `#2D1420`, rose `#AE245E`, blush `#F1E4E8`, ivory `#F6F5F2`, white `#FFFFFF`, graphite `#242326`, chữ phụ `#686570`, border `#E3E0E2`; success `#287457`, warning `#996B24`, danger `#AB3945`. Không thêm màu tùy tiện. Wine dùng chọn lọc; rose cho hành động/chọn; màu trạng thái phải có ý nghĩa thật.

## 3. Chữ và controls

- Be Vietnam Pro/Inter, hỗ trợ tiếng Việt; heading 30–36px, section 20–24px, body 14–16px, metadata 12–14px; số tài chính dùng tabular numerals. Không in đậm mọi thứ hoặc viết hoa tràn lan.
- Chữ ngắn, đủ ý chính; bỏ giải thích lặp và cặp tiêu đề đen lớn + mô tả xám nhỏ không cần thiết. Đóng dialog/drawer dùng **X**, có accessible name.
- CTA cần dễ thấy, có thể dùng rose gradient opacity nhẹ để nổi khỏi nền. Không biến hành động chính thành chữ nhỏ giống link; tránh nhiều nút full-width xếp dọc. Link nội dung vẫn được dùng khi thật sự là điều hướng phụ.
- Controls có viền chính xác, focus rõ, bóng nhẹ; bo góc nút/input 4–6px, panel 4–8px, feature surface tối đa 10px. Không pill tràn lan hoặc controls giống HTML mặc định.
- Ít icon: chỉ chức năng rõ ràng; không sparkle, shield trang trí, robot/brain, icon cho mọi heading hay icon trong vòng tròn màu.

## 4. Tương tác và khả năng tiếp cận

- Mọi accordion dùng chevron **mảnh bên phải**, xoay 180° khi mở; không tam giác native. Mở/đóng mượt 220–280ms ease-in-out, hover rose nhẹ; ưu tiên layout mở, separator mảnh, nền bán trong suốt khi cần hộp.
- Motion thống nhất, phản ánh trạng thái thật: micro 120–180ms, component 180–250ms, dialog/drawer 220–320ms, page 250–400ms, kết quả 350–550ms. Không fake progress, trì hoãn giả, bounce/parallax quá đà hay scroll hijacking; giữ cuộn trình duyệt tự nhiên, hỗ trợ `prefers-reduced-motion`.
- Chức năng quan trọng phải nhìn thấy, lựa chọn hữu ích cốt lõi bật sẵn khi an toàn, không giấu trong “công cụ kiểm thử”. Giải thích chỗ khó ngay tại ngữ cảnh; dùng **i khoanh tròn** mở popover khi hover, focus hoặc click, có nội dung cụ thể và dùng được bằng bàn phím.
- Kiểm tra 390×844 và 1440×900: không tràn ngang, vùng bấm ≥44px, focus/label/contrast rõ. Popover không bị cắt bởi container.

## 5. Những màn hình phải giữ đúng

- Vai **Người dùng / Quản trị viên**: ô đang chọn nền rose đậm, chữ trắng; chỉ hiện tab chức năng của vai đang xem. User có ba tab: Ví thử nghiệm, **Lịch sử giao dịch là tab riêng**, Kiểm tra tin nhắn. **Judge mode LUÔN BẬT, là nhãn chế độ riêng trên desktop/mobile, không có công tắc on/off và tuyệt đối không đặt ngang cấp thành tab thứ tư. Tab Ví thử nghiệm mở /judge với thư viện tình huống.** Admin: Tổng quan, Hồ sơ, Luật phòng vệ. Không tự đổi luồng auth hoặc `/demo`.
- **Judge mode** phải nổi bật và chỉ cách dùng ngay: tình huống mô phỏng, kéo thả hoặc “Chèn vào ví”. Thư viện artifact có tên/loại/nội dung CK/ảnh chat nếu có; chia hai vùng rõ: đã có trong kho (known/hợp lệ), tình huống mới (novel/báo sau giao dịch). Không hiện đáp án; giảm độ phủ hồng bên phải.
- **Ví** giữ hình điện thoại và chiều cao ổn định từ loading đến có dữ liệu, không co rồi giãn. Thao tác tài chính dễ hiểu, can thiệp bảo vệ rõ. Luồng báo sau giao dịch: lịch sử → chọn giao dịch → báo cáo/bằng chứng → hồ sơ FraudOps.
- **Dashboard quản trị**: chữ đủ lớn, tương phản rõ; ưu tiên hồ sơ cần chuyên viên xử lý, ba số chính dễ đọc. Gom trạng thái/lượt chạy phụ vào phần mở rộng; không trải nhiều dòng chữ nhỏ, mờ và trùng thông tin.
- **FraudOps** tập trung quyết định: báo cáo → nhận định AI → luật đề xuất → kiểm thử/so sánh → sửa/retest → duyệt. Kết quả giảm khớp nhầm và giữ phát hiện biến thể là điểm nhấn; đọc số thật từ state, không hardcode 1→0 hoặc 6/6. Bằng chứng/metadata/lịch sử thứ yếu mở theo nhu cầu; giữ đầy đủ phương án sửa, hạn luật và audit.
- So sánh trước/sau phải dễ hiểu, chỉ từ giao dịch và luật đã duyệt thực tế. Không đổi nhãn hai lớp chấm điểm thành “trước/sau học thêm”, không bịa ảnh hưởng tài chính. Phân biệt AI, tính toán xác định và quyết định con người.
- Dữ liệu mẫu/trace mô phỏng có chip **“Mô phỏng”**; không spinner tác tử cho seed có `run:null`. Dashboard phân biệt dữ liệu thật và minh họa. Duyệt mặc định ASK_ONLY; apply_fix bật khi có phương án; giữ khóa an toàn, hiện nguyên `message_vi` lỗi 409 cạnh nút. Chỉ gửi hồ sơ khi consent đang được chọn; kênh hỗ trợ chỉ từ API, không tự thêm hotline/link hay thương hiệu MoMo.

## 6. Cách làm việc

- Dùng Taste Skill cho thẩm mỹ, UI/UX Pro Max cho hệ thống/usability, Superpowers cho quy trình khi phù hợp; preferences trên được ưu tiên. Sửa trực tiếp phiên bản hiện tại, không mở lại vòng chọn concept.
- Ưu tiên kết quả nhìn thấy được và tốc độ: thay đổi đúng phạm vi, review browser các trạng thái liên quan, build/typecheck và kiểm tra hành vi cần thiết. Không kéo dài bằng báo cáo/checklist/polish ngoài yêu cầu. Không tích lũy ảnh review cũ dung lượng lớn.
- Không tự đổi business logic, hợp đồng API, quyền hay chức năng để làm đẹp. Không tự push/merge/deploy nếu chưa được yêu cầu trong tác vụ đang làm; tuân thủ phân quyền và quy trình Git ở AGENTS.md gốc.
