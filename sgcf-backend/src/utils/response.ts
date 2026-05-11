import { Response } from "express";

import { ApiResponse, PaginationMeta } from "../types";

export const sendSuccess = <T>(
  res: Response,
  data: T,
  message = "Success",
  status = 200
): Response<ApiResponse<T>> => {
  return res.status(status).json({
    success: true,
    message,
    data
  });
};

export const sendCreated = <T>(res: Response, data: T, message = "Created"): Response<ApiResponse<T>> => {
  return sendSuccess(res, data, message, 201);
};

export const sendNoContent = (res: Response): Response => {
  return res.status(204).send();
};

export const sendError = (
  res: Response,
  message: string,
  status = 400,
  errors?: string[]
): Response<ApiResponse<null>> => {
  return res.status(status).json({
    success: false,
    message,
    errors
  });
};

export const sendNotFound = (res: Response, resource = "Resource"): Response<ApiResponse<null>> => {
  return sendError(res, `${resource} not found`, 404);
};

export const sendUnauthorized = (res: Response, message = "Unauthorized"): Response<ApiResponse<null>> => {
  return sendError(res, message, 401);
};

export const sendForbidden = (res: Response, message = "Forbidden"): Response<ApiResponse<null>> => {
  return sendError(res, message, 403);
};

export const sendPaginated = <T>(
  res: Response,
  data: T[],
  page: number,
  limit: number,
  total: number,
  message = "Success"
): Response<ApiResponse<T[]>> => {
  const pagination: PaginationMeta = {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit)
  };

  return res.status(200).json({
    success: true,
    message,
    data,
    pagination
  });
};
