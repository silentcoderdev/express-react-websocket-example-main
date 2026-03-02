export interface BoardSummary {
  id: number;
  name: string;
  parentId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface BoardNode extends BoardSummary {
  depth: number;
  children: BoardNode[];
}

export interface BoardOption {
  id: number;
  label: string;
  depth: number;
  parentId: number | null;
}

export interface BoardTreeResponse {
  data: BoardNode[];
  meta: {
    totalBoards: number;
    maxDepth: number;
  };
}

export interface DeleteBoardResponse {
  data: {
    boardId: number;
    deletedBoardIds: number[];
  };
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
  };
}

export type BoardEvent =
  | {
      type: "board.created";
      board: BoardSummary;
    }
  | {
      type: "board.moved";
      board: BoardSummary;
      previousParentId: number | null;
    }
  | {
      type: "board.deleted";
      boardId: number;
      deletedBoardIds: number[];
    };
