import {
  respondError,
  respondValidationFailed,
  isPostgresUniqueViolation,
  writeJSON,
} from '../responses.js';
import { hashPassword, checkPassword } from '../auth/password.js';

function validateRegister(req) {
  const fields = {};
  const name = String(req.name ?? '').trim();
  const email = String(req.email ?? '')
    .trim()
    .toLowerCase();
  const password = req.password ?? '';

  if (!name) fields.name = 'is required';
  if (!email) fields.email = 'is required';
  else if (!email.includes('@')) fields.email = 'invalid email';
  if (!password) fields.password = 'is required';
  else if (password.length < 8) fields.password = 'must be at least 8 characters';

  return { fields, name, email, password };
}

function validateLogin(req) {
  const fields = {};
  const email = String(req.email ?? '')
    .trim()
    .toLowerCase();
  const password = req.password ?? '';

  if (!email) fields.email = 'is required';
  if (!password) fields.password = 'is required';

  return { fields, email, password };
}

export function createAuthHandlers(pool, jwtService) {
  return {
    async register(req, res) {
      const body = req.body;
      if (!body || typeof body !== 'object') {
        return respondError(res, 400, 'invalid json');
      }

      const { fields, name, email, password } = validateRegister(body);
      if (Object.keys(fields).length > 0) {
        return respondValidationFailed(res, fields);
      }

      let hash;
      try {
        hash = await hashPassword(password);
      } catch {
        return respondError(res, 500, 'could not hash password');
      }

      try {
        const {
          rows: [row],
        } = await pool.query(
          `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
           RETURNING id::text, name, email, created_at`,
          [name, email, hash]
        );

        const token = jwtService.generateToken(row.id, row.email);
        writeJSON(res, 201, {
          token,
          user: {
            id: row.id,
            name: row.name,
            email: row.email,
          },
        });
      } catch (err) {
        if (isPostgresUniqueViolation(err)) {
          return respondValidationFailed(res, { email: 'already in use' });
        }
        console.error(JSON.stringify({ level: 'error', msg: 'register insert failed', err: String(err) }));
        return respondError(res, 500, 'could not create user');
      }
    },

    async login(req, res) {
      const body = req.body;
      if (!body || typeof body !== 'object') {
        return respondError(res, 400, 'invalid json');
      }

      const { fields, email, password } = validateLogin(body);
      if (Object.keys(fields).length > 0) {
        return respondValidationFailed(res, fields);
      }

      let row;
      try {
        const result = await pool.query(
          `SELECT id::text, name, email, password_hash FROM users WHERE email = $1`,
          [email]
        );
        row = result.rows[0];
      } catch {
        return respondError(res, 500, 'could not load user');
      }

      if (!row) {
        return respondError(res, 401, 'unauthorized');
      }

      const ok = await checkPassword(row.password_hash, password);
      if (!ok) {
        return respondError(res, 401, 'unauthorized');
      }

      try {
        const token = jwtService.generateToken(row.id, row.email);
        writeJSON(res, 200, {
          token,
          user: {
            id: row.id,
            name: row.name,
            email: row.email,
          },
        });
      } catch {
        return respondError(res, 500, 'could not issue token');
      }
    },
  };
}
