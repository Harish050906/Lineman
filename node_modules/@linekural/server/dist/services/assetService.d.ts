import type Database from 'better-sqlite3';
import type { Asset } from '@linekural/shared';
export declare function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number;
export declare function listAssets(db: Database.Database): Asset[];
export declare function resolveAsset(db: Database.Database, params: {
    lat?: number | null;
    lng?: number | null;
    q?: string;
}): {
    asset: Asset | null;
    distance_km: number | null;
    match_method: 'text' | 'geo' | 'none';
};
