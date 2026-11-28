import type { NextFunction, Request, Response } from 'express';
import type { Role } from '@linekural/shared';
export interface AuthUser {
    id: string;
    name: string;
    lineman_id: string;
    role: Role;
    section_office: string;
}
declare global {
    namespace Express {
        interface Request {
            user?: AuthUser;
        }
    }
}
export declare function signToken(user: AuthUser): string;
export declare function requireAuth(req: Request, res: Response, next: NextFunction): void;
export declare function requireRole(allowedRoles: Role[]): (req: Request, res: Response, next: NextFunction) => void;
