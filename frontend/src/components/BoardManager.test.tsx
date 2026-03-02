import React, { ReactNode } from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BoardManager from "./BoardManager";
import { BoardTreeResponse } from "@/lib/types";

const fetchBoardTreeMock = vi.fn();
const createBoardRequestMock = vi.fn();
const moveBoardRequestMock = vi.fn();
const deleteBoardRequestMock = vi.fn();

vi.mock("@/hooks/useBoardEvents", () => ({
  useBoardEvents: () => "connected",
}));

vi.mock("@/lib/api", () => ({
  BOARD_QUERY_KEY: ["boards"],
  fetchBoardTree: (...args: unknown[]) => fetchBoardTreeMock(...args),
  createBoardRequest: (...args: unknown[]) => createBoardRequestMock(...args),
  moveBoardRequest: (...args: unknown[]) => moveBoardRequestMock(...args),
  deleteBoardRequest: (...args: unknown[]) => deleteBoardRequestMock(...args),
  getApiErrorMessage: (error: unknown) =>
    error instanceof Error ? error.message : "Request failed. Please try again.",
}));

const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
      mutations: {
        retry: false,
      },
    },
  });

const renderWithProviders = (children: ReactNode) => {
  const queryClient = createQueryClient();

  return render(
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

const emptyTreeResponse: BoardTreeResponse = {
  data: [],
  meta: {
    totalBoards: 0,
    maxDepth: 10,
  },
};

const populatedTreeResponse: BoardTreeResponse = {
  data: [
    {
      id: 1,
      name: "Source",
      parentId: null,
      createdAt: "2026-03-02T12:00:00.000Z",
      updatedAt: "2026-03-02T12:00:00.000Z",
      depth: 1,
      children: [
        {
          id: 3,
          name: "Nested Child",
          parentId: 1,
          createdAt: "2026-03-02T12:00:00.000Z",
          updatedAt: "2026-03-02T12:00:00.000Z",
          depth: 2,
          children: [],
        },
      ],
    },
    {
      id: 2,
      name: "Target",
      parentId: null,
      createdAt: "2026-03-02T12:00:00.000Z",
      updatedAt: "2026-03-02T12:00:00.000Z",
      depth: 1,
      children: [],
    },
  ],
  meta: {
    totalBoards: 3,
    maxDepth: 10,
  },
};

const createDragTransfer = () =>
  ({
    effectAllowed: "move",
    dropEffect: "move",
    setData: vi.fn(),
    getData: vi.fn(),
  }) as unknown as DataTransfer;

describe("BoardManager", () => {
  beforeEach(() => {
    fetchBoardTreeMock.mockReset();
    createBoardRequestMock.mockReset();
    moveBoardRequestMock.mockReset();
    deleteBoardRequestMock.mockReset();
    fetchBoardTreeMock.mockResolvedValue(emptyTreeResponse);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("creates a board from the create form", async () => {
    createBoardRequestMock.mockResolvedValue({
      id: 10,
      name: "Shot List",
      parentId: null,
      createdAt: "2026-03-02T12:00:00.000Z",
      updatedAt: "2026-03-02T12:00:00.000Z",
    });

    renderWithProviders(<BoardManager />);

    await screen.findByText("No boards yet");

    await userEvent.type(screen.getByLabelText("Board name"), "Shot List");
    await userEvent.click(screen.getByRole("button", { name: "Create Board" }));

    await waitFor(() => {
      expect(createBoardRequestMock).toHaveBeenCalledTimes(1);
    });

    expect(createBoardRequestMock.mock.calls[0][0]).toEqual({
      name: "Shot List",
      parentId: null,
    });

    expect(await screen.findByText('Created "Shot List".')).toBeInTheDocument();
  });

  it("moves a board through drag and drop", async () => {
    fetchBoardTreeMock.mockResolvedValue(populatedTreeResponse);
    moveBoardRequestMock.mockResolvedValue({
      id: 1,
      name: "Source",
      parentId: 2,
      createdAt: "2026-03-02T12:00:00.000Z",
      updatedAt: "2026-03-02T12:05:00.000Z",
    });

    renderWithProviders(<BoardManager />);

    await screen.findByTestId("board-drop-target-1");

    const dataTransfer = createDragTransfer();
    const sourceHandle = screen.getByLabelText("Drag Source");
    const targetCard = screen.getByTestId("board-drop-target-2");

    fireEvent.dragStart(sourceHandle, { dataTransfer });
    fireEvent.dragOver(targetCard, { dataTransfer });
    fireEvent.drop(targetCard, { dataTransfer });

    await waitFor(() => {
      expect(moveBoardRequestMock).toHaveBeenCalledTimes(1);
    });

    expect(moveBoardRequestMock.mock.calls[0][0]).toEqual({
      boardId: 1,
      parentId: 2,
    });

    expect(await screen.findByText('Moved "Source".')).toBeInTheDocument();
  });

  it("deletes a board and confirms cascade messaging", async () => {
    fetchBoardTreeMock.mockResolvedValue(populatedTreeResponse);
    deleteBoardRequestMock.mockResolvedValue({
      boardId: 1,
      deletedBoardIds: [1, 3],
    });

    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    renderWithProviders(<BoardManager />);

    const sourceCard = await screen.findByTestId("board-drop-target-1");
    await userEvent.click(
      within(sourceCard).getAllByRole("button", { name: "Delete" })[0]
    );

    expect(confirmSpy).toHaveBeenCalledWith(
      'Delete "Source" and its 1 nested board?'
    );

    await waitFor(() => {
      expect(deleteBoardRequestMock).toHaveBeenCalledTimes(1);
    });

    expect(deleteBoardRequestMock.mock.calls[0][0]).toBe(1);

    expect(await screen.findByText("Deleted 2 boards.")).toBeInTheDocument();
  });
});
