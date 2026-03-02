import { DatabaseClient } from "../db/createDatabase";
import { BoardMutationInput, BoardRecord } from "../types/board";

interface BoardRow {
  id: number;
  name: string;
  parent_id: number | null;
  created_at: string;
  updated_at: string;
}

const mapRowToBoard = (row: BoardRow): BoardRecord => ({
  id: row.id,
  name: row.name,
  parentId: row.parent_id,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export class BoardRepository {
  constructor(private readonly db: DatabaseClient) {}

  list(): BoardRecord[] {
    const rows = this.db
      .prepare(
        `
          SELECT id, name, parent_id, created_at, updated_at
          FROM boards
          ORDER BY created_at ASC, id ASC
        `
      )
      .all() as BoardRow[];

    return rows.map(mapRowToBoard);
  }

  findById(id: number): BoardRecord | null {
    const row = this.db
      .prepare(
        `
          SELECT id, name, parent_id, created_at, updated_at
          FROM boards
          WHERE id = ?
        `
      )
      .get(id) as BoardRow | undefined;

    return row ? mapRowToBoard(row) : null;
  }

  create(input: BoardMutationInput): BoardRecord {
    const now = new Date().toISOString();
    const result = this.db
      .prepare(
        `
          INSERT INTO boards (name, parent_id, created_at, updated_at)
          VALUES (?, ?, ?, ?)
        `
      )
      .run(input.name, input.parentId, now, now);

    return this.findById(Number(result.lastInsertRowid)) as BoardRecord;
  }

  updateParent(id: number, parentId: number | null): BoardRecord {
    const now = new Date().toISOString();

    this.db
      .prepare(
        `
          UPDATE boards
          SET parent_id = ?, updated_at = ?
          WHERE id = ?
        `
      )
      .run(parentId, now, id);

    return this.findById(id) as BoardRecord;
  }

  delete(id: number): void {
    this.db.prepare(`DELETE FROM boards WHERE id = ?`).run(id);
  }
}
