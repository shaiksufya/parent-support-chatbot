import express from 'express';
import cors from 'cors';
import { config } from 'dotenv';

import { initDb, getDb } from './db.js';
import authRoutes from './routes/auth.js';
import chatbotRoutes from './routes/chatbot.js';

config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: true }));
app.use(express.json());

// Avoid strict CSP that blocks Chrome DevTools / client connections
app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy', "default-src 'self'; connect-src 'self' http://localhost:* https://localhost:* http://127.0.0.1:* https://127.0.0.1:*");
  next();
});

app.use('/api/auth', authRoutes);
app.use('/api/chatbot', chatbotRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Parent Chatbot API is running' });
});

// 404 catch-all (so unknown routes like .well-known don't get strict CSP from Express internals)
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

function tryListen(port) {
  return new Promise((resolve, reject) => {
    const server = app.listen(port, () => resolve(server));
    server.on('error', (err) => reject(err));
  });
}

async function start() {
  const db = await initDb();
  if (db._save) {
    setInterval(() => db._save(), 30000);
  }

  let port = parseInt(process.env.PORT || 3001);
  const maxAttempts = 5;

  for (let i = 0; i < maxAttempts; i++) {
    try {
      await tryListen(port);
      console.log(`Server running on http://localhost:${port}`);
      return;
    } catch (err) {
      if (err.code === 'EADDRINUSE') {
        console.warn(`Port ${port} in use, trying ${port + 1}...`);
        port++;
      } else {
        console.error('Server error:', err);
        process.exit(1);
      }
    }
  }
  console.error('Could not find an available port. Please free ports 3001-3005.');
  process.exit(1);
}

start().catch((err) => {
  console.error('Failed to start:', err);
  process.exit(1);
});
