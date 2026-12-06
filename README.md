# Mimkat Admin

A modern admin dashboard built with Next.js 16, React 19, and TypeScript.

## Features

- 🎨 Modern UI with Tailwind CSS and Radix UI components
- 📊 Data tables with sorting, filtering, and pagination
- 🌙 Dark mode support with theme presets
- 📱 Responsive design for mobile and desktop
- 🔐 Authentication with login/register pages
- 📈 Dashboard with CRM capabilities
- 🎯 Type-safe development with TypeScript
- 🎨 Multiple theme presets (Brutalist, Soft Pop, Tangerine)

## Tech Stack

- **Framework:** Next.js 16
- **UI Library:** React 19
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **UI Components:** Radix UI, shadcn/ui
- **State Management:** Zustand
- **Data Fetching:** TanStack Query
- **Tables:** TanStack Table
- **Forms:** React Hook Form + Zod
- **Drag & Drop:** dnd-kit
- **Charts:** Recharts

## Getting Started

### Prerequisites

- Node.js >= 20
- npm, yarn, or pnpm

### Installation

1. Clone the repository:

```bash
git clone https://github.com/kevinvuong-pro/mimkat-admin.git
cd mimkat-admin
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

For browser and PWA push notifications, also configure the Firebase Web App and public VAPID values shown in `.env.example`. The API must have its Firebase service-account credential configured. A global `PushTokenSync` automatically syncs an existing granted browser FCM token on login (unless the user has opted out), and foreground pushes in `sw.js` forward the notification (including `url`) only to the focused/visible tab. The **Notifications** page includes the inbox, browser opt-in controls, and a recipient composer for users with the required RBAC permissions. Setup and API details are documented in the API repository at `documents/modules/push-notifications.md`.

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

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `npm run lint:fix` - Fix ESLint errors
- `npm run format` - Format code with Prettier
- `npm run generate:presets` - Generate theme presets
- `npm test` - Run Vitest tests

## Project Structure

```
src/
├── app/                    # Next.js app router pages
│   ├── (private)/         # Protected routes (dashboard, CRM)
│   └── (public)/          # Public routes (login, register)
├── components/            # Reusable components
│   ├── ui/               # UI components (buttons, inputs, etc.)
│   └── data-table/       # Data table components
├── hooks/                # Custom React hooks
├── lib/                  # Utility functions
├── stores/               # State management (Zustand)
├── services/             # API services
└── styles/               # Global styles and theme presets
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
