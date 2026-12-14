# Kanban Studio — AC2010

[**Mở Kanban Studio trên GitHub Pages**](https://trinhjnguetenx-arch.github.io/kanban-studio-ac2010/)

Chọn **Theo hạn** để xem công việc theo ngày. Nhấn `N` để tạo việc hoặc `/` để tìm kiếm. Nếu chuyển từ trang cũ, hãy xuất JSON ở đó rồi nhập vào trang mới qua menu **⋯**.

Ứng dụng quản lý công việc bằng **HTML, CSS và JavaScript thuần**, không dùng framework hoặc backend ứng dụng.

## Chạy dự án

### Với VS Code

1. Mở thư mục dự án bằng **File → Open Folder**.
2. Cài extension **Live Server** của Ritwick Dey nếu chưa có.
3. Mở `index.html`, nhấn chuột phải và chọn **Open with Live Server**.

### Với Node.js

```sh
npm start
```

Mở `http://127.0.0.1:5500`. Không cần `npm install`.

Không mở trang bằng `file://` vì dự án dùng ES Modules.

## Chức năng

- Thêm, đổi tên và xóa cột có xác nhận.
- Tạo/sửa task với tiêu đề, mô tả, ngày hạn, mức ưu tiên và nhãn.
- Bấm tiêu đề xem chi tiết; menu `⋯` chứa sửa, chuyển, sắp xếp và xóa.
- Kéo thả giữa các cột và đổi thứ tự; có thao tác thay thế bằng bàn phím.
- Tự lưu bằng localStorage; khôi phục dữ liệu hợp lệ và cảnh báo lỗi lưu.
- Tìm kiếm bỏ dấu, debounce, kết hợp lọc ưu tiên và ngày hạn.
- Hoàn tác thao tác xóa trong 10 giây nếu chưa có thay đổi mới.
- Nhập/xuất JSON, hồ sơ hiển thị và danh sách tối đa 4 thành viên.
- Giao diện responsive, cột cuộn độc lập và phản hồi khi kéo thả.

## Cấu trúc mã nguồn

| File | Trách nhiệm |
| --- | --- |
| `index.html` | Cấu trúc trang, biểu mẫu và hộp thoại |
| `css/style.css` | Màu sắc, bố cục, hình khối và responsive |
| `js/state.js` | Cấu trúc dữ liệu, validation, CRUD và di chuyển task |
| `js/render.js` | Hiển thị cột, thẻ và menu từ state |
| `js/main.js` | Sự kiện, modal, commit, chi tiết và hoàn tác |
| `js/storage.js` | Đọc/lưu JSON và xử lý lỗi localStorage |
| `js/dragdrop.js` | HTML Drag and Drop API |
| `js/filters.js` | Điều kiện tìm kiếm, lọc và debounce |
| `js/profile.js` | Tên không gian, tên/email hiển thị và thành viên |
| `tests/` | Các test logic dùng Node test runner |
| `tools/serve.mjs` | Máy chủ file tĩnh phục vụ khi phát triển |
| `docs/` | Kiến trúc, checklist và câu hỏi bảo vệ |

Luồng chính: **người dùng thao tác → cập nhật state → lưu → render lại giao diện**.

## Kiểm thử

```sh
npm test
```

Chi tiết các lượt kiểm thử đã thực hiện và giới hạn kiểm tra nằm trong `docs/KET-QUA-KIEM-THU.txt`.

## Làm việc nhóm

Mỗi thành viên clone repository, tạo một branch cho phần việc, commit thay đổi và mở pull request để nhóm review trước khi merge vào `main`.

Không đưa mật khẩu, token hoặc file `.env` vào repository. Bảng phân công trong báo cáo là đề xuất; nhóm cần điền tên/MSSV và cập nhật phần đóng góp thực tế.

## Lưu ý về dữ liệu

Mỗi trình duyệt lưu dữ liệu riêng, chưa có đồng bộ bảng giữa các thành viên. Tên `nqt` và email trong hồ sơ chỉ dùng hiển thị, không phải tài khoản đăng nhập Google/GitHub. Bản sao JSON hiện gồm cột và task, chưa bao gồm hồ sơ/thành viên.
