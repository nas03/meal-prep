import { createApp } from './app';

const PORT = Number(process.env.PORT) || 3001;
const app = createApp();
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));

// Last-resort guards so a stray async rejection can never take the whole
// server down (which would empty the entire UI for every connected client).
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection (kept server alive):', reason);
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception (kept server alive):', err);
});
