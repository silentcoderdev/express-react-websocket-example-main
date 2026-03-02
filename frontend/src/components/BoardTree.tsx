"use client";

import { BoardNode } from "@/lib/types";

type DropTarget = number | "root" | null;

interface BoardTreeProps {
  boards: BoardNode[];
  selectedBoardId: number | null;
  draggedBoardId: number | null;
  activeDropTarget: DropTarget;
  deletingBoardId: number | null;
  isBusy: boolean;
  canDropOnBoard: (boardId: number) => boolean;
  onSelectBoard: (boardId: number) => void;
  onStartDraggingBoard: (boardId: number) => void;
  onEndDraggingBoard: () => void;
  onSetDropTarget: (target: DropTarget) => void;
  onDropOnBoard: (boardId: number) => void;
  onDropOnRoot: () => void;
  onCreateChild: (boardId: number) => void;
  onDeleteBoard: (board: BoardNode) => void;
}

interface BranchProps extends Omit<BoardTreeProps, "boards" | "onDropOnRoot"> {
  board: BoardNode;
}

const getChildLabel = (childCount: number): string => {
  if (childCount === 0) {
    return "Leaf board";
  }

  if (childCount === 1) {
    return "1 direct child";
  }

  return `${childCount} direct children`;
};

const BoardBranch = ({
  board,
  selectedBoardId,
  draggedBoardId,
  activeDropTarget,
  deletingBoardId,
  isBusy,
  canDropOnBoard,
  onSelectBoard,
  onStartDraggingBoard,
  onEndDraggingBoard,
  onSetDropTarget,
  onDropOnBoard,
  onCreateChild,
  onDeleteBoard,
}: BranchProps) => {
  const isSelected = board.id === selectedBoardId;
  const isDragged = board.id === draggedBoardId;
  const isDeleting = deletingBoardId === board.id;
  const acceptsDrop = canDropOnBoard(board.id);
  const isActiveDropTarget = activeDropTarget === board.id && acceptsDrop;

  return (
    <div
      data-testid={`board-drop-target-${board.id}`}
      onDragOver={(event) => {
        if (!acceptsDrop || isBusy) {
          return;
        }

        event.preventDefault();
        event.stopPropagation();

        if (event.dataTransfer) {
          event.dataTransfer.dropEffect = "move";
        }

        onSetDropTarget(board.id);
      }}
      onDragLeave={() => {
        if (activeDropTarget === board.id) {
          onSetDropTarget(null);
        }
      }}
      onDrop={(event) => {
        if (!acceptsDrop || isBusy) {
          return;
        }

        event.preventDefault();
        event.stopPropagation();
        onDropOnBoard(board.id);
      }}
      className={`rounded-3xl border p-4 transition-colors ${
        isActiveDropTarget
          ? "border-emerald-300 bg-emerald-50/90 shadow-[0_18px_50px_rgba(16,185,129,0.14)]"
          : isSelected
            ? "border-amber-300 bg-amber-50/90 shadow-[0_18px_50px_rgba(217,119,6,0.12)]"
            : "border-slate-200/80 bg-white/85"
      }`}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <button
          type="button"
          onClick={() => onSelectBoard(board.id)}
          className="flex-1 text-left"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-900 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-white">
              L{board.depth}
            </span>
            <span className="text-lg font-semibold text-slate-900">{board.name}</span>
          </div>
          <p className="mt-2 text-sm text-slate-500">
            {board.parentId === null ? "Root board" : "Nested board"} -{" "}
            {getChildLabel(board.children.length)}
          </p>
        </button>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-label={`Drag ${board.name}`}
            draggable={!isBusy}
            onDragStart={(event) => {
              if (event.dataTransfer) {
                event.dataTransfer.effectAllowed = "move";
              }

              onStartDraggingBoard(board.id);
            }}
            onDragEnd={onEndDraggingBoard}
            disabled={isBusy}
            className={`rounded-full border px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
              isDragged
                ? "border-emerald-300 bg-emerald-100 text-emerald-700"
                : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:text-slate-900"
            }`}
          >
            Drag
          </button>
          <button
            type="button"
            onClick={() => onCreateChild(board.id)}
            disabled={isBusy}
            className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-amber-300 hover:text-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Add Child
          </button>
          <button
            type="button"
            onClick={() => onDeleteBoard(board)}
            disabled={isBusy}
            className="rounded-full bg-rose-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDeleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>

      {board.children.length > 0 ? (
        <div className="mt-4 border-l border-dashed border-slate-300 pl-4">
          <div className="space-y-3">
            {board.children.map((childBoard) => (
              <BoardBranch
                key={childBoard.id}
                board={childBoard}
                selectedBoardId={selectedBoardId}
                draggedBoardId={draggedBoardId}
                activeDropTarget={activeDropTarget}
                deletingBoardId={deletingBoardId}
                isBusy={isBusy}
                canDropOnBoard={canDropOnBoard}
                onSelectBoard={onSelectBoard}
                onStartDraggingBoard={onStartDraggingBoard}
                onEndDraggingBoard={onEndDraggingBoard}
                onSetDropTarget={onSetDropTarget}
                onDropOnBoard={onDropOnBoard}
                onCreateChild={onCreateChild}
                onDeleteBoard={onDeleteBoard}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default function BoardTree({
  boards,
  selectedBoardId,
  draggedBoardId,
  activeDropTarget,
  deletingBoardId,
  isBusy,
  canDropOnBoard,
  onSelectBoard,
  onStartDraggingBoard,
  onEndDraggingBoard,
  onSetDropTarget,
  onDropOnBoard,
  onDropOnRoot,
  onCreateChild,
  onDeleteBoard,
}: BoardTreeProps) {
  if (boards.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center">
        <h3 className="text-lg font-semibold text-slate-900">No boards yet</h3>
        <p className="mt-2 text-sm text-slate-500">
          Create a root board to start building the hierarchy.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div
        data-testid="board-drop-target-root"
        onDragOver={(event) => {
          if (draggedBoardId === null || isBusy) {
            return;
          }

          event.preventDefault();
          event.stopPropagation();

          if (event.dataTransfer) {
            event.dataTransfer.dropEffect = "move";
          }

          onSetDropTarget("root");
        }}
        onDragLeave={() => {
          if (activeDropTarget === "root") {
            onSetDropTarget(null);
          }
        }}
        onDrop={(event) => {
          if (draggedBoardId === null || isBusy) {
            return;
          }

          event.preventDefault();
          event.stopPropagation();
          onDropOnRoot();
        }}
        className={`rounded-3xl border border-dashed px-5 py-4 text-sm transition ${
          activeDropTarget === "root"
            ? "border-emerald-300 bg-emerald-50 text-emerald-700"
            : "border-slate-300 bg-slate-50/80 text-slate-500"
        }`}
      >
        Drop here to move a board to the root level.
      </div>

      {boards.map((board) => (
        <BoardBranch
          key={board.id}
          board={board}
          selectedBoardId={selectedBoardId}
          draggedBoardId={draggedBoardId}
          activeDropTarget={activeDropTarget}
          deletingBoardId={deletingBoardId}
          isBusy={isBusy}
          canDropOnBoard={canDropOnBoard}
          onSelectBoard={onSelectBoard}
          onStartDraggingBoard={onStartDraggingBoard}
          onEndDraggingBoard={onEndDraggingBoard}
          onSetDropTarget={onSetDropTarget}
          onDropOnBoard={onDropOnBoard}
          onCreateChild={onCreateChild}
          onDeleteBoard={onDeleteBoard}
        />
      ))}
    </div>
  );
}
