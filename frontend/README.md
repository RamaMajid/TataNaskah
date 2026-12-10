# TataNaskah Frontend

Next.js App Router frontend for TataNaskah.

## Local development

```bash
cp .env.example .env.local
npm install
npm run dev
```

Set `NEXT_PUBLIC_API_BASE_URL` to the backend API root. Default: `http://localhost:8000/api`.

## Quality checks

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```
