# Orbit Clock

An interactive educational web app that teaches periodic motion, orbital synchronization, and the Least Common Multiple (LCM) through visual orbital simulations and musical audio feedback.

## Prerequisites

- **Node.js** >= 18 (recommended: latest LTS)
- **npm** (comes with Node.js)

## Setup

1. **Clone the repository**

   ```bash
   git clone git@github.com:altovacio/orbit-clock.git
   cd orbit-clock
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Start the development server**

   ```bash
   npm run dev
   ```

   The app will be available at **http://localhost:5000**

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start the development server (Express + Vite HMR) on port 5000 |
| `npm run build` | Build the client (Vite) and server (esbuild) for production |
| `npm start` | Run the production build (`NODE_ENV=production`) |
| `npm run check` | Run TypeScript type checking |

## Production Build & Deploy

```bash
npm run build
npm start
```

The build outputs to `dist/` — `dist/public/` for client assets and `dist/index.js` for the server.

## Project Structure

```
orbit-clock/
├── client/src/
│   ├── components/       # React components (Orbits, Simulator, ScrollSection, etc.)
│   ├── config/           # Orbit visual config (colors, gradients, scales)
│   ├── contexts/         # React contexts (TimeContext, SettingsContext)
│   ├── hooks/            # Custom hooks (useOrbitalAnimation, useAudioContext, etc.)
│   ├── pages/            # Page components (Home, CosmicConfigs)
│   └── utils/            # Math utilities (LCM, period calculations)
├── server/               # Express server (serves client in production, Vite HMR in dev)
├── package.json
├── vite.config.ts
└── tailwind.config.ts
```

## Tech Stack

- **React 18** + TypeScript
- **D3.js** for SVG orbital animations
- **Framer Motion** for scroll-based animations
- **Web Audio API** for musical feedback
- **KaTeX** for LaTeX math rendering
- **Tailwind CSS** + shadcn/ui for styling
- **Vite** for bundling
- **Express** for the dev/production server
