import http from "http";
import { Server as SocketIOServer } from "socket.io";
import { createBoardApp } from "./app";
import { loadConfig } from "./config/env";
import { createDatabase } from "./db/createDatabase";
import { BoardEventBus } from "./events/BoardEventBus";
import { BoardRepository } from "./repositories/BoardRepository";
import { BoardService } from "./services/BoardService";

const config = loadConfig();
const database = createDatabase(config.databasePath);
const boardEvents = new BoardEventBus();
const boardRepository = new BoardRepository(database);
const boardService = new BoardService(
  boardRepository,
  config.maxBoardDepth,
  boardEvents
);
const app = createBoardApp({
  boardService,
  allowedOrigins: config.allowedOrigins,
});
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: config.allowedOrigins,
    methods: ["GET", "POST", "PATCH", "DELETE"],
    credentials: true,
  },
});

const unsubscribe = boardEvents.subscribe((event) => {
  io.emit("boards:changed", event);
});

io.on("connection", (socket) => {
  console.log(`Socket client connected: ${socket.id}`);

  socket.on("disconnect", () => {
    console.log(`Socket client disconnected: ${socket.id}`);
  });
});

server.listen(config.port, () => {
  console.log(
    `Board service listening on port ${config.port} (max depth ${config.maxBoardDepth})`
  );
});

const shutdown = () => {
  unsubscribe();
  io.close();
  server.close(() => {
    database.close();
    process.exit(0);
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
