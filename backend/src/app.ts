import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import { HttpError } from "./errors/HttpError";
import { createBoardRouter } from "./routes/boards";
import { BoardService } from "./services/BoardService";

interface CreateBoardAppOptions {
  boardService: BoardService;
  allowedOrigins: string[];
}

export const createBoardApp = ({
  boardService,
  allowedOrigins,
}: CreateBoardAppOptions) => {
  const app = express();

  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
    })
  );

  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      maxDepth: boardService.maxDepth,
    });
  });

  app.use("/api", createBoardRouter(boardService));

  app.use(
    (
      error: Error,
      _req: Request,
      res: Response,
      _next: NextFunction
    ) => {
      if (error instanceof HttpError) {
        res.status(error.statusCode).json({
          error: {
            code: error.code,
            message: error.message,
          },
        });
        return;
      }

      if (error instanceof SyntaxError) {
        res.status(400).json({
          error: {
            code: "invalid_json",
            message: "Request body must contain valid JSON.",
          },
        });
        return;
      }

      console.error(error);
      res.status(500).json({
        error: {
          code: "internal_server_error",
          message: "An unexpected error occurred.",
        },
      });
    }
  );

  return app;
};
