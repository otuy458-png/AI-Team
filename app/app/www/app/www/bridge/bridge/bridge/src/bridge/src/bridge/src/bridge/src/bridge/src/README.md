# Roblox AI Team

Đội AI cùng làm game Roblox qua **Roblox Studio MCP**, điều khiển bằng app Android. Claude làm trưởng nhóm; Claude, ChatGPT, Gemini chia nhau việc.

```
App Android  ──Wi-Fi──>  Bridge (máy tính)  ──stdio MCP──>  Roblox Studio
                              │
                              └── API: Claude / ChatGPT / Gemini
```

| Vai trò | AI mặc định |
|---|---|
| Trưởng nhóm, NPC, Kiểm thử | Claude |
| Gameplay, Giao diện game | ChatGPT |
| Hoạt ảnh, Dựng map | Gemini |

Thiếu key của AI nào thì vai đó tự chuyển sang AI còn lại. Đổi phân công trong `bridge/src/team.js`.

## Cài đặt

**1. Roblox Studio:** mở Assistant → **…** → **Manage MCP Servers** → bật **Enable Studio as MCP server**, rồi mở place của bạn.

**2. Máy tính (Windows/macOS, Node 22+):**

```bash
cd bridge
npm install
cp .env.example .env    # điền API key
npm start               # hiện địa chỉ và mã ghép nối
```

Chưa có key hay Studio? Chạy `npm run demo` để xem thử.

**3. APK:** đẩy code lên GitHub → tab **Actions** → **Build APK** → tải `RobloxAITeam-apk`. Gắn tag `v0.1.0` để đăng lên Releases.

**4. Điện thoại:** cùng Wi-Fi với máy tính, cài APK, nhập địa chỉ và mã ghép nối. Windows hỏi tường lửa thì chỉ cho phép mạng riêng (Private).

## Lưu ý

- API key là loại trả phí theo lượng dùng, khác với gói ChatGPT Plus / Claude Pro / Gemini trong app. Một yêu cầu lớn gọi AI rất nhiều lần.
- Kết nối điện thoại và máy tính **không mã hoá**: chỉ dùng ở mạng nhà tin cậy, không mở cổng ra Internet.
- AI chạy được code Luau trong Studio. Hãy **lưu bản sao place** trước, và giữ chế độ duyệt tay.
- Hoạt ảnh được làm bằng script/KeyframeSequence; việc xuất bản animation lên Roblox bạn tự làm trong Studio.
- APK là bản debug; chữ ký đổi theo mỗi lần build nên cần gỡ bản cũ trước khi cài bản mới.

Giấy phép MIT. Dự án không liên kết với Roblox, Anthropic, OpenAI hay Google.
