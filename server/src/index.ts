import { createApp } from './app';

const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || '127.0.0.1'; // local-only: never expose on the LAN
const app = createApp();
app.listen(PORT, HOST, () => console.log(`Server running on http://localhost:${PORT}`));

// Last-resort guards so a stray async rejection can never take the whole
// server down (which would empty the entire UI for every connected client).
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection (kept server alive):', reason);
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception (kept server alive):', err);
});
