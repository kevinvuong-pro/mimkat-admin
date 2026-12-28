# Gia Pha Admin

A modern admin dashboard built with Next.js 16, React 19, and TypeScript.

## Features

- 🎨 Modern UI with Tailwind CSS, Radix UI, and shadcn/ui components
- 🌳 Genealogy management (`/genealogies`, `/genealogies/[id]`) with patrilineal React Flow tree, generation list view, search, expand/collapse, unlinked member warnings, quick add child/spouse shortcuts, and member profile sheets
- 👥 Membership join requests and clan approvals (`/memberships`, `/approvals`) with edit/cancel/delete for own pending proposals
- 📅 Clan events & lunar anniversaries (`/events`), historical timeline (`/timeline`), and signed-URL archive (`/archive`)
- 📊 Home dashboard with unread summaries, active sessions, account status, and permission-aware quick actions (`/home`)
- 📊 Data tables with sorting, filtering, and pagination
- 🌙 Light, Dark, and System modes with 4 theme presets (Default, Brutalist, Soft Pop, Tangerine) and layout controls
- 📱 Responsive design and PWA support (`manifest.webmanifest`, service worker, install prompt)
- 🔐 Authentication (login, register, Google OAuth, email verification, forgot/reset password)
- 🛡️ Role-Based Access Control (RBAC) management (`/access-control`)
- 💬 Real-time direct and group chat (`/messages`)
- 🔔 Notification center and browser/PWA push notifications (`/notifications`)
- 🖥️ Active session management with location capture (`/sessions`)
- 👤 User profile management, avatar upload, and password settings (`/[identifier]`)
- 🌐 Internationalization (`en` / `vi` locales)
- 🎯 Type-safe development with TypeScript

## Tech Stack

- **Framework:** Next.js 16
- **UI Library:** React 19
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **UI Components:** Radix UI, shadcn/ui, Lucide React
- **State Management:** Zustand
- **Data Fetching:** TanStack Query, Axios
- **Realtime & Push:** Socket.IO Client, Firebase Cloud Messaging
- **Tables:** TanStack Table
- **Forms:** React Hook Form + Zod
- **Testing:** Vitest

## Getting Started

### Prerequisites

- Node.js >= 20
- npm, yarn, or pnpm

### Installation

1. Clone the repository:

```bash
git clone https://github.com/kevinvuong-pro/gia-pha-admin.git
cd gia-pha-admin
```

2. Install dependencies:

```bash
npm install
# or
yarn install
# or
pnpm install
```

3. Configure the API URL:

```bash
cp .env.example .env
```

Set `NEXT_PUBLIC_API_URL` in `.env` to the URL where the API is running:

```env
NEXT_PUBLIC_API_URL=http://localhost:3000
```

For browser and PWA push notifications, also configure the Firebase Web App and public VAPID values shown in `.env.example` (see [Environment Variables](documents/setup/environment-variables.md)). The API must have its Firebase service-account credential configured. A global `PushTokenSync` automatically syncs an existing granted browser FCM token on login for users with `notifications:manage_devices` permission (unless the user has opted out), and `revokeCurrentPushToken` revokes the browser token on logout, password change, or current-session termination. Foreground pushes in `sw.js` forward the notification (including `url`) only to the focused tab. The **Notifications** page includes the inbox, browser opt-in controls, and a recipient composer for users with the required RBAC permissions. Setup and API details are documented in the API repository at `documents/modules/push-notifications.md`. For production Docker deployment, see [Self-Hosting](self-host/README.md).

4. Run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
```

5. Open [http://localhost:3001](http://localhost:3001) in your browser.

## Available Scripts

- `npm run dev` - Start development server (port `3001`)
- `npm run build` - Build for production
- `npm run start` - Start production server (default port `3000`)
- `npm run lint` - Run ESLint
- `npm run lint:fix` - Fix ESLint errors
- `npm run format` - Format code with Prettier
- `npm run format:beauty` - Run custom ESLint import/hook sorting formatter across the repo
- `npm run format:beauty:file` - Run custom ESLint formatter on specific file(s)
- `npm run generate:presets` - Generate theme presets
- `npm test` - Run Vitest tests

## Project Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── (private)/          # Protected routes (home, access-control, messages, notifications, sessions, [identifier])
│   └── (public)/           # Public routes (login, register, auth/callback, forgot-password, reset-password, verify-email)
├── components/             # Reusable components
│   ├── chat/               # Chat workspace & Socket.IO providers
│   ├── data-table/         # Data table components
│   ├── notifications/      # Notification center & push token sync
│   ├── preferences/        # Theme & layout pre-hydration boot script
│   ├── profile/            # Profile dialogs & forms
│   ├── pwa/                # PWA install prompt & utilities
│   ├── session-location/   # Session location capture & map dialog
│   └── ui/                 # shadcn/ui components
├── hooks/                  # Custom React hooks
├── i18n/                   # Locale dictionaries (en, vi)
├── lib/                    # API client, auth, chat, device, fonts, formatting, notifications, preferences, PWA, sessions, storage, validation & utils
├── providers/              # React Query & i18n providers
├── scripts/                # Build/code-generation scripts (theme presets)
├── services/               # API service modules
├── stores/                 # State management (Zustand)
├── styles/                 # Theme preset stylesheets
└── types/                  # TypeScript types & API contracts
```

## API errors and formatting

The admin consumes the API's stable error response contract:
`success`, `statusCode`, `error`, `message`, `timestamp`, and `path`, with an
optional `errors` array for validation failures. Stack traces and internal
server details are not part of client-facing responses.

Dates and numbers are formatted through
`src/lib/formatting/formatters.ts` according to the active English or Vietnamese
locale.

## License

This project is private and proprietary.
