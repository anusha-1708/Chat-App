import { ApiResponse } from '../interfaces/api-response.interface';

export class ApiResponseManager {
  static success<T>(
    data: T,
    message: string,
    statusCode = 200,
  ): ApiResponse<T> {
    return {
      success: true,
      statusCode,
      message,
      data,
    };
  }

  static error(
    message: string,
    statusCode: number,
    meta: {
      timestamp: string;
      path: string;
      method: string;
      error?: string;
      details?: string[];
    },
    error?: string,
  ): ApiResponse {
    return {
      success: false,
      statusCode,
      message,
      error,
      meta,
    };
  }
}
