export function writeJSON(res, status, body) {
  res.status(status).type('application/json').send(JSON.stringify(body));
}

export function respondError(res, status, msg) {
  writeJSON(res, status, { error: msg });
}

export function respondValidationFailed(res, fields) {
  writeJSON(res, 400, { error: 'validation failed', fields });
}

export function isPostgresUniqueViolation(err) {
  if (!err) return false;
  if (err.code === '23505') return true;
  const msg = String(err.message || '').toLowerCase();
  return msg.includes('duplicate key') || msg.includes('unique constraint');
}
