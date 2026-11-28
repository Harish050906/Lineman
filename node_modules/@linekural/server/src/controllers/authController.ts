import type { Request, Response } from 'express';
import { LoginInputSchema } from '@linekural/shared';
import { getDb } from '../db/database.js';
import { signToken } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

interface UserRow {
  id: string;
  name: string;
  lineman_id: string;
  role: 'lineman' | 'dispatcher' | 'admin';
  section_office: string;
  pin: string;
}

export function loginController(req: Request, res: Response): void {
  const parsed = LoginInputSchema.parse(req.body);
  const db = getDb();
  const user = db
    .prepare('SELECT * FROM users WHERE UPPER(lineman_id) = UPPER(?)')
    .get(parsed.user_id.trim()) as UserRow | undefined;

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

export function meController(req: Request, res: Response): void {
  res.json({ user: req.user });
}
