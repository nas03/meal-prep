import { createApp } from './app';

const PORT = Number(process.env.PORT) || 3001;
// Bind 0.0.0.0 only when mobile/LAN access is explicitly enabled; otherwise stay
// loopback-only. HOST overrides everything for advanced setups.
const LAN = process.env.MEAL_PREP_LAN === '1';
const HOST = process.env.HOST || (LAN ? '0.0.0.0' : '127.0.0.1');
const app = createApp();
app.listen(PORT, HOST, () =>
  console.log(`Server running on http://localhost:${PORT}${LAN ? ' (LAN access on — token required for non-loopback)' : ''}`)
);

// Last-resort guards so a stray async rejection can never take the whole
// server down (which would empty the entire UI for every connected client).
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection (kept server alive):', reason);
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception (kept server alive):', err);
});
