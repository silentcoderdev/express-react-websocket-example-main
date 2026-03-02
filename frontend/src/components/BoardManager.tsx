"use client";

import { FormEvent, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import BoardTree from "@/components/BoardTree";
import { useBoardEvents } from "@/hooks/useBoardEvents";
import {
  BOARD_QUERY_KEY,
  createBoardRequest,
  deleteBoardRequest,
  fetchBoardTree,
  getApiErrorMessage,
  moveBoardRequest,
} from "@/lib/api";
import {
  collectSubtreeIds,
  countSubtreeNodes,
  findBoard,
  flattenBoards,
} from "@/lib/boardTree";
import { BoardNode } from "@/lib/types";

type NoticeTone = "success" | "error";
type DropTarget = number | "root" | null;

interface Notice {
  tone: NoticeTone;
  message: string;
}

const ROOT_VALUE = "root";
const EMPTY_BOARDS: BoardNode[] = [];
const EMPTY_ID_SET = new Set<number>();

const toParentId = (value: string): number | null =>
  value === ROOT_VALUE ? null : Number(value);

const getSyncLabel = (status: ReturnType<typeof useBoardEvents>): string => {
  if (status === "connected") {
    return "Live sync on";
  }

  if (status === "connecting") {
    return "Connecting";
  }

  if (status === "disconnected") {
    return "Reconnecting";
  }

  return "Sync issue";
};

const getSyncStyles = (status: ReturnType<typeof useBoardEvents>): string => {
  if (status === "connected") {
    return "bg-emerald-100 text-emerald-700";
  }

  if (status === "connecting") {
    return "bg-amber-100 text-amber-700";
  }

  if (status === "disconnected") {
    return "bg-orange-100 text-orange-700";
  }

  return "bg-rose-100 text-rose-700";
};

export default function BoardManager() {
  const queryClient = useQueryClient();
  const syncStatus = useBoardEvents();
  const [selectedBoardId, setSelectedBoardId] = useState<number | null>(null);
  const [createName, setCreateName] = useState("");
  const [createParentId, setCreateParentId] = useState(ROOT_VALUE);
  const [moveBoardId, setMoveBoardId] = useState("");
  const [moveParentId, setMoveParentId] = useState(ROOT_VALUE);
  const [draggedBoardId, setDraggedBoardId] = useState<number | null>(null);
  const [activeDropTarget, setActiveDropTarget] = useState<DropTarget>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const boardQuery = useQuery({
    queryKey: BOARD_QUERY_KEY,
    queryFn: fetchBoardTree,
  });

  const boards = boardQuery.data?.data ?? EMPTY_BOARDS;
  const totalBoards = boardQuery.data?.meta.totalBoards ?? 0;
  const maxDepth = boardQuery.data?.meta.maxDepth ?? 10;
  const selectedBoard =
    selectedBoardId === null ? null : findBoard(boards, selectedBoardId);
  const parentOptions = flattenBoards(boards);
  const moveSource = moveBoardId ? findBoard(boards, Number(moveBoardId)) : null;
  const blockedParentIds = moveSource
    ? new Set(collectSubtreeIds(moveSource))
    : new Set<number>();
  const draggedBoard =
    draggedBoardId === null ? null : findBoard(boards, draggedBoardId);
  const dragBlockedParentIds = draggedBoard
    ? new Set(collectSubtreeIds(draggedBoard))
    : EMPTY_ID_SET;
  const moveTargetOptions = flattenBoards(boards, blockedParentIds);

  useEffect(() => {
    if (selectedBoardId !== null && !selectedBoard) {
      setSelectedBoardId(null);
    }
  }, [selectedBoard, selectedBoardId]);

  useEffect(() => {
    if (draggedBoardId !== null && !draggedBoard) {
      setDraggedBoardId(null);
      setActiveDropTarget(null);
    }
  }, [draggedBoard, draggedBoardId]);

  useEffect(() => {
    if (createParentId === ROOT_VALUE) {
      return;
    }

    if (!findBoard(boards, Number(createParentId))) {
      setCreateParentId(ROOT_VALUE);
    }
  }, [boards, createParentId]);

  useEffect(() => {
    if (!moveBoardId) {
      return;
    }

    if (!findBoard(boards, Number(moveBoardId))) {
      setMoveBoardId("");
      setMoveParentId(ROOT_VALUE);
    }
  }, [boards, moveBoardId]);

  useEffect(() => {
    if (moveParentId === ROOT_VALUE) {
      return;
    }

    const candidateParentId = Number(moveParentId);
    const nextBlockedParentIds = moveSource
      ? new Set(collectSubtreeIds(moveSource))
      : EMPTY_ID_SET;

    if (
      !findBoard(boards, candidateParentId) ||
      nextBlockedParentIds.has(candidateParentId)
    ) {
      setMoveParentId(ROOT_VALUE);
    }
  }, [boards, moveParentId, moveSource]);

  const resetDragState = () => {
    setDraggedBoardId(null);
    setActiveDropTarget(null);
  };

  const createMutation = useMutation({
    mutationFn: createBoardRequest,
    onSuccess: async (board) => {
      setCreateName("");
      setSelectedBoardId(board.id);
      setMoveBoardId(String(board.id));
      setMoveParentId(
        board.parentId === null ? ROOT_VALUE : String(board.parentId)
      );
      setNotice({
        tone: "success",
        message: `Created "${board.name}".`,
      });
      await queryClient.invalidateQueries({
        queryKey: BOARD_QUERY_KEY,
      });
    },
    onError: (error) => {
      setNotice({
        tone: "error",
        message: getApiErrorMessage(error),
      });
    },
  });

  const moveMutation = useMutation({
    mutationFn: moveBoardRequest,
    onSuccess: async (board) => {
      resetDragState();
      setSelectedBoardId(board.id);
      setMoveBoardId(String(board.id));
      setMoveParentId(
        board.parentId === null ? ROOT_VALUE : String(board.parentId)
      );
      setNotice({
        tone: "success",
        message: `Moved "${board.name}".`,
      });
      await queryClient.invalidateQueries({
        queryKey: BOARD_QUERY_KEY,
      });
    },
    onError: (error) => {
      resetDragState();
      setNotice({
        tone: "error",
        message: getApiErrorMessage(error),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteBoardRequest,
    onSuccess: async (result) => {
      if (
        selectedBoardId !== null &&
        result.deletedBoardIds.includes(selectedBoardId)
      ) {
        setSelectedBoardId(null);
      }

      if (moveBoardId && result.deletedBoardIds.includes(Number(moveBoardId))) {
        setMoveBoardId("");
        setMoveParentId(ROOT_VALUE);
      }

      if (
        createParentId !== ROOT_VALUE &&
        result.deletedBoardIds.includes(Number(createParentId))
      ) {
        setCreateParentId(ROOT_VALUE);
      }

      setNotice({
        tone: "success",
        message:
          result.deletedBoardIds.length > 1
            ? `Deleted ${result.deletedBoardIds.length} boards.`
            : "Deleted 1 board.",
      });
      await queryClient.invalidateQueries({
        queryKey: BOARD_QUERY_KEY,
      });
    },
    onError: (error) => {
      setNotice({
        tone: "error",
        message: getApiErrorMessage(error),
      });
    },
  });

  const isBusy =
    createMutation.isPending || moveMutation.isPending || deleteMutation.isPending;

  const selectBoard = (boardId: number) => {
    const board = findBoard(boards, boardId);
    setSelectedBoardId(boardId);
    setMoveBoardId(String(boardId));
    setCreateParentId(String(boardId));
    setMoveParentId(
      board && board.parentId !== null ? String(board.parentId) : ROOT_VALUE
    );
    setNotice(null);
  };

  const startDraggingBoard = (boardId: number) => {
    if (isBusy) {
      return;
    }

    const board = findBoard(boards, boardId);

    setSelectedBoardId(boardId);
    setCreateParentId(String(boardId));
    setMoveBoardId(String(boardId));
    setMoveParentId(
      board && board.parentId !== null ? String(board.parentId) : ROOT_VALUE
    );
    setDraggedBoardId(boardId);
    setActiveDropTarget(null);
    setNotice({
      tone: "success",
      message:
        "Drag the board onto another board to nest it, or use the root drop zone.",
    });
  };

  const endDraggingBoard = () => {
    resetDragState();
  };

  const canDropOnBoard = (boardId: number) =>
    draggedBoardId !== null && !dragBlockedParentIds.has(boardId);

  const moveDraggedBoard = (parentId: number | null) => {
    if (draggedBoardId === null || isBusy) {
      return;
    }

    moveMutation.mutate({
      boardId: draggedBoardId,
      parentId,
    });
  };

  const dropOnBoard = (boardId: number) => {
    if (!canDropOnBoard(boardId)) {
      return;
    }

    setActiveDropTarget(boardId);
    moveDraggedBoard(boardId);
  };

  const dropOnRoot = () => {
    if (draggedBoardId === null) {
      return;
    }

    setActiveDropTarget("root");
    moveDraggedBoard(null);
  };

  const focusCreateChild = (boardId: number) => {
    setSelectedBoardId(boardId);
    setCreateParentId(String(boardId));
    setNotice({
      tone: "success",
      message: "Create form is set to add a child under the selected board.",
    });
  };

  const deleteBoard = (board: BoardNode) => {
    const nestedBoardCount = countSubtreeNodes(board) - 1;
    const confirmationMessage =
      nestedBoardCount > 0
        ? `Delete "${board.name}" and its ${nestedBoardCount} nested board${
            nestedBoardCount === 1 ? "" : "s"
          }?`
        : `Delete "${board.name}"?`;

    if (!window.confirm(confirmationMessage)) {
      return;
    }

    deleteMutation.mutate(board.id);
  };

  const handleCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedName = createName.trim();

    if (!normalizedName) {
      setNotice({
        tone: "error",
        message: "Board name is required.",
      });
      return;
    }

    createMutation.mutate({
      name: normalizedName,
      parentId: toParentId(createParentId),
    });
  };

  const handleMove = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!moveBoardId) {
      setNotice({
        tone: "error",
        message: "Select a board to move first.",
      });
      return;
    }

    moveMutation.mutate({
      boardId: Number(moveBoardId),
      parentId: toParentId(moveParentId),
    });
  };

  return (
    <main className="min-h-screen px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <section className="rounded-[2rem] border border-white/70 bg-white/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.12)] backdrop-blur xl:p-8">
          <div className="flex flex-col gap-8 xl:flex-row xl:items-end xl:justify-between">
            <div className="max-w-3xl">
              <p className="text-sm font-semibold uppercase tracking-[0.28em] text-amber-700">
                Air Challenge
              </p>
              <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
                Board Hierarchy Manager
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
                Create, nest, move, and remove boards while keeping the tree
                within a safe depth limit. Updates propagate over sockets so open
                tabs stay aligned.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-3xl bg-slate-950 px-5 py-4 text-white">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-300">
                  Boards
                </p>
                <p className="mt-2 text-3xl font-semibold">{totalBoards}</p>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-white px-5 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                  Max Depth
                </p>
                <p className="mt-2 text-3xl font-semibold text-slate-900">
                  {maxDepth}
                </p>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-white px-5 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                  Sync
                </p>
                <p
                  className={`mt-2 inline-flex rounded-full px-3 py-1 text-sm font-semibold ${getSyncStyles(
                    syncStatus
                  )}`}
                >
                  {getSyncLabel(syncStatus)}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(340px,0.95fr)]">
          <div className="rounded-[2rem] border border-white/70 bg-white/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur">
            <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-2xl font-semibold text-slate-950">
                  Current hierarchy
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Select a board to stage moves or quickly add child boards.
                </p>
              </div>
              <button
                type="button"
                onClick={() => boardQuery.refetch()}
                disabled={boardQuery.isFetching}
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {boardQuery.isFetching ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            {selectedBoard ? (
              <div className="mt-5 rounded-3xl bg-slate-950 px-5 py-4 text-white">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-300">
                  Selected board
                </p>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xl font-semibold">{selectedBoard.name}</p>
                  <p className="text-sm text-slate-300">
                    Level {selectedBoard.depth}
                    {selectedBoard.parentId === null ? " - Root" : " - Nested"}
                  </p>
                </div>
              </div>
            ) : null}

            <div className="mt-6">
              {boardQuery.isPending ? (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50/80 p-8 text-center text-sm text-slate-500">
                  Loading boards...
                </div>
              ) : boardQuery.isError ? (
                <div className="rounded-3xl border border-rose-200 bg-rose-50/80 p-6 text-sm text-rose-700">
                  {getApiErrorMessage(boardQuery.error)}
                </div>
              ) : (
                <BoardTree
                  boards={boards}
                  selectedBoardId={selectedBoardId}
                  draggedBoardId={draggedBoardId}
                  activeDropTarget={activeDropTarget}
                  deletingBoardId={
                    deleteMutation.isPending ? deleteMutation.variables : null
                  }
                  isBusy={isBusy}
                  canDropOnBoard={canDropOnBoard}
                  onSelectBoard={selectBoard}
                  onStartDraggingBoard={startDraggingBoard}
                  onEndDraggingBoard={endDraggingBoard}
                  onSetDropTarget={setActiveDropTarget}
                  onDropOnBoard={dropOnBoard}
                  onDropOnRoot={dropOnRoot}
                  onCreateChild={focusCreateChild}
                  onDeleteBoard={deleteBoard}
                />
              )}
            </div>
          </div>

          <div className="space-y-6">
            {notice ? (
              <div
                className={`rounded-3xl px-5 py-4 text-sm font-medium ${
                  notice.tone === "success"
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-rose-50 text-rose-700"
                }`}
              >
                {notice.message}
              </div>
            ) : null}

            <section className="rounded-[2rem] border border-white/70 bg-white/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur">
              <div className="border-b border-slate-200 pb-5">
                <h2 className="text-2xl font-semibold text-slate-950">
                  Create board
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Create a root board or attach a new board to an existing
                  parent.
                </p>
              </div>

              <form onSubmit={handleCreate} className="mt-5 space-y-4">
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">
                    Board name
                  </span>
                  <input
                    value={createName}
                    onChange={(event) => setCreateName(event.target.value)}
                    placeholder="e.g. 2026 spring campaign"
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-900 outline-none transition focus:border-amber-300 focus:ring-4 focus:ring-amber-100"
                  />
                </label>

                <label className="block">
                  <span className="text-sm font-medium text-slate-700">
                    Parent board
                  </span>
                  <select
                    value={createParentId}
                    onChange={(event) => setCreateParentId(event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-900 outline-none transition focus:border-amber-300 focus:ring-4 focus:ring-amber-100"
                  >
                    <option value={ROOT_VALUE}>Root</option>
                    {parentOptions.map((board) => (
                      <option key={board.id} value={board.id}>
                        {board.label}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="w-full rounded-2xl bg-slate-950 px-5 py-3 text-base font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {createMutation.isPending ? "Creating..." : "Create Board"}
                </button>
              </form>
            </section>

            <section className="rounded-[2rem] border border-white/70 bg-white/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur">
              <div className="border-b border-slate-200 pb-5">
                <h2 className="text-2xl font-semibold text-slate-950">
                  Move board
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Re-parent a board without violating the hierarchy depth.
                </p>
              </div>

              <form onSubmit={handleMove} className="mt-5 space-y-4">
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">
                    Board to move
                  </span>
                  <select
                    value={moveBoardId}
                    onChange={(event) => setMoveBoardId(event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-900 outline-none transition focus:border-amber-300 focus:ring-4 focus:ring-amber-100"
                  >
                    <option value="">Select a board</option>
                    {parentOptions.map((board) => (
                      <option key={board.id} value={board.id}>
                        {board.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-sm font-medium text-slate-700">
                    New parent
                  </span>
                  <select
                    value={moveParentId}
                    onChange={(event) => setMoveParentId(event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-900 outline-none transition focus:border-amber-300 focus:ring-4 focus:ring-amber-100"
                  >
                    <option value={ROOT_VALUE}>Root</option>
                    {moveTargetOptions.map((board) => (
                      <option key={board.id} value={board.id}>
                        {board.label}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="submit"
                  disabled={moveMutation.isPending}
                  className="w-full rounded-2xl bg-amber-500 px-5 py-3 text-base font-semibold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {moveMutation.isPending ? "Moving..." : "Move Board"}
                </button>
              </form>
            </section>
          </div>
        </section>
      </div>
    </main>
  );
}
