import jwt from 'jsonwebtoken';
import { env } from '../lib/env.js';
export function signToken(user) {
    return jwt.sign(user, env.JWT_SECRET, { expiresIn: '12h' });
}
export function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization;
    const queryToken = typeof req.query.token === 'string' ? req.query.token : undefined;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : queryToken;
    if (!token) {
        res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication token required.' } });
        return;
    }
    try {
        const decoded = jwt.verify(token, env.JWT_SECRET);
        req.user = decoded;
        next();
    }
    catch {
        res.status(401).json({ error: { code: 'INVALID_TOKEN', message: 'Invalid or expired session token.' } });
    }
}
export function requireRole(allowedRoles) {
    return (req, res, next) => {
        if (!req.user) {
            res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } });
            return;
        }
        if (!allowedRoles.includes(req.user.role)) {
            res.status(403).json({
                error: {
                    code: 'FORBIDDEN',
                    message: `Role '${req.user.role}' is not authorized for this action.`,
                },
            });
            return;
        }
        next();
    };
}
