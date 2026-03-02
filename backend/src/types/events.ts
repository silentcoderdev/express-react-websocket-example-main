import { BoardRecord } from "./board";

export type BoardDomainEvent =
  | {
      type: "board.created";
      board: BoardRecord;
    }
  | {
      type: "board.moved";
      board: BoardRecord;
      previousParentId: number | null;
    }
  | {
      type: "board.deleted";
      boardId: number;
      deletedBoardIds: number[];
    };
