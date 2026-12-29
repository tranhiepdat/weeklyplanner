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
- Khi nhấn nút, một mảng màu đặc lan từ điểm chạm đến khi phủ kín nút. Khi chọn ngày, mảng màu trượt theo hướng chuyển và số ngày nổi lên. Khi đổi tuần, các số lần lượt hiện ra. Bạn có thể chọn tiếp ngay trong lúc chuyển động. Bật **Giảm chuyển động** trên thiết bị để tắt hiệu ứng của lịch, nút và tin nhắn.
- Giữ chuột trái rồi kéo ngang phần tên, nhãn hoặc ô chọn trên thẻ. Trên điện thoại, vuốt ngang tên hoặc nhãn. Kéo trái để dời về **hôm trước**, kéo phải để dời sang **hôm sau**. Thả khi nền đổi màu để lưu, kéo về chỗ cũ hoặc nhấn **Esc** để hủy khi dùng chuột. Bạn cũng có thể bấm **…**, dùng hai mũi tên cạnh ô ngày rồi lưu. Việc chưa có ngày lấy hôm nay làm mốc. Buổi, ghim, dự án và trạng thái hoàn thành được giữ nguyên.
- Bấm **Làm mới** cạnh bộ sắp xếp để lấy công việc mới từ Notion. Trên điện thoại, nút có biểu tượng hai mũi tên xoay tròn. Bạn vẫn ở ngày và chế độ đang xem. Dấu tích báo đã tải xong.
- Bấm thùng rác trên thẻ để xóa ngay. Bấm **Hoàn tác** trong thông báo hoặc dùng **Ctrl+Z** / **⌘Z** để khôi phục đúng trang Notion cùng dự án, ghim và trạng thái.
- Sau khi vuốt dời ngày, bấm **Xem** để mở ngày mới hoặc **Hoàn tác** để đưa việc về ngày cũ. Bạn có thể hoàn tác ở cả ngày đi và ngày đến.
- Chế độ sắp xếp áp dụng riêng trong từng buổi, cả với cột **Đã xong** và ngày cũ. **Loại việc** gom việc cùng loại, kể cả việc Part-time từng mang tên Personal. **Thủ công** dùng thứ tự đã kéo. Với **Ưu tiên**, việc ghim lên trước và được nhóm theo loại. Khi có nhiều loại việc ghim trong một buổi, mỗi nhóm có tên và số việc. Trong từng nhóm ghim và phần chưa ghim, thứ tự là Khẩn và Quan trọng → Khẩn → Quan trọng → còn lại. Khi ngang nhau, thứ tự kéo tay được giữ lại.
- Màu nền thẻ cho biết loại việc và giữ nguyên khi chuyển buổi. Nền đậm dần từ việc thường đến **Khẩn**, **Quan trọng**, rồi **Khẩn và Quan trọng**. Mỗi giao diện có bảng màu riêng cho nền, nhãn và họa tiết ưu tiên. Khi việc đã xong, màu loại việc phủ toàn thẻ và họa tiết mờ đi.
- Sao bốn cánh ở góc trên bên phải đánh dấu thẻ ghim. Thông thường, phía tên việc giữ màu loại việc, phía ghim chuyển sang màu ưu tiên. Nếu có cả hai nhãn, màu **Khẩn** ở góc trên và **Quan trọng** ở góc dưới. Riêng **Cosmic** dùng chữ serif, nút và nét vẽ trắng trên nền sao. Các khung vuông và thẻ đều trong mờ. Thẻ ưu tiên chuyển từ màu loại việc sang đen và thẻ ghim có viền trắng mảnh. Tắt **Chuyển động nền** hoặc bật **Giảm chuyển động** để giữ nền chuyển sắc và sao đứng yên.
- Kéo tay nắm bên trái để đổi thứ tự hoặc chuyển buổi. Dùng phím lên/xuống để xếp trong nhóm, trái/phải để chuyển buổi. **Thủ công** cho phép kéo tự do. **Loại việc** và **Ưu tiên** giữ nguyên nhóm của việc khi kéo.
- Nút bảng kẹp mở **Lập kế hoạch ngày**. Bạn có thể thử nhiều thay đổi rồi lưu cùng lúc hoặc đóng để hủy.
- Từ 1.100 px, lịch ngày có bốn cột. Có thể kéo việc vào phần thân của cột **Đã xong**. Khi xem ngày đã qua, các buổi trống thu lại thành nút thêm việc. **Đã xong** dùng khoảng trống để hiển thị song song tối đa ba buổi. Trên màn hình nhỏ, các buổi xếp dọc dưới phần việc còn lại. Mỗi buổi có số việc đã xong, tổng số và tỉ lệ hoàn thành. Việc đã xong giữ màu theo loại.
- Khi tích xong, ứng dụng lưu ngay và giữ thẻ tại chỗ 0,74 giây. Dấu tích, vệt màu và huy hiệu xuất hiện lần lượt trước khi thẻ chuyển xuống dưới. Bật giảm chuyển động của hệ điều hành để chuyển thẻ ngay.
- Bấm **Hoàn tác** trong thông báo 10 giây, dùng mũi tên cạnh bộ sắp xếp hoặc nhấn **Ctrl+Z** / **⌘Z** ngoài khung nhập liệu. Bạn có thể hoàn tác nhiều lần các thao tác tích xong, mở lại, ghim, bỏ ghim, kéo đổi thứ tự, chuyển buổi, vuốt dời ngày và xóa nhanh trên bảng. Lịch sử giữ tối đa 30 thao tác trong phiên. Mỗi lần hoàn tác áp dụng cho thay đổi gần nhất còn hợp lệ ở ngày đang xem.
- Trong **Giao diện**, tắt **Chuyển động nền** để giữ tranh, nền và biểu tượng ưu tiên đứng yên. Tuỳ chọn được lưu trên thiết bị. Chế độ Giảm chuyển động của hệ điều hành luôn được ưu tiên.
- Trong **Cosmic**, các vòng chia độ và hành tinh xoay quanh sao trắng. Một ngôi sao chạy dọc viền việc ghim, khẩn hoặc quan trọng. Hiệu ứng dừng khi kéo thả, tích xong hoặc khi thẻ ra xa màn hình. Nhấn nút loa cạnh tên giao diện để nghe thử âm thanh riêng của từng chủ đề.
- Chạm vào tranh cạnh câu Kinh Thánh để mở **Thư gửi ngày mai**. Dùng các nút mũi tên hoặc phím ← → để xem các bưu thiếp trong cùng bộ sưu tập. Chỉ khi bấm **Dùng** thì giao diện mới đổi.
- Trên điện thoại, **Giao diện** và **Hỏi AI** nằm ở thanh dưới. Có 13 giao diện. **Bộ sưu tập mới** gồm Forest Walk (mặc định), Still Water, Lime, Blue Mist, Peach và Cosmic. **Tranh minh họa** gồm Apple Picnic, Apple Web, Meadow và Ribbon. **Giao diện trước đây** gồm Cutie, Sacred và Nature. Khi mở ứng dụng, tùy chọn Cozy chuyển sang Apple Picnic, còn Aura, Orbit FM và Skyline chuyển sang Cosmic. Các giao diện đang dùng khác được giữ nguyên.
- Trong Forest Walk, vị trí chú chim cho biết tỷ lệ việc đã xong trong ngày. Số cạnh trái tim là điểm dự kiến, chỉ cộng khi đã hoàn thành việc có ngày từ hôm nay trở về trước. Dùng biểu tượng loại việc ở bên trái để kéo. Ở Blue Mist, kéo khuôn mặt bên phải thẻ. Ở Lime, lịch có tiến độ riêng cho từng ngày. Dấu tích hiện khi ngày có việc và đã xong tất cả.
- Trong Cosmic, bạn có thể ghi tâm trạng ở cuối danh sách trên điện thoại. **Thống kê** hiển thị tỷ lệ từng cảm xúc trong 7 ngày kết thúc ở ngày đang chọn. Mẫu số là số ngày có ghi tâm trạng.
- Trong **Giao diện → Nghe thử**, chọn **Nhấn nút**, **Chọn ngày**, **Lưu thay đổi** hoặc **Hoàn thành việc**, rồi bấm loa cạnh từng giao diện để so sánh. Giao diện đang dùng và lịch vẫn giữ nguyên. Bấm loa ở đầu trang để đổi âm lượng hoặc tắt mọi âm thanh. Rê chuột không phát âm thanh.
- Âm thanh được tạo trên thiết bị. Sacred dùng tiếng gỗ và marimba, Nature dùng tiếng gỗ với giai điệu ocarina, Cutie dùng tiếng chuông nhẹ. Các giao diện mới có cao độ, nhịp và âm sắc riêng. Khi bấm liên tiếp, âm trước dịu dần. Hoàn tác sẽ ngắt các nốt chưa phát.

## Điểm và thống kê

Chỉ tính việc đã xong theo **ngày lên lịch**. Việc thiếu ngày hoặc có ngày trong tương lai chưa được tính. Việc được mở lại sẽ trừ điểm tương ứng. Biểu đồ **Đã xong** để trống khi chưa có việc hoàn thành.

| Loại việc | Điểm cơ bản |
| --- | ---: |
| Công việc, Part-time, FREELANCE, Gia đình | 8 |
| Sức khỏe | 7 |
| Việc nhà, chưa phân loại | 6 |
| Giải trí, Du lịch | 5 |

Quan trọng cộng 8 điểm, Khẩn cộng 5 điểm. Nếu có cả hai, chỉ cộng 8 điểm. Ghim không thêm điểm. FREELANCE có màu xanh ngọc và dòng điểm riêng, tách khỏi Công việc và Part-time. Sức khỏe có dòng riêng. Gia đình, Giải trí, Du lịch và việc chưa phân loại gộp trong Chăm sóc. Nhãn Personal và Parttime cũ hiển thị và tính điểm như Part-time. Tên nhãn trong Notion chỉ thay đổi khi bạn sửa loại việc.

- Chọn **Tuần**, **Tháng** hoặc **Năm**. Rê chuột, chạm, vuốt ngang hoặc dùng phím mũi tên để đọc từng cột. Chọn một tháng trong biểu đồ năm để xem chi tiết.
- Trung bình kỳ tính từ ngày có việc đầu tiên đến hết hôm nay trong kỳ, kể cả ngày nghỉ. Tâm trạng chỉ lấy trung bình những ngày đã ghi.
- **Bình thường** là khoảng điểm cá nhân. Với mỗi ngày, ứng dụng lấy các ngày có điểm trong 28 ngày trước đó. Khi đã có ít nhất 7 ngày có điểm, dải bình thường bằng trung bình cộng trừ độ lệch tuyệt đối trung bình, với biên tối thiểu 5 điểm mỗi phía và cận dưới từ 0. Nhận xét cho biết điểm thấp hơn, trong khoảng hay cao hơn bình thường. Ngày trống hoặc tương lai không được xếp mức.
- Trong chế độ năm, mỗi cột là trung bình của các ngày có điểm trong tháng. Dải so sánh dùng 28 ngày trước đầu tháng, và tháng cần ít nhất 7 ngày có điểm để được xếp mức. Cách hiển thị lấy cảm hứng từ [Vitals của Apple](https://support.apple.com/en-us/120142). Công thức trên được thiết kế riêng cho điểm công việc.
- Cột vượt dải được tô đậm. Khi chưa đủ dữ liệu, màu đậm cho biết ngày vượt trung bình kỳ. Để nhận sao, bạn cần vượt cả dải nếu đã có, đồng thời hơn trung bình ít nhất 20 điểm và đạt ít nhất 150% trung bình hoặc 300 điểm. Hơn trung bình từ 50 điểm cũng đủ nếu đã vượt dải.
- Sao ngày so với trung bình các ngày có điểm trong 28 ngày trước đó. Riêng ngày đầu tiên, khi có thêm ngày ghi điểm trong 7 ngày đầu, lấy trung bình các ngày có điểm trong tuần đầu để xét sao. Sao tháng so với trung bình ngày của năm, kể cả ngày nghỉ, và cần ít nhất hai ngày có điểm trong tháng.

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

**Hỏi AI** gửi nội dung trò chuyện, các việc liên quan, tên dự án và thống kê tóm tắt cho Anthropic. Trong lúc chờ, ba vạch chuyển động bên cạnh trạng thái xử lý. Khi có câu trả lời, bạn đọc được ngay từ dòng đầu. Chỉ tin nhắn mới và các nút đi kèm có hiệu ứng xuất hiện.

Trợ lý lưu ngay các lệnh rõ ràng, kể cả khi bạn thêm hoặc sửa nhiều việc cùng lúc. Mở chi tiết từng việc hoặc bấm **Hoàn tác** để hoàn tác các thay đổi vừa lưu, giữ nguyên những việc đã được sửa tiếp. Nếu lưu lỗi một phần, bấm **Thử lưu lại** cho phần lỗi. Câu hỏi và yêu cầu gợi ý chỉ nhận câu trả lời. Khi thông tin chưa rõ, trợ lý hỏi lại. Trợ lý không có lệnh xóa việc. Khi thiếu khóa AI, bạn vẫn có thể quản lý dự án thủ công.

Sau khi lưu một việc, bạn có thể nhắn tiếp “tối mai nha”, “quan trọng nhé” hoặc “đổi thành FREELANCE” mà không phải gõ lại tên. Nếu có nhiều việc phù hợp, trả lời bằng số trong danh sách, ví dụ “#2”. Ứng dụng giữ ngữ cảnh gần nhất trong bộ nhớ của tab khi bạn đóng rồi mở lại chat hoặc xem chi tiết việc. Chuyển ngày hoặc tải lại trang sẽ xóa ngữ cảnh này.

Trợ lý mặc định xếp việc làm cho cậu Tuân vào Part-time trừ khi bạn chỉ định loại khác. Với một việc đã phân loại, trợ lý giữ loại hiện tại khi bạn chỉ sửa thông tin khác. Khi bạn ghi rõ tên một dự án mới, trợ lý tạo nhãn trước khi lưu công việc. Bấm **Xem chi tiết** để kiểm tra các nhãn đã chọn. Hoàn tác một việc không xóa nhãn dùng chung.

Đổi tên dự án tác động đến nhãn `Project` trên toàn bộ cơ sở dữ liệu, kể cả việc đã xong. Xác nhận sau khi xem số việc bị ảnh hưởng. Ứng dụng chuyển từng nhóm tối đa 10 việc, giữ các nhãn khác và kiểm tra lại trước khi bỏ lựa chọn cũ. Nếu gián đoạn, vào lại **Hỏi AI** trên cùng trình duyệt để tiếp tục. Tránh sửa cấu trúc Project đồng thời từ nhiều nơi.

## Đồng bộ và nâng cấp

Ứng dụng tải danh sách khi mở, đọc thay đổi mỗi 15 giây khi đang xem và có mạng. Lấy lại toàn bộ khi quay lại cửa sổ, có mạng trở lại, làm mới hoặc sau 5 phút. Bấm **Lưu thay đổi** để đóng hộp thoại và cập nhật thẻ ngay. Ứng dụng gửi lần lượt các thay đổi của cùng một việc và có thể lưu song song các việc khác nhau. Nếu lưu lỗi, chọn **Thử lưu lại** hoặc **Mở bản nháp** để kiểm tra phần chỉnh sửa. Nếu một trường đã thay đổi trên thiết bị khác, hãy xem lại bản nháp trước khi lưu hoặc chọn **Dùng bản hiện tại**. Bản nháp lỗi chỉ được giữ trong tab hiện tại. Hãy xử lý thông báo trước khi tải lại trang. Kế hoạch được ghi theo nhóm tối đa 25 việc. Khi mở lịch hoặc qua nửa đêm, việc quá hạn chưa xong tự chuyển sang hôm nay. Việc quá hạn được sửa trong ngày vẫn giữ lịch bạn chọn đến nửa đêm theo giờ Việt Nam, kể cả khi bạn tải lại trang.

Bản 2.0 đọc bộ nhớ đệm `dat-planner-v2` và lưu ở `dat-planner-v3`. Mục Goal, hít đất và các API liên quan đã được gỡ. Dữ liệu và quan hệ cũ trong Notion vẫn được giữ nguyên. Không cần dọn dữ liệu để nâng cấp hoặc quay về phiên bản trước.

## Kiểm thử

```sh
npm test
npm run build
npx playwright install chrome
npm run test:e2e
```

Có thể dùng Chromium đã cài với `PLAYWRIGHT_CHROMIUM=/usr/bin/chromium npm run test:e2e`. Kiểm thử API mô phỏng Notion và Claude. Playwright kiểm tra bản build bằng dữ liệu giả trên máy tính và điện thoại. Trước khi phát hành, kiểm tra thêm với cơ sở dữ liệu thử được cấp quyền thật, đặc biệt là đổi tên Project, đồng bộ hai thiết bị và hoàn tác thao tác AI.
