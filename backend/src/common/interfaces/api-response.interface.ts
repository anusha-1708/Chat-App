export interface ApiResponse<T = unknown> {
  success: boolean;
  statusCode: number;
  message: string;
  data?: T;
  error?: string;
  meta?: {
    timestamp: string;
    path: string;
    method: string;
    error?: string;
    details?: string[];
  };
}
