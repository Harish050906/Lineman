import { LoginInputSchema } from '@linekural/shared';
import { getDb } from '../db/database.js';
import { signToken } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
export function loginController(req, res) {
    const parsed = LoginInputSchema.parse(req.body);
    const db = getDb();
    const user = db
        .prepare('SELECT * FROM users WHERE UPPER(lineman_id) = UPPER(?)')
        .get(parsed.user_id.trim());
    if (!user || user.pin !== parsed.pin.trim()) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid Lineman/Dispatcher ID or PIN.');
    }
    const profile = {
        id: user.id,
        name: user.name,
        lineman_id: user.lineman_id,
        role: user.role,
        section_office: user.section_office,
    };
    const token = signToken(profile);
    res.json({ token, user: profile });
}
export function meController(req, res) {
    res.json({ user: req.user });
}
