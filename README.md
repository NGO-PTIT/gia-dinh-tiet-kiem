# Đồ Hay Mỗi Ngày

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

Wrangler sẽ in địa chỉ `workers.dev`. Kiểm tra trang chủ, `/bo-suu-tap/gia-dinh-tiet-kiem` và `/admin`. Đăng nhập trang quản lý bằng mật khẩu đã đặt.

Dùng cùng cơ sở dữ liệu Neon để giữ sản phẩm, liên kết tiếp thị và lượt bấm đã lưu. Worker dùng lại bảng `products` và bảng đánh dấu đợt bổ sung sản phẩm hiện có. Nếu database trống, lần gọi API đầu tiên tạo bảng và thêm 23 món mặc định.

## Chạy thử

Với `.dev.vars` đã có, chạy `npm run dev` và mở địa chỉ Wrangler in ra. Lệnh này build giao diện và chạy Worker cục bộ. Chạy lại lệnh sau khi sửa mã React để cập nhật bản build. Nếu muốn thử thao tác ghi mà không ảnh hưởng danh mục thật, trỏ `DATABASE_URL` cục bộ vào một nhánh Neon thử nghiệm.

Chạy `npm test` để kiểm tra bộ lọc và các route của Worker bằng database giả lập, hoặc `npm run build` để build riêng giao diện.
