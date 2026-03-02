import axios from "axios";
import {
  ApiErrorResponse,
  BoardSummary,
  BoardTreeResponse,
  DeleteBoardResponse,
} from "./types";

export const BOARD_QUERY_KEY = ["boards"] as const;

const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URL || "",
});

export const fetchBoardTree = async (): Promise<BoardTreeResponse> => {
  const response = await apiClient.get<BoardTreeResponse>("/api/boards");
  return response.data;
};

export const createBoardRequest = async (input: {
  name: string;
  parentId: number | null;
}): Promise<BoardSummary> => {
  const response = await apiClient.post<{ data: BoardSummary }>("/api/boards", input);
  return response.data.data;
};

export const moveBoardRequest = async (input: {
  boardId: number;
  parentId: number | null;
}): Promise<BoardSummary> => {
  const response = await apiClient.patch<{ data: BoardSummary }>(
    `/api/boards/${input.boardId}/move`,
    {
      parentId: input.parentId,
    }
  );

  return response.data.data;
};

export const deleteBoardRequest = async (
  boardId: number
): Promise<DeleteBoardResponse["data"]> => {
  const response = await apiClient.delete<DeleteBoardResponse>(
    `/api/boards/${boardId}`
  );

  return response.data.data;
};

export const getApiErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    return (
      error.response?.data?.error.message ||
      error.message ||
      "Request failed. Please try again."
    );
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Request failed. Please try again.";
};
