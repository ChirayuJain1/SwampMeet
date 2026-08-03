# SwampMeet Frontend

React 19 and Vite client for SwampMeet.

## Commands

```bash
npm ci
npm run dev
npm run typecheck
npm run build
```

During local development, Vite proxies `/api` and `/uploads` to the backend on port `5050`. Copy `.env.example` to `.env` only when custom API or Socket.IO endpoints are required.
