import { Session, PaginatedData, SuccessResponse } from '../';

// Requests
interface GetSessionsRequest {
  page?: number;
  limit?: number;
}

interface UpdateCurrentSessionLocationRequest {
  latitude: number;
  longitude: number;
}

// Responses
interface GetSessionsResponse extends SuccessResponse<PaginatedData<Session>> {}

interface UpdateCurrentSessionLocationResponse extends SuccessResponse<null> {}

export type {
  // Requests
  GetSessionsRequest,
  UpdateCurrentSessionLocationRequest,

  // Responses
  GetSessionsResponse,
  UpdateCurrentSessionLocationResponse,
};
