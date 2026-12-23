# Cấu hình biến môi trường

Tạo file `.env` ở thư mục gốc của `gia-pha-admin`. Các giá trị `NEXT_PUBLIC_*` được nhúng vào ứng dụng lúc build; khi thay đổi chúng trên môi trường deploy, cần build lại ứng dụng.

## URL của API

```env
NEXT_PUBLIC_API_URL="http://localhost:3000"
```

Đặt thành URL gốc của API đang chạy, ví dụ `https://api.example.com` khi deploy. Không thêm đường dẫn endpoint như `/auth` hay dấu `/` ở cuối. Biến này được dùng cho REST API, kết nối Socket.IO và chuyển hướng đăng nhập Google OAuth. Domain của admin cần được cho phép trong cấu hình CORS của API.

## Firebase Web Push

Trong [Firebase Console](https://console.firebase.google.com/), chọn đúng Firebase project đang được API sử dụng. Vào **Project settings** (biểu tượng bánh răng) → **General** → **Your apps**, chọn ứng dụng Web đã đăng ký. Tại **SDK setup and configuration**, chọn **Config** để lấy cấu hình:

```env
NEXT_PUBLIC_FIREBASE_API_KEY="your-firebase-web-api-key"
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN="your-project-id.firebaseapp.com"
NEXT_PUBLIC_FIREBASE_PROJECT_ID="your-project-id"
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID="your-messaging-sender-id"
NEXT_PUBLIC_FIREBASE_APP_ID="your-firebase-web-app-id"
```

Đối chiếu tên trường trong Firebase config:

- `apiKey` → `NEXT_PUBLIC_FIREBASE_API_KEY`
- `authDomain` → `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `projectId` → `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `messagingSenderId` → `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `appId` → `NEXT_PUBLIC_FIREBASE_APP_ID`

Để lấy VAPID public key, vào **Project settings** → **Cloud Messaging** → **Web configuration** → **Web Push certificates**. Nếu chưa có key pair, chọn **Generate Key Pair**. Sao chép public key vào:

```env
NEXT_PUBLIC_FIREBASE_VAPID_KEY="your-web-push-vapid-public-key"
```

Đây là cấu hình web công khai, không phải secret. Không đặt Firebase Admin private key vào frontend. Các biến Firebase có thể để trống để tắt tính năng push notifications (`NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` là tuỳ chọn khi kiểm tra cấu hình). Push trên production cần HTTPS; `localhost` được hỗ trợ khi phát triển. Xem thêm [`.env.example`](../../.env.example) và [hướng dẫn self-host](../../self-host/README.md) (bổ sung `APP_HOST` và `TRAEFIK_CERTRESOLVER` cho triển khai Docker/Traefik).
