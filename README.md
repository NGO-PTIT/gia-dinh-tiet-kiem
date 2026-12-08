# Đồ Hay Mỗi Ngày

Website React giúp khách tìm đồ giá vừa túi theo danh mục và ngân sách. Backend Python dùng Neon Postgres để lưu danh mục, liên kết Shopee và lượt bấm.

## Chạy cục bộ

Cần Node.js 20.19+ hoặc 22.12+, Python 3.10+ và chuỗi kết nối của dự án Neon.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
npm ci
npm run build
read -rsp 'Neon DATABASE_URL: ' DATABASE_URL
read -rsp 'Mật khẩu quản lý: ' ADMIN_PASSWORD
export DATABASE_URL ADMIN_PASSWORD
python app.py
```

- Trang chủ mở tại http://127.0.0.1:8000 và trang quản lý ở /admin.
- Bảng sản phẩm trống được khởi tạo với 23 món. Với danh mục đang dùng, đợt 13 món bán chạy tự bổ sung đúng một lần khi backend khởi động.
- Để sửa giao diện với tải lại tự động, giữ backend ở cổng 8000, chạy `npm run dev` ở terminal khác rồi mở URL do Vite in ra.
- Chạy `npm test` để kiểm tra bộ lọc và `python -m unittest -v` để kiểm tra backend. Đặt `TEST_DATABASE_URL` trỏ tới Postgres dùng cho kiểm thử để chạy toàn bộ luồng API trong một schema tạm.

## Render Free

1. Tạo **Web Service** với runtime **Docker**, chọn repo và dùng `Dockerfile` ở thư mục gốc.
2. Trong **Environment**, đặt `DATABASE_URL` thành chuỗi kết nối từ Neon và đặt `ADMIN_PASSWORD`. Render tự cấp `PORT`. Máy chủ lắng nghe trên `0.0.0.0`.
3. Deploy rồi kiểm tra trang chủ và /admin. Khởi động lại hoặc deploy lại với cùng cơ sở dữ liệu Neon sẽ giữ các chỉnh sửa và lượt bấm.

## Danh mục và chia sẻ

- Bộ sưu tập **Gia đình tiết kiệm** nằm tại `/bo-suu-tap/gia-dinh-tiet-kiem`. Các đường dẫn bộ sưu tập cũ chuyển về địa chỉ này.
- Các mốc **Dưới 9K, 19K, 39K, 99K và 199K** lấy sản phẩm có giá thấp hơn ngưỡng đã chọn.
- Trong trang quản lý, bạn có thể sửa giá, cập nhật ảnh, thay link Shopee gốc bằng link tiếp thị, ẩn hoặc xóa món và xem lượt bấm. Khi xóa, Postgres giữ ID để link cũ không trỏ nhầm món khác.
# gia-dinh-tiet-kiem
