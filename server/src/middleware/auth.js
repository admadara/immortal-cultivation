import { getUserById } from '../services/userService.js';
import { resolveAuthToken } from '../services/authToken.js';

function devHeaderAllowed() {
  return (
    process.env.ALLOW_DEV_USER_HEADER === '1' ||
    process.env.NODE_ENV !== 'production'
  );
}

export function requireUser(req, res, next) {
  const bearer = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7)
    : null;

  if (bearer) {
    const user = resolveAuthToken(bearer);
    if (!user) return res.status(401).json({ error: 'INVALID_TOKEN' });
    req.user = user;
    req.userId = user.id;
    req.authToken = bearer;
    return next();
  }

  if (!devHeaderAllowed()) {
    return res.status(401).json({ error: 'AUTH_REQUIRED' });
  }

  const id = Number(req.headers['x-user-id'] || req.body?.userId || req.query?.userId);
  if (!id) return res.status(401).json({ error: 'AUTH_REQUIRED' });
  const user = getUserById(id);
  if (!user) return res.status(401).json({ error: 'USER_NOT_FOUND' });
  req.user = user;
  req.userId = id;
  next();
}
