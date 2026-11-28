import Database from 'better-sqlite3';
export declare function createDatabase(dbPath?: string): Database.Database;
export declare function getDb(): Database.Database;
export declare function setDbForTest(db: Database.Database): void;
export declare function runMigrations(db: Database.Database): void;
