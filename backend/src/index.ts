import dotenv from 'dotenv';
dotenv.config();

import { createApp } from './app';
import { runStartupTasks } from './bootstrap/startup';

const PORT = Number(process.env.PORT || 3000);
const app = createApp();

async function listenWithErrorHandling(port: number): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const server = app.listen(port, () => {
      console.log(`Tracel backend listening on http://localhost:${port}`);
      resolve();
    });
    server.on('error', reject);
  });
}

async function start() {
  try {
    await runStartupTasks();
    await listenWithErrorHandling(PORT);
  } catch (err) {
    console.error('Backend start failed:', err);
    process.exit(1);
  }
}

start();
