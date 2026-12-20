# Sổ Ao – Website hỗ trợ hộ nuôi thủy sản quy mô nhỏ ở ĐBSCL

Đồ án cơ sở ngành: thiết kế website giúp hộ nuôi thủy sản quy mô nhỏ tra cứu kỹ thuật, ghi nhật ký, theo dõi chi phí, giá và cảnh báo dịch bệnh. Ưu tiên điện thoại (mobile-first).

> Tác giả: _(Lê Gia Khánh, 110124093, Thạch Kọng Saoane)_

## Cấu trúc thư mục

```
so-ao/
├── index.html          Trang chủ, Cẩm nang kỹ thuật, Cảnh báo dịch bệnh
├── html/
│   ├── dang-nhap.html  Đăng nhập, đăng ký
│   ├── ao-nuoi.html    Quản lý ao nuôi
│   ├── nhat-ky.html    Nhật ký nuôi (kèm biểu đồ)
│   ├── chi-phi.html    Quản lý chi phí
│   └── gia.html        Giá thị trường
├── css/
│   └── style.css       Giao diện, màu sắc, chế độ sáng/tối
├── js/
│   └── script.js       Toàn bộ chức năng
├── firestore.rules     Luật bảo vệ dữ liệu, dán vào Firebase
├── prices.json         Bảng giá chung (cán bộ cập nhật)
├── alerts.json         Cảnh báo dịch bệnh (cán bộ cập nhật)
├── progress-report/    Báo cáo tiến độ
├── thesis/             Tài liệu đồ án
│   ├── doc/            Báo cáo dạng Word
│   ├── pdf/            Báo cáo dạng PDF
│   ├── html/           Báo cáo dạng web, mở bằng trình duyệt
│   ├── abs/            Slide trình bày, poster
│   └── refs/           Danh mục tài liệu tham khảo
└── README.md
```

Các trang dùng chung một `script.js` và một `style.css`. Trang nào được mở thì `script.js` đọc thuộc tính `data-page` ở thẻ `<body>` để vẽ đúng nội dung. Tài khoản và dữ liệu người dùng lưu trên Firebase nên đăng nhập máy nào cũng thấy.

## Kết nối Firebase

Phải làm phần này một lần thì mới đăng ký, đăng nhập được. Gói miễn phí (Spark) là đủ, không cần thẻ ngân hàng.

1. Vào <https://console.firebase.google.com>, đăng nhập bằng tài khoản Google, bấm tạo dự án (Create a project), đặt tên ví dụ `so-ao`. Google Analytics có thể tắt.
2. Trong dự án, mở **Authentication** → **Get started** → **Sign-in method** → chọn **Email/Password** → bật (Enable) → **Save**.
3. Mở **Firestore Database** → **Create database** → giữ tên cơ sở dữ liệu là `(default)`, chọn vị trí `asia-southeast1` (Singapore) → chọn **Production mode** → **Create**.
4. Trong Firestore, mở thẻ **Rules**, xóa hết nội dung cũ, dán toàn bộ nội dung file `firestore.rules` → **Publish**.
5. Bấm bánh răng → **Project settings** → kéo xuống **Your apps** → bấm biểu tượng web `</>` → đặt tên → **Register app**. Trang hiện ra đoạn `firebaseConfig`.
6. Mở `js/script.js`, tìm `FIREBASE_CONFIG` ở gần đầu file, chép các giá trị `apiKey`, `authDomain`, `projectId`, `appId` vào đó rồi lưu.

Các giá trị trong `FIREBASE_CONFIG` không phải mật khẩu, để trong code của website là bình thường. Dữ liệu được bảo vệ bằng luật ở bước 4: mỗi người chỉ đọc, ghi được dữ liệu của mình. Vì vậy không được bỏ qua bước 4 và không dùng chế độ Test mode.

Tên các mục trong Firebase Console có thể thay đổi chút ít theo thời gian.

## Cách đọc code

`js/script.js` được sắp từ trên xuống theo thứ tự sau, mỗi hàm đều có chú thích một dòng:

1. Cài đặt chung, hàm tiện ích (`escapeHtml`, `formatValue`, `todayString`, `dayLabel`...)
2. Tài khoản, dữ liệu (`account`, `saveStore`, `getData`), kết nối Firebase (`connectFirebase`, `watchUser`), đồng bộ (`sync`, `pushChanges`, `pullChanges`), giao diện sáng/tối (`applyTheme`)
3. Danh sách cố định: `PAGES` (menu), `SPECIES_LIST`, `LOG_TYPES`, `COST_CATEGORIES`, `PRICE_ITEMS`, `DISEASES`
4. Nội dung cẩm nang: `SPECIES_GUIDE` (theo loài), `DAILY_TASKS`, `WEEKLY_TASKS`, `SEASONS`, `QUICK_FIXES`
5. Thành phần nhỏ dùng chung: `pageHead`, `statBox`, `rangeTag`, `lineChart`, `downloadChart`, `barChart`
6. Nguồn giá và cảnh báo tự động: `loadPriceFeed`, `loadAlertFeed`
7. Hàm vẽ từng trang: `renderLogin`, `renderLoading`, `renderOnboarding`, `renderHome`, `renderPond`, `renderLog`, `renderCost`, `renderPrice`, `renderGuide`, `renderAlert`
8. Xử lý bấm nút (`actions`), chuyển trang (`goTo`), vẽ lại (`renderPage`) và khởi động

Cách hoạt động, ví dụ khi bấm "Lưu ao": nút có `data-act="savePond"` gọi `actions.savePond()`, hàm này sửa dữ liệu lấy từ `getData()` rồi lưu bằng `saveStore()`, rồi `renderPage()` vẽ lại trang. Nút có thể mang thêm `data-id` hoặc `data-v` (ví dụ ao hoặc loại nhật ký được chọn). Mỗi hàm `renderXxx()` trả về một đoạn HTML, `renderPage()` đưa đoạn đó vào thẻ `<main id="app">`.

Đăng nhập dùng Firebase Authentication (email, mật khẩu); website không lưu mật khẩu. `renderPage()` kiểm tra trước khi vẽ: chưa đăng nhập thì chuyển về `html/dang-nhap.html`; đăng nhập lần đầu trên máy thì chờ tải dữ liệu (`renderLoading`); đã đăng nhập mà chưa có ao thì chỉ hiện màn hình thêm ao đầu tiên (`renderOnboarding`), ẩn menu cho đến khi lưu xong ao.

Đồng bộ: `saveStore()` ghi ngay một bản tạm vào trình duyệt, đánh dấu mục vừa đổi (`account.dirty`) rồi `sync()` gửi các mục đó lên Firestore và tải phần ghi từ máy khác về. Mất mạng thì mục chưa gửi nằm lại trong `dirty`, có mạng sẽ gửi tiếp. Nút trên đầu trang cho biết tình trạng: ☁️ đã đồng bộ, ⏳ đang gửi, ⚠️ chưa gửi được (bấm vào để xem lý do và thử lại). Mỗi lần mở trang hoặc quay lại trang, dữ liệu mới từ máy khác được tải về, cách nhau ít nhất một phút; bấm nút ☁️ để tải ngay.

Trên Firestore, tài liệu `users/<mã>` giữ ao, giá, ghi chú; `users/<mã>/months/<năm-tháng>` giữ nhật ký và chi phí của tháng đó. Mỗi mục lưu riêng theo mã nên hai máy ghi hai mục khác nhau không đè lên nhau; cùng sửa một ao thì lần gửi sau được giữ.

Dữ liệu của tài khoản đang đăng nhập nằm trong `account.d`, gồm `ponds` (ao), `logs` (nhật ký: ao, ngày, giờ, loại, giá trị, ghi chú), `costs` (chi phí), `prices`, `watch` (giá nhập tay và mức báo giá của bản cũ, không còn dùng), `tips` (ghi chú kỹ thuật), `lastPond`, `lastType`, `logMode` (ao, loại và kiểu ghi nhật ký chọn lần trước, chỉ nhớ trên từng máy).

Vụ nuôi: mỗi ao có danh sách `crops` (tên vụ, ngày bắt đầu, ngày kết thúc, loài, ngày thả); `pond.crop` là mã vụ đang nuôi, bằng 0 khi ao đang nghỉ. Mỗi nhật ký và khoản chi có `crop` là mã vụ của nó. `normalizeData()` tự gom dữ liệu ghi trước khi có chức năng này vào "Vụ 1". `cropReport()` tính báo cáo: giá thành = tổng chi ÷ sản lượng, FCR = tổng thức ăn ÷ sản lượng.

Dữ liệu ghi ở bản cũ (khi tài khoản còn lưu riêng trên từng máy) vẫn còn trong trình duyệt. Sau khi đăng nhập, `oldDataCard()` hỏi có muốn đưa vào tài khoản mới không; tài khoản cũ có mật khẩu thì phải nhập đúng mật khẩu cũ.

Lưu ý: một số dòng HTML trong các hàm `renderXxx()` còn dài vì HTML được viết trong chuỗi mẫu của JavaScript. Bản gộp một file (`so-ao-web.html`, dùng cho đường link xem nhanh) được ghép từ đúng mã nguồn này, chỉ thêm thuộc tính `data-single` để mọi trang chạy trong một file.

## Chức năng

| Chức năng | Nằm ở | Nội dung chính |
|---|---|---|
| Đăng nhập, đăng ký | `html/dang-nhap.html` | Đăng ký bằng họ tên, email, mật khẩu; quên mật khẩu thì nhận thư đặt lại; đăng nhập máy nào cũng thấy dữ liệu; lần đầu bắt buộc thêm ao |
| Trang chủ | `index.html` | Lời chào, tình trạng ghi nhật ký từng ao hôm nay, chi tháng này, lãi lỗ, cảnh báo mới, lối tắt |
| Quản lý ao nuôi | `html/ao-nuoi.html` | Thêm, sửa, xóa ao; bắt đầu, kết thúc, mở lại vụ nuôi; báo cáo vụ (lãi lỗ, sản lượng, giá thành, FCR); ngày tuổi, số lần ghi, ghi gần nhất, chi phí của từng ao; nút ghi nhật ký nhanh |
| Nhật ký nuôi | `html/nhat-ky.html` | Lần ghi gần nhất của từng chỉ số (so với khoảng tham khảo); ghi nhanh pH, độ mặn, nhiệt độ, oxy một lần; ghi từng mục theo ngày, giờ; gợi ý lần ghi trước; số vượt giới hạn thực tế (ví dụ 290°C) không lưu được; lịch sử theo ngày, sửa hoặc xóa từng lần ghi; biểu đồ bấm "Tải biểu đồ" mới hiện, lưu được thành ảnh PNG |
| Quản lý chi phí | `html/chi-phi.html` | Thêm, sửa, xóa khoản chi, thu; lãi lỗ, giá thành mỗi ký; lọc theo ao, theo vụ đang nuôi hoặc mọi vụ; chi theo hạng mục |
| Giá thị trường | `html/gia.html` | Giá tôm, cá, thức ăn mới nhất đọc từ `prices.json`, kèm ngày và nguồn |
| Cẩm nang kỹ thuật | `index.html#guide` | Theo loài (thông số, giai đoạn nuôi, cho ăn, rủi ro, nguồn), việc hằng ngày, lịch theo mùa ở ĐBSCL, xử lý nhanh tình huống, ghi chú riêng |
| Cảnh báo dịch bệnh | `index.html#alert` | Cảnh báo từ file của cán bộ, cách nhận biết bệnh, ghi bất thường vào Nhật ký |
| Đồng bộ dữ liệu | nút ☁️ trên đầu trang | Tự gửi và tải dữ liệu giữa các máy; bấm để đồng bộ ngay hoặc xem lỗi |

## Cách chạy

1. Điền `FIREBASE_CONFIG` (xem mục "Kết nối Firebase"), rồi mở `index.html` bằng trình duyệt khi có mạng. Ở cách này trình duyệt chặn đọc `prices.json` và `alerts.json`, nên trang Giá và Cảnh báo chưa có số liệu.
2. Để chạy đầy đủ, đưa cả thư mục lên một máy chủ web, ví dụ GitHub Pages (Settings → Pages → Deploy from a branch → main, thư mục root). Giữ nguyên cấu trúc thư mục.

## Cập nhật giá và cảnh báo

Người quản lý (cán bộ khuyến nông, hợp tác xã, chi cục) sửa hai file ở thư mục gốc, mọi người mở lại trang là thấy.

`prices.json`: tên loại phải đúng là `Tôm thẻ`, `Tôm sú`, `Cá tra`, `Cá lóc`, `Thức ăn tôm` hoặc `Thức ăn cá`; giá là số thuần.

```json
{
  "source": "Tên đơn vị cập nhật",
  "updated": "2026-10-06T08:00:00+07:00",
  "items": [
    { "item": "Tôm thẻ", "v": 90000, "where": "Cà Mau, cỡ 50 con/kg", "date": "2026-10-06" }
  ]
}
```

`alerts.json`: mức độ là `Thông tin`, `Chú ý` hoặc `Khẩn`; `url` (không bắt buộc) phải bắt đầu bằng `https://`.

```json
{
  "source": "Tên đơn vị cập nhật",
  "updated": "2026-10-06T08:00:00+07:00",
  "items": [
    { "kind": "Bệnh đốm trắng", "lv": "Chú ý", "where": "Xã A", "note": "Nội dung do cán bộ ghi", "date": "2026-10-06", "url": "https://..." }
  ]
}
```

(Các số và nội dung trong ví dụ chỉ để minh họa định dạng. Hãy thay bằng thông tin thật từ nguồn đáng tin.)

## Giới hạn của bản thử nghiệm

- **Cần mạng để mở trang.** Đăng ký, đăng nhập và mở trang cần có mạng. Đang mở trang mà mất mạng thì vẫn ghi được, có mạng lại sẽ tự gửi, nhưng chuyển sang trang khác lúc mất mạng có thể không mở được.
- **Dữ liệu chưa gửi** nằm trong trình duyệt của máy đó, sẽ mất nếu xóa dữ liệu trình duyệt trước khi có mạng lại.
- **Email chưa được xác minh** khi đăng ký. Nhập sai email thì vẫn dùng được nhưng không lấy lại được mật khẩu.
- **Gói miễn phí của Firebase** có giới hạn số lượt đọc, ghi mỗi ngày, đủ cho đồ án và nhóm nhỏ người dùng.
- **Giá không phải thời gian thực.** Độ mới phụ thuộc vào người cập nhật `prices.json`.
- **Cảnh báo dịch bệnh** chỉ hiện nội dung file `alerts.json` do người quản lý khai báo. App không tự xác minh nguồn và chưa nối trực tiếp với cơ quan thú y hay thủy sản.
- **Cẩm nang kỹ thuật** là thông tin tham khảo từ tài liệu nghiên cứu và quy định, mỗi vùng có điều kiện khác nhau. Không thay tư vấn của kỹ thuật viên, không đưa liều thuốc hay hóa chất.

## Hướng phát triển

- Mở được website khi không có mạng (service worker), chia sẻ một ao cho nhiều người trong nhà cùng ghi.
- Nối nguồn giá có bản quyền và bản tin chính thức của cơ quan thủy sản, thú y địa phương.
- Gửi cảnh báo qua SMS hoặc Zalo, hỏi đáp có chuyên gia trả lời.
- Khảo sát thêm hộ nuôi và cho dùng thử website để điều chỉnh các chức năng; thêm dự báo thời tiết.
