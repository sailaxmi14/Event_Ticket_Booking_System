# EventHub Frontend

React and Vite frontend for the EventHub assessment application.

## Development

Copy `.env.example` to `.env` and set `VITE_API_BASE_URL` for the local backend.

```text
npm install
npm run dev
npm test
npm run build
```

The frontend uses React Context for authentication and keeps the JWT in memory.
Do not add secrets to frontend environment variables.
