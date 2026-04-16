import { respondError } from '../responses.js';

export function requireAuth(jwtService) {
  return function requireAuthMiddleware(req, res, next) {
    const authz = req.headers.authorization || '';
    const lower = authz.toLowerCase();
    if (!authz || !lower.startsWith('bearer ')) {
      return respondError(res, 401, 'unauthorized');
    }
    const raw = authz.slice(7).trim();
    if (!raw) {
      return respondError(res, 401, 'unauthorized');
    }
    try {
      const claims = jwtService.parseAndValidate(raw);
      const uid = String(claims.user_id || '').trim();
      if (!uid) {
        return respondError(res, 401, 'unauthorized');
      }
      req.userId = uid;
      req.userEmail = claims.email;
      next();
    } catch {
      respondError(res, 401, 'unauthorized');
    }
  };
}
