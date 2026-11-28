function mapAsset(row) {
    return {
        ...row,
        keywords: JSON.parse(row.keywords),
    };
}
export function haversineKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) *
            Math.cos((lat2 * Math.PI) / 180) *
            Math.sin(dLng / 2) *
            Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
export function listAssets(db) {
    const rows = db.prepare('SELECT * FROM assets ORDER BY code ASC').all();
    return rows.map(mapAsset);
}
export function resolveAsset(db, params) {
    const assets = listAssets(db);
    const query = params.q?.toLowerCase().trim() || '';
    // 1. Prefer direct code or keyword text match when location text is supplied
    if (query && query !== 'unmentioned') {
        for (const asset of assets) {
            if (query.includes(asset.code.toLowerCase())) {
                return { asset, distance_km: null, match_method: 'text' };
            }
            for (const kw of asset.keywords) {
                if (query.includes(kw.toLowerCase())) {
                    return { asset, distance_km: null, match_method: 'text' };
                }
            }
            if (query.includes(asset.section.toLowerCase())) {
                return { asset, distance_km: null, match_method: 'text' };
            }
        }
    }
    // 2. Fall back to nearest haversine coordinate match (within 25km)
    if (typeof params.lat === 'number' && typeof params.lng === 'number') {
        let best = null;
        let bestDist = Infinity;
        for (const asset of assets) {
            const dist = haversineKm(params.lat, params.lng, asset.lat, asset.lng);
            if (dist < bestDist) {
                bestDist = dist;
                best = asset;
            }
        }
        if (best && bestDist <= 25) {
            return {
                asset: best,
                distance_km: Number(bestDist.toFixed(2)),
                match_method: 'geo',
            };
        }
    }
    return { asset: null, distance_km: null, match_method: 'none' };
}
