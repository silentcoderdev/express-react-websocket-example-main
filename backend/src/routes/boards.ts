import { Router } from "express";
import { HttpError } from "../errors/HttpError";
import { BoardService } from "../services/BoardService";

const parseBoardId = (rawValue: string): number => {
  const boardId = Number(rawValue);

  if (!Number.isInteger(boardId) || boardId <= 0) {
    throw new HttpError(400, "invalid_board_id", "Board id must be a positive integer.");
  }

  return boardId;
};

const parseOptionalParentId = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const parentId = Number(value);

  if (!Number.isInteger(parentId) || parentId <= 0) {
    throw new HttpError(
      400,
      "invalid_parent_id",
      "Parent board id must be a positive integer."
    );
  }

  return parentId;
};

export const createBoardRouter = (boardService: BoardService): Router => {
  const router = Router();

  router.get("/boards", (_req, res, next) => {
    try {
      const result = boardService.getHierarchy();

      res.json({
        data: result.tree,
        meta: {
          totalBoards: result.totalBoards,
          maxDepth: boardService.maxDepth,
        },
      });
    } catch (error) {
      next(error);
    }
  });

  router.get("/boards/:id", (req, res, next) => {
    try {
      const board = boardService.getSubtree(parseBoardId(req.params.id));

      res.json({
        data: board,
      });
    } catch (error) {
      next(error);
    }
  });

  router.post("/boards", (req, res, next) => {
    try {
      const board = boardService.createBoard({
        name: String(req.body?.name ?? ""),
        parentId: parseOptionalParentId(req.body?.parentId),
      });

      res.status(201).json({
        data: board,
      });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/boards/:id/move", (req, res, next) => {
    try {
      const board = boardService.moveBoard(parseBoardId(req.params.id), {
        parentId: parseOptionalParentId(req.body?.parentId),
      });

      res.json({
        data: board,
      });
    } catch (error) {
      next(error);
    }
  });

  router.delete("/boards/:id", (req, res, next) => {
    try {
      const result = boardService.deleteBoard(parseBoardId(req.params.id));

      res.json({
        data: result,
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
};
