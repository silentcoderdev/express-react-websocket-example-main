import { BoardNode, BoardOption } from "./types";

export const findBoard = (
  boards: BoardNode[],
  boardId: number
): BoardNode | null => {
  for (const board of boards) {
    if (board.id === boardId) {
      return board;
    }

    const childMatch = findBoard(board.children, boardId);

    if (childMatch) {
      return childMatch;
    }
  }

  return null;
};

export const collectSubtreeIds = (board: BoardNode): number[] => {
  const descendantIds = [board.id];

  for (const childBoard of board.children) {
    descendantIds.push(...collectSubtreeIds(childBoard));
  }

  return descendantIds;
};

export const countSubtreeNodes = (board: BoardNode): number =>
  1 + board.children.reduce((total, childBoard) => total + countSubtreeNodes(childBoard), 0);

export const flattenBoards = (
  boards: BoardNode[],
  excludedIds = new Set<number>()
): BoardOption[] => {
  const options: BoardOption[] = [];

  const visit = (board: BoardNode) => {
    if (!excludedIds.has(board.id)) {
      options.push({
        id: board.id,
        label: `${"-- ".repeat(Math.max(board.depth - 1, 0))}${board.name}`,
        depth: board.depth,
        parentId: board.parentId,
      });
    }

    for (const childBoard of board.children) {
      visit(childBoard);
    }
  };

  for (const board of boards) {
    visit(board);
  }

  return options;
};
