import jwt from 'jsonwebtoken';

export function createJWTService(secret) {
  return {
    generateToken(userId, email) {
      if (!secret || secret.length === 0) {
        throw new Error('JWT_SECRET is required');
      }
      return jwt.sign(
        { user_id: userId, email },
        secret,
        {
          expiresIn: '24h',
          issuer: 'taskflow',
          algorithm: 'HS256',
        }
      );
    },

    parseAndValidate(tokenStr) {
      return jwt.verify(tokenStr, secret, {
        algorithms: ['HS256'],
        issuer: 'taskflow',
      });
    },
  };
}
