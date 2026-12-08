# Gia đình tiết kiệm

Giao diện React, API danh mục, trang quản lý và đường dẫn mua hàng chạy trên cùng một Cloudflare Worker. Neon Postgres lưu sản phẩm và lượt bấm.

## Deploy lên Cloudflare

Cần Node.js 22.12+ hoặc 24 LTS, tài khoản Cloudflare và chuỗi kết nối Neon. Chạy trong thư mục dự án:

```bash
npm ci
npx --yes wrangler@4 login
```

Tạo file `.dev.vars` ở thư mục gốc và điền giá trị thật. File này nằm trong `.gitignore` và bên ngoài thư mục tài sản công khai `dist/`.

```dotenv
DATABASE_URL="postgresql://..."
ADMIN_PASSWORD="mat-khau-quan-ly"
```

```bash
npm run deploy -- --secrets-file .dev.vars
```

Wrangler sẽ in địa chỉ `workers.dev`. Kiểm tra trang chủ, `/bo-suu-tap/gia-dinh-tiet-kiem`, `/bo-suu-tap/decor-tet-2027` và `/admin`. Đăng nhập trang quản lý bằng mật khẩu đã đặt.

Dùng cùng cơ sở dữ liệu Neon để giữ sản phẩm, liên kết tiếp thị và lượt bấm đã lưu. Worker dùng lại bảng `products` và bảng đánh dấu đợt bổ sung sản phẩm hiện có. Nếu database trống, lần gọi API đầu tiên tạo bảng và thêm 33 món mặc định. Các đợt sản phẩm mới chỉ được nhập một lần khi API danh mục chạy sau deploy.

## Chạy thử

Với `.dev.vars` đã có, chạy `npm run dev` và mở địa chỉ Wrangler in ra. Lệnh này build giao diện và chạy Worker cục bộ. Chạy lại lệnh sau khi sửa mã React để cập nhật bản build. Nếu muốn thử thao tác ghi mà không ảnh hưởng danh mục thật, trỏ `DATABASE_URL` cục bộ vào một nhánh Neon thử nghiệm.

Chạy `npm test` để kiểm tra bộ lọc và các route của Worker bằng database giả lập, hoặc `npm run build` để build riêng giao diện.

## Thống kê lượt truy cập

Mở `/admin` và chọn ngày trong mục **Lượt truy cập**. Worker tự tạo bảng `daily_visits` khi khởi tạo. Mỗi trình duyệt dùng một mã ngẫu nhiên theo ngày, tính theo giờ Việt Nam. Mở nhiều trang trong ngày tăng lượt xem, còn số trình duyệt riêng chỉ tăng một lần. Báo cáo phân nhóm theo quốc gia Cloudflare ghi nhận, loại thiết bị và nguồn đầu tiên trong ngày. Có thể thêm `utm_source=facebook` vào link chia sẻ để gắn nguồn Facebook.

Số liệu bắt đầu từ khi deploy tính năng và phụ thuộc vào JavaScript cùng khả năng lưu mã trong trình duyệt. Bảng thống kê lưu thông tin ẩn danh, không lưu tên, email hoặc địa chỉ IP.

Chỉ số **Đã bán** trên thẻ là số liệu cố định được lưu trong `products.sold_count` và `products.sold_period`. Chỉnh hai mục này trong `/admin`, hoặc để trống số lượt để ẩn chỉ số. Dữ liệu khởi tạo lấy từ số ghi nhận trên Shopee và ShopeeAnalytics tháng 12/2026. Nhãn **30 ngày** chỉ kỳ thống kê tại thời điểm ghi nhận.

Chọn mục **Bộ sưu tập** trong `/admin` để một sản phẩm xuất hiện trong **Gia đình tiết kiệm**, **Decor Tết 2027** hoặc cả hai. Đợt khởi tạo Decor Tết 2027 xếp sẵn bốn món trang trí vào bộ sưu tập mới.
