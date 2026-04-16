import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import { runMigrations } from './migrate.js';
import { createJWTService } from './auth/jwt.js';
import { requireAuth } from './middleware/requireAuth.js';
import { createAuthHandlers } from './handlers/auth.js';
import { createProjectHandlers } from './handlers/projects.js';
import { createTaskHandlers } from './handlers/tasks.js';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

function log(level, msg, extra = {}) {
  console.log(
    JSON.stringify({
      level,
      msg,
      time: new Date().toISOString(),
      ...extra,
    })
  );
}

function wrap(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch((err) => {
      log('error', 'request failed', { err: String(err?.message || err), stack: err?.stack });
      if (!res.headersSent) {
        res.status(500).type('application/json').send(JSON.stringify({ error: 'internal server error' }));
      }
    });
  };
}

function corsMiddleware(req, res, next) {
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  } else {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}

async function main() {
  const logLevel = process.env.LOG_LEVEL === 'debug' ? 'debug' : 'info';

  let port = process.env.PORT || '8080';
  const databaseURL = process.env.DATABASE_URL;
  if (!databaseURL) {
    log('error', 'DATABASE_URL is required');
    process.exit(1);
  }

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    log('error', 'JWT_SECRET is required');
    process.exit(1);
  }

  const migrationsPath = process.env.MIGRATIONS_PATH
    ? path.resolve(process.env.MIGRATIONS_PATH)
    : path.join(__dirname, '../migrations');

  const pool = new Pool({ connectionString: databaseURL });

  try {
    log('info', 'running database migrations', { dir: migrationsPath });
    await runMigrations(pool, migrationsPath);
    log('info', 'migrations complete');
  } catch (err) {
    log('error', 'migrations failed', { err: String(err) });
    await pool.end();
    process.exit(1);
  }

  const jwtService = createJWTService(jwtSecret);
  const authHandlers = createAuthHandlers(pool, jwtService);
  const projectHandlers = createProjectHandlers(pool);
  const taskHandlers = createTaskHandlers(pool);
  const authMiddleware = requireAuth(jwtService);

  const app = express();
  app.set('trust proxy', 1);
  app.use(corsMiddleware);
  app.use(
    express.json({
      strict: true,
    })
  );

  app.use((err, req, res, next) => {
    const badJson =
      (err instanceof SyntaxError && err.status === 400 && 'body' in err) ||
      err?.type === 'entity.parse.failed';
    if (badJson) {
      return res.status(400).type('application/json').send(JSON.stringify({ error: 'invalid json' }));
    }
    next(err);
  });

  app.get('/healthz', (req, res) => {
    res.status(200).type('application/json').send(JSON.stringify({ status: 'ok' }));
  });

  const publicApi = express.Router();
  publicApi.post('/auth/register', wrap(authHandlers.register));
  publicApi.post('/auth/login', wrap(authHandlers.login));

  const authed = express.Router();
  authed.use(authMiddleware);
  authed.get('/projects', wrap(projectHandlers.list));
  authed.post('/projects', wrap(projectHandlers.create));
  authed.get('/projects/:projectID', wrap(projectHandlers.get));
  authed.patch('/projects/:projectID', wrap(projectHandlers.update));
  authed.delete('/projects/:projectID', wrap(projectHandlers.remove));
  authed.get('/projects/:projectID/tasks', wrap(taskHandlers.listByProject));
  authed.post('/projects/:projectID/tasks', wrap(taskHandlers.create));
  authed.patch('/tasks/:taskID', wrap(taskHandlers.update));
  authed.delete('/tasks/:taskID', wrap(taskHandlers.remove));

  app.use('/api', publicApi);
  app.use('/api', authed);

  app.use((err, req, res, next) => {
    log('error', 'unhandled error', { err: String(err) });
    if (!res.headersSent) {
      res.status(500).type('application/json').send(JSON.stringify({ error: 'internal server error' }));
    }
  });

  const server = app.listen(Number(port), () => {
    log('info', 'server listening', { addr: `:${port}` });
  });

  server.requestTimeout = 60_000;
  server.headersTimeout = 65_000;
  server.keepAliveTimeout = 120_000;

  const shutdown = async (signal) => {
    log('info', 'shutdown signal received', { signal });
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
    log('info', 'server stopped');
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  if (logLevel === 'debug') {
    log('debug', 'LOG_LEVEL debug enabled');
  }
}

main().catch((err) => {
  log('error', 'fatal', { err: String(err) });
  process.exit(1);
});
