# Weekly Planner 2.0

Lịch tuần cá nhân bằng tiếng Việt, dùng Next.js và Notion. Mốc ngày theo giờ Việt Nam, tuần bắt đầu từ thứ Hai.

## Chạy bản mẫu

Cần Node.js 22.12 trở lên và npm.

```sh
npm ci
npm run build
npm run demo
```

Mở [localhost:3000](http://localhost:3000). Bản **Demo** có lịch mẫu, lịch sử 28 ngày, tâm trạng và dự án. Máy chủ giữ dữ liệu trong bộ nhớ, dùng chung giữa các trình duyệt truy cập cùng máy chủ. Khởi động lại sẽ đặt lại dữ liệu. Demo không gọi Notion hay Claude. Vào **Hỏi AI** để chạy lệnh mẫu hoặc **Hỏi AI → Dự án** để quản lý nhãn. Demo chỉ nhận các mẫu câu này và dùng chung phần kiểm tra, lưu thay đổi với bản kết nối Claude.

- `Thêm việc Làm poster cho cậu Tuân, dự án Sao Mai` tạo việc Part-time kèm nhãn dự án vào ngày đang xem.
- `Gắn Gửi storyboard cho khách vào dự án Sao Mai` giữ nhãn Mây đã có và gắn thêm nhãn Sao Mai.
- `Tạo dự án Sao Mai` thêm một lựa chọn cho các việc sau.

## Xếp lịch

- Chọn ngày, bấm **+** để thêm việc. Bấm tên việc, nhãn, vùng trống trên thẻ hoặc ô chọn để đánh dấu xong hay mở lại. Bấm **…** để chỉnh sửa. Việc chưa có ngày nằm trong mục riêng khi xem hôm nay.
- Chế độ **Ưu tiên** xếp trong từng buổi. Việc đã ghim lên trước. Trong từng nhóm, thứ tự là Khẩn và Quan trọng → Khẩn → Quan trọng → còn lại. Khi ngang nhau, thứ tự kéo tay được giữ lại.
- Sọc nền đỏ đánh dấu việc **Khẩn**, vàng cho việc **Quan trọng**, cam khi có cả hai. Sọc chỉ chuyển động một lần khi tương tác với thẻ và mờ đi khi việc đã xong để giữ màu loại việc.
- Kéo tay nắm bên trái để đổi thứ tự hoặc chuyển buổi. Dùng phím lên/xuống để xếp trong nhóm, trái/phải để chuyển buổi. **Thủ công** cho phép kéo tự do. **Loại việc** và **Ưu tiên** giữ nguyên nhóm của việc khi kéo.
- Nút bảng kẹp mở **Lập kế hoạch ngày**. Bạn có thể thử nhiều thay đổi rồi lưu cùng lúc hoặc đóng để hủy.
- Từ 1.100 px, lịch ngày có bốn cột. Có thể kéo việc vào phần thân của cột **Đã xong**. Trên màn hình nhỏ, nhóm này nằm cuối danh sách. Mỗi buổi có số việc đã xong, tổng số và tỉ lệ hoàn thành. Việc đã xong giữ màu theo loại.
- Khi tích xong, ứng dụng lưu ngay và giữ thẻ tại chỗ 0,56 giây để bạn thấy dấu tích trước khi chuyển. Bấm **Hoàn tác** trong thông báo 10 giây hoặc nút mũi tên bên cạnh phần sắp xếp. Nút này nhớ tối đa 5 việc vừa đổi trạng thái trong phiên, hiển thị thao tác gần nhất cho ngày đang xem.
- Trên điện thoại, **Giao diện** và **Hỏi AI** nằm ở thanh dưới, luôn dùng được khi cuộn danh sách. Nút bảng màu cho phép đổi giữa Cozy, Cutie, Electric Blue, Star Cosmic, Koi Pond, Lunar Arcade, Sacred và Nature. Minh họa SVG chuyển động một lần khi hiện lên. Nút đổi độ bo góc và sắc độ khi bấm. Âm thanh thay đổi theo giao diện và thao tác, rê chuột luôn im lặng. Sticker ghim phụ thuộc cả loại việc và giao diện. Nút loa chuyển các mức âm lượng và tắt tiếng. Ứng dụng tôn trọng tùy chọn giảm chuyển động của hệ điều hành.

## Điểm và thống kê

Chỉ tính việc đã xong theo **ngày lên lịch**. Việc thiếu ngày hoặc có ngày trong tương lai chưa được tính. Việc được mở lại sẽ trừ điểm tương ứng. Biểu đồ **Đã xong** để trống khi chưa có việc hoàn thành.

| Loại việc | Điểm cơ bản |
| --- | ---: |
| Công việc, Part-time, Gia đình | 8 |
| Sức khỏe | 7 |
| Việc nhà, chưa phân loại | 6 |
| Giải trí, Du lịch | 5 |

Quan trọng cộng 8 điểm, Khẩn cộng 5 điểm. Nếu có cả hai, chỉ cộng 8 điểm. Ghim không thêm điểm. Sức khỏe có dòng riêng. Gia đình, Giải trí, Du lịch và việc chưa phân loại gộp trong Chăm sóc. Nhãn Personal và Parttime cũ hiển thị và tính điểm như Part-time. Tên nhãn trong Notion chỉ thay đổi khi bạn sửa loại việc.

- Chọn **Tuần**, **Tháng** hoặc **Năm**. Rê chuột, chạm, vuốt ngang hoặc dùng phím mũi tên để đọc từng cột. Chọn một tháng trong biểu đồ năm để xem chi tiết.
- Trung bình kỳ tính từ ngày có việc đầu tiên, bao gồm ngày nghỉ, đến hết hôm nay trong phạm vi kỳ. Cột trên trung bình có màu đậm hơn. Tâm trạng chỉ lấy trung bình những ngày đã ghi.
- Sao vàng và nhận xét theo ngày so với tối đa 28 ngày trước đó, không tính chính ngày đang xem. Riêng ngày đầu tiên, khi có thêm ngày ghi nhận trong 7 ngày đầu, lấy trung bình từ ngày đầu đến ngày ghi nhận cuối cùng trong 7 ngày đó để xét sao. Không có dữ liệu so sánh thì chưa có sao.
- Bạn nhận sao khi vượt trung bình ít nhất 20 điểm và đạt ít nhất 150% mức trung bình hoặc 300 điểm. Vượt trung bình từ 50 điểm cũng nhận sao. Chẳng hạn, 308 điểm so với 280 được sao, còn 308 so với 305 thì chưa.
- Ở chế độ năm, sao trên cột so sánh điểm trung bình mỗi ngày của tháng với điểm trung bình mỗi ngày của cả năm. Sao bên cạnh điểm hôm nay vẫn dùng mức trung bình của những ngày trước.

## Kết nối Notion và AI

Đây là ứng dụng cá nhân, chưa có đăng nhập tích hợp. Bảo vệ cả giao diện và các đường dẫn `/api/*` bằng kiểm soát truy cập của máy chủ trước khi dùng dữ liệu thật. Ví dụ, bật Vercel Authentication cho cả bản thử và bản chính. Dữ liệu lịch được lưu đệm trên thiết bị.

1. Sao chép `.env.example` thành `.env.local`. Đặt `NOTION_API_KEY`, `NOTION_TASKS_DB_ID` và `NOTION_MOOD_DB_ID`. Nếu bỏ trống ID, ứng dụng dùng ID cũ của planner. Dùng các cơ sở dữ liệu riêng cho môi trường thử nghiệm.
2. Chia sẻ hai cơ sở dữ liệu với Notion integration có quyền đọc, thêm và cập nhật. Việc bổ sung cột và quản lý nhãn Project cần quyền sửa cấu trúc. API dùng phiên bản `2022-06-28`.
3. Nếu cần trợ lý, đặt `ANTHROPIC_API_KEY` và tùy chọn `AI_MODEL` (mặc định `claude-sonnet-4-6`). Giữ khóa trên máy chủ, không đặt tiền tố `NEXT_PUBLIC_`.
4. Kiểm tra ID trước khi chạy lệnh thiết lập. Lệnh chỉ thêm cột lập kế hoạch còn thiếu, dừng nếu kiểu cột sai. Khi biến môi trường đã được cấp trực tiếp, dùng `npm run setup:notion`.

```sh
node --env-file=.env.local scripts/setup-notion.mjs
npm run dev
```

| Cơ sở dữ liệu | Cột cần có |
| --- | --- |
| Công việc | Task (title), Done (checkbox), Due Date (date), Buổi và Task Type (select), Priority và Project (multi-select) |
| Cột được thiết lập tự động | Plan (select), Plan Order (number), Client Request ID (rich text) |
| Tâm trạng | Day (title, YYYY-MM-DD), Date (date), Mood Score (number), Mood (select) |

**Hỏi AI** gửi nội dung trò chuyện, các việc liên quan, tên dự án và thống kê tóm tắt cho Anthropic. Trợ lý lưu ngay các lệnh rõ ràng, kể cả khi bạn thêm hoặc sửa nhiều việc cùng lúc. Mở chi tiết từng việc hoặc bấm **Hoàn tác** để hoàn tác các thay đổi vừa lưu, giữ nguyên những việc đã được sửa tiếp. Nếu lưu lỗi một phần, bấm **Thử lưu lại** cho phần lỗi. Câu hỏi và yêu cầu gợi ý chỉ nhận câu trả lời. Khi thông tin chưa rõ, trợ lý hỏi lại. Trợ lý không có lệnh xóa việc. Khi thiếu khóa AI, bạn vẫn có thể quản lý dự án thủ công.

Trợ lý mặc định xếp việc làm cho cậu Tuân vào Part-time trừ khi bạn chỉ định loại khác. Với một việc đã phân loại, trợ lý giữ loại hiện tại khi bạn chỉ sửa thông tin khác. Khi bạn ghi rõ tên một dự án mới, trợ lý tạo nhãn trước khi lưu công việc. Bấm **Xem chi tiết** để kiểm tra các nhãn đã chọn. Hoàn tác một việc không xóa nhãn dùng chung.

Đổi tên dự án tác động đến nhãn `Project` trên toàn bộ cơ sở dữ liệu, kể cả việc đã xong. Xác nhận sau khi xem số việc bị ảnh hưởng. Ứng dụng chuyển từng nhóm tối đa 10 việc, giữ các nhãn khác và kiểm tra lại trước khi bỏ lựa chọn cũ. Nếu gián đoạn, vào lại **Hỏi AI** trên cùng trình duyệt để tiếp tục. Tránh sửa cấu trúc Project đồng thời từ nhiều nơi.

## Đồng bộ và nâng cấp

Ứng dụng tải danh sách khi mở, đọc thay đổi mỗi 15 giây khi đang xem và có mạng. Lấy lại toàn bộ khi quay lại cửa sổ, có mạng trở lại, làm mới hoặc sau 5 phút. Bấm **Lưu thay đổi** để đóng hộp thoại và cập nhật thẻ ngay. Ứng dụng gửi lần lượt các thay đổi của cùng một việc và có thể lưu song song các việc khác nhau. Nếu lưu lỗi, chọn **Thử lưu lại** hoặc **Mở bản nháp** để kiểm tra phần chỉnh sửa. Nếu một trường đã thay đổi trên thiết bị khác, hãy xem lại bản nháp trước khi lưu hoặc chọn **Dùng bản hiện tại**. Bản nháp lỗi chỉ được giữ trong tab hiện tại. Hãy xử lý thông báo trước khi tải lại trang. Kế hoạch được ghi theo nhóm tối đa 25 việc. Khi mở lịch hoặc qua nửa đêm, việc quá hạn chưa xong tự chuyển sang hôm nay.

Bản 2.0 đọc bộ nhớ đệm `dat-planner-v2` và lưu ở `dat-planner-v3`. Mục Goal, hít đất và các API liên quan đã được gỡ. Dữ liệu và quan hệ cũ trong Notion vẫn được giữ nguyên. Không cần dọn dữ liệu để nâng cấp hoặc quay về phiên bản trước.

## Kiểm thử

```sh
npm test
npm run build
npx playwright install chrome
npm run test:e2e
```

Có thể dùng Chromium đã cài với `PLAYWRIGHT_CHROMIUM=/usr/bin/chromium npm run test:e2e`. Kiểm thử API mô phỏng Notion và Claude. Playwright kiểm tra bản build bằng dữ liệu giả trên máy tính và điện thoại. Trước khi phát hành, kiểm tra thêm với cơ sở dữ liệu thử được cấp quyền thật, đặc biệt là đổi tên Project, đồng bộ hai thiết bị và hoàn tác thao tác AI.
