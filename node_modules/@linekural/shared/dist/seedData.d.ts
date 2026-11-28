import type { Asset, GlossaryEntry, Ticket, User } from './schemas.js';
export declare const SEED_USERS: Array<User & {
    pin: string;
}>;
export declare const SEED_ASSETS: Asset[];
export declare const SEED_TICKETS: Ticket[];
export declare const SEED_GLOSSARY: GlossaryEntry[];
export declare const TN_FALLBACK_LOCALITIES: Array<{
    name: string;
    lat: number;
    lng: number;
}>;
