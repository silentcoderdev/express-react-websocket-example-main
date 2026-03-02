export interface BoardRecord {
  id: number;
  name: string;
  parentId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface BoardTreeNode extends BoardRecord {
  depth: number;
  children: BoardTreeNode[];
}

export interface BoardMutationInput {
  name: string;
  parentId: number | null;
}

export interface BoardMoveInput {
  parentId: number | null;
}

export interface BoardTreeResult {
  tree: BoardTreeNode[];
  totalBoards: number;
}

export interface DeletedBoardResult {
  boardId: number;
  deletedBoardIds: number[];
}
