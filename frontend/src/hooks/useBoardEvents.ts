"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { io } from "socket.io-client";
import { BOARD_QUERY_KEY } from "@/lib/api";

export type BoardSyncStatus =
  | "connecting"
  | "connected"
  | "disconnected"
  | "error";

export const useBoardEvents = (): BoardSyncStatus => {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<BoardSyncStatus>("connecting");

  useEffect(() => {
    const socket = io(process.env.NEXT_PUBLIC_WS_URL || "http://localhost:3001", {
      path: "/socket.io",
      transports: ["websocket", "polling"],
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: 10,
    });

    const handleBoardChange = () => {
      queryClient.invalidateQueries({
        queryKey: BOARD_QUERY_KEY,
      });
    };

    socket.on("connect", () => {
      setStatus("connected");
    });

    socket.on("disconnect", () => {
      setStatus("disconnected");
    });

    socket.on("connect_error", () => {
      setStatus("error");
    });

    socket.on("boards:changed", handleBoardChange);

    return () => {
      socket.off("boards:changed", handleBoardChange);
      socket.disconnect();
    };
  }, [queryClient]);

  return status;
};
