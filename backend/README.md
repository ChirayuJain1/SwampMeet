# SwampMeet Backend

Express 5 and Socket.IO service for SwampMeet.

## Commands

```bash
npm ci
npm run dev
npm test
```

Copy `.env.example` to `.env` before starting locally. The API listens on port `5050` by default.

## Source Layout

- `src/controllers`: HTTP request handling
- `src/services`: database and domain operations
- `src/routes`: REST route definitions
- `src/config`: database, socket, schema, and seed configuration
- `src/middleware`: error handling and upload validation
- `src/tests`: Jest and Supertest tests
- `uploads`: seed listing images and ignored runtime uploads
