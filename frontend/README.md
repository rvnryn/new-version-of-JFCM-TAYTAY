# JFCM Taytay - Frontend (Upgraded v2.0)

Modern frontend built with **Next.js 14**, **TypeScript**, and **Tailwind CSS**.

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ 
- npm or yarn

### Installation

```bash
cd frontend
npm install
```

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Build & Deploy

```bash
npm run build
npm start
```

## 📁 Project Structure

```
frontend/
├── src/
│   ├── app/                 # Next.js App Router
│   │   ├── layout.tsx       # Root layout
│   │   ├── page.tsx         # Home page
│   │   ├── teachings/       # Teachings pages
│   │   ├── jfcm-talks/      # JFCM Talks pages
│   │   ├── sow/             # School of Workers pages
│   │   ├── profile/         # User profile pages
│   │   ├── auth/            # Authentication pages
│   │   └── admin/           # Admin pages
│   ├── components/          # Reusable components
│   │   ├── Navigation.tsx
│   │   ├── Footer.tsx
│   │   ├── Card.tsx
│   │   └── ...
│   ├── lib/                 # Utilities and helpers
│   │   ├── api.ts           # API client
│   │   ├── auth.ts          # Auth utilities
│   │   └── store.ts         # Zustand stores
│   ├── styles/              # Global styles
│   │   └── globals.css
│   └── types/               # TypeScript types
├── public/                  # Static assets
├── .env.example             # Environment variables template
├── next.config.js           # Next.js configuration
├── tailwind.config.ts       # Tailwind configuration
├── tsconfig.json            # TypeScript configuration
└── package.json
```

## 🎨 Features

- **Responsive Design** with Tailwind CSS
- **Type-Safe** with TypeScript
- **API Integration** with Axios
- **State Management** with Zustand
- **Authentication** support
- **Dark/Light Mode** ready
- **SEO Optimized** with Next.js metadata
- **Performance** optimized with Image optimization

## 📝 Environment Variables

Copy `.env.example` to `.env.local` and update:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

## 🔗 API Integration

API calls are made through `lib/api.ts`. Configure the backend URL in `.env.local`.

## 📦 Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm run lint` - Run ESLint
- `npm run type-check` - Check TypeScript types
- `npm run format` - Format code with Prettier

## 🚢 Deployment

### Vercel (Recommended)

```bash
vercel
```

### Docker

```bash
docker build -t jfcm-taytay-frontend .
docker run -p 3000:3000 jfcm-taytay-frontend
```

## 📚 Documentation

- [Next.js Documentation](https://nextjs.org)
- [Tailwind CSS](https://tailwindcss.com)
- [TypeScript](https://www.typescriptlang.org)

## 📄 License

MIT
