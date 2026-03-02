import Database from "better-sqlite3";
import { mkdirSync } from "fs";
import { dirname } from "path";

export type DatabaseClient = Database.Database;

export const createDatabase = (databasePath: string): DatabaseClient => {
  if (databasePath !== ":memory:") {
    mkdirSync(dirname(databasePath), { recursive: true });
  }

  const db = new Database(databasePath);
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE IF NOT EXISTS boards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      parent_id INTEGER REFERENCES boards(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_boards_parent_id ON boards(parent_id);
  `);

  return db;
};
