import { HttpError } from "../errors/HttpError";
import { BoardEventBus } from "../events/BoardEventBus";
import { BoardRepository } from "../repositories/BoardRepository";
import {
  BoardMoveInput,
  BoardMutationInput,
  BoardRecord,
  BoardTreeNode,
  BoardTreeResult,
  DeletedBoardResult,
} from "../types/board";

type ParentBucket = number | "root";

const ROOT_BUCKET = "root" as const;

const normalizeName = (value: string): string => value.trim();

const getParentBucket = (parentId: number | null): ParentBucket =>
  parentId === null ? ROOT_BUCKET : parentId;

const buildBoardLookup = (boards: BoardRecord[]): Map<number, BoardRecord> =>
  new Map(boards.map((board) => [board.id, board]));

const buildChildrenLookup = (
  boards: BoardRecord[]
): Map<ParentBucket, BoardRecord[]> => {
  const childrenByParent = new Map<ParentBucket, BoardRecord[]>();

  for (const board of boards) {
    const bucket = getParentBucket(board.parentId);
    const existingChildren = childrenByParent.get(bucket) ?? [];
    existingChildren.push(board);
    childrenByParent.set(bucket, existingChildren);
  }

  return childrenByParent;
};

const getBoardDepth = (
  board: BoardRecord,
  boardLookup: Map<number, BoardRecord>
): number => {
  let depth = 1;
  let currentBoard = board;

  while (currentBoard.parentId !== null) {
    const parentBoard = boardLookup.get(currentBoard.parentId);

    if (!parentBoard) {
      throw new HttpError(
        500,
        "hierarchy_integrity_error",
        "Board hierarchy is inconsistent."
      );
    }

    depth += 1;
    currentBoard = parentBoard;
  }

  return depth;
};

const getSubtreeHeight = (
  boardId: number,
  childrenLookup: Map<ParentBucket, BoardRecord[]>
): number => {
  const children = childrenLookup.get(boardId) ?? [];

  if (children.length === 0) {
    return 1;
  }

  return (
    1 +
    Math.max(
      ...children.map((childBoard) => getSubtreeHeight(childBoard.id, childrenLookup))
    )
  );
};

const collectSubtreeIds = (
  boardId: number,
  childrenLookup: Map<ParentBucket, BoardRecord[]>
): number[] => {
  const descendantIds = [boardId];
  const children = childrenLookup.get(boardId) ?? [];

  for (const childBoard of children) {
    descendantIds.push(...collectSubtreeIds(childBoard.id, childrenLookup));
  }

  return descendantIds;
};

const findNodeById = (
  tree: BoardTreeNode[],
  boardId: number
): BoardTreeNode | null => {
  for (const node of tree) {
    if (node.id === boardId) {
      return node;
    }

    const match = findNodeById(node.children, boardId);

    if (match) {
      return match;
    }
  }

  return null;
};

export class BoardService {
  constructor(
    private readonly boardRepository: BoardRepository,
    public readonly maxDepth: number,
    private readonly boardEvents?: BoardEventBus
  ) {}

  getHierarchy(): BoardTreeResult {
    const boards = this.boardRepository.list();
    const boardTree = this.buildTree(boards);

    return {
      tree: boardTree,
      totalBoards: boards.length,
    };
  }

  getSubtree(boardId: number): BoardTreeNode {
    const { tree } = this.getHierarchy();
    const board = findNodeById(tree, boardId);

    if (!board) {
      throw new HttpError(404, "board_not_found", "Board not found.");
    }

    return board;
  }

  createBoard(input: BoardMutationInput): BoardRecord {
    const name = normalizeName(input.name);

    if (!name) {
      throw new HttpError(400, "invalid_name", "Board name is required.");
    }

    if (name.length > 120) {
      throw new HttpError(
        400,
        "invalid_name",
        "Board name must be 120 characters or fewer."
      );
    }

    const boards = this.boardRepository.list();
    const boardLookup = buildBoardLookup(boards);

    if (input.parentId !== null) {
      const parentBoard = boardLookup.get(input.parentId);

      if (!parentBoard) {
        throw new HttpError(404, "parent_not_found", "Parent board not found.");
      }

      const parentDepth = getBoardDepth(parentBoard, boardLookup);

      if (parentDepth + 1 > this.maxDepth) {
        throw new HttpError(
          422,
          "max_depth_exceeded",
          `Boards cannot exceed a depth of ${this.maxDepth}.`
        );
      }
    }

    const board = this.boardRepository.create({
      name,
      parentId: input.parentId,
    });

    this.boardEvents?.publish({
      type: "board.created",
      board,
    });

    return board;
  }

  moveBoard(boardId: number, input: BoardMoveInput): BoardRecord {
    const boards = this.boardRepository.list();
    const boardLookup = buildBoardLookup(boards);
    const childrenLookup = buildChildrenLookup(boards);
    const board = boardLookup.get(boardId);

    if (!board) {
      throw new HttpError(404, "board_not_found", "Board not found.");
    }

    if (input.parentId === boardId) {
      throw new HttpError(
        409,
        "invalid_move",
        "A board cannot be moved into itself."
      );
    }

    const subtreeIds = new Set(collectSubtreeIds(boardId, childrenLookup));

    if (input.parentId !== null) {
      const nextParent = boardLookup.get(input.parentId);

      if (!nextParent) {
        throw new HttpError(404, "parent_not_found", "Parent board not found.");
      }

      if (subtreeIds.has(input.parentId)) {
        throw new HttpError(
          409,
          "invalid_move",
          "A board cannot be moved into one of its descendants."
        );
      }
    }

    const subtreeHeight = getSubtreeHeight(boardId, childrenLookup);

    if (input.parentId === null) {
      if (subtreeHeight > this.maxDepth) {
        throw new HttpError(
          422,
          "max_depth_exceeded",
          `Boards cannot exceed a depth of ${this.maxDepth}.`
        );
      }
    } else {
      const nextParent = boardLookup.get(input.parentId) as BoardRecord;
      const nextParentDepth = getBoardDepth(nextParent, boardLookup);

      if (nextParentDepth + subtreeHeight > this.maxDepth) {
        throw new HttpError(
          422,
          "max_depth_exceeded",
          `Boards cannot exceed a depth of ${this.maxDepth}.`
        );
      }
    }

    if (board.parentId === input.parentId) {
      return board;
    }

    const updatedBoard = this.boardRepository.updateParent(boardId, input.parentId);

    this.boardEvents?.publish({
      type: "board.moved",
      board: updatedBoard,
      previousParentId: board.parentId,
    });

    return updatedBoard;
  }

  deleteBoard(boardId: number): DeletedBoardResult {
    const boards = this.boardRepository.list();
    const boardLookup = buildBoardLookup(boards);

    if (!boardLookup.has(boardId)) {
      throw new HttpError(404, "board_not_found", "Board not found.");
    }

    const childrenLookup = buildChildrenLookup(boards);
    const deletedBoardIds = collectSubtreeIds(boardId, childrenLookup);
    this.boardRepository.delete(boardId);

    const result: DeletedBoardResult = {
      boardId,
      deletedBoardIds,
    };

    this.boardEvents?.publish({
      type: "board.deleted",
      boardId,
      deletedBoardIds,
    });

    return result;
  }

  private buildTree(boards: BoardRecord[]): BoardTreeNode[] {
    const childrenLookup = buildChildrenLookup(boards);

    const buildNode = (board: BoardRecord, depth: number): BoardTreeNode => ({
      ...board,
      depth,
      children: (childrenLookup.get(board.id) ?? []).map((childBoard) =>
        buildNode(childBoard, depth + 1)
      ),
    });

    return (childrenLookup.get(ROOT_BUCKET) ?? []).map((board) => buildNode(board, 1));
  }
}
