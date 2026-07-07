import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ApiResponseManager } from '../utils/api-response.manager';
import { Messages } from '../constants/messages';
import { ApiResponse } from '../interfaces/api-response.interface';

type PrismaKnownError = {
  code: string;
  meta?: { target?: string | string[]; field_name?: string };
};

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const statusCode = this.getStatusCode(exception);
    const timestamp = new Date().toISOString();
    const errorResponse: ApiResponse = this.buildErrorResponse(
      exception,
      request,
      statusCode,
      timestamp,
    );

    const logMessage = `[${request.method} ${request.url}] ${statusCode} - ${errorResponse.message}`;

    if (statusCode === HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        logMessage,
        exception instanceof Error ? exception.stack : undefined,
      );
    } else {
      this.logger.warn(logMessage);
    }

    response.status(statusCode).json(errorResponse);
  }

  private buildErrorResponse(
    exception: unknown,
    request: Request,
    statusCode: HttpStatus,
    timestamp: string,
  ): ApiResponse {
    let message: string | string[] = Messages.GENERAL.INTERNAL_SERVER_ERROR;
    let errorDesc = 'InternalServerError';

    if (exception instanceof HttpException) {
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else {
        const body = exceptionResponse as {
          message?: string | string[];
          error?: string;
          errorCode?: string;
        };
        message = body.message ?? 'Unexpected error occurred';
        errorDesc = body.errorCode ?? body.error ?? exception.name;
      }
    } else if (this.isPrismaError(exception)) {
      const prisma = exception as PrismaKnownError;

      if (prisma.code === 'P2002') {
        const target = prisma.meta?.target ?? 'unknown field';
        message = `Unique constraint failed on: ${Array.isArray(target) ? target.join(', ') : target}`;
        errorDesc = 'UniqueConstraintFailed';
      } else if (prisma.code === 'P2025' || prisma.code === 'P2016') {
        message = 'Record not found';
        errorDesc = 'RecordNotFound';
      } else if (prisma.code === 'P2003') {
        message = `Foreign key constraint failed on: ${prisma.meta?.field_name ?? 'unknown'}`;
        errorDesc = 'ForeignKeyConstraintFailed';
      }
    } else if (
      exception instanceof Error &&
      exception.name === 'TokenExpiredError'
    ) {
      message = Messages.AUTH.TOKEN_EXPIRED;
      errorDesc = 'TOKEN_EXPIRED';
    } else if (
      exception instanceof Error &&
      exception.name === 'JsonWebTokenError'
    ) {
      message = Messages.AUTH.INVALID_TOKEN;
      errorDesc = 'INVALID_TOKEN';
    }

    const finalMessage = Array.isArray(message) ? message.join(', ') : message;

    return ApiResponseManager.error(
      finalMessage,
      statusCode,
      {
        timestamp,
        path: request.url,
        method: request.method,
        error: errorDesc,
        details: Array.isArray(message) ? message : undefined,
      },
      errorDesc,
    );
  }

  private getStatusCode(exception: unknown): HttpStatus {
    if (exception instanceof HttpException) {
      return exception.getStatus();
    }

    if (exception instanceof Error) {
      if (this.isPrismaError(exception)) {
        const prisma = exception as unknown as PrismaKnownError;
        switch (prisma.code) {
          case 'P2002':
            return HttpStatus.CONFLICT;
          case 'P2025':
          case 'P2016':
            return HttpStatus.NOT_FOUND;
          case 'P2003':
            return HttpStatus.BAD_REQUEST;
          default:
            return HttpStatus.INTERNAL_SERVER_ERROR;
        }
      }

      if (
        exception.name === 'TokenExpiredError' ||
        exception.name === 'JsonWebTokenError'
      ) {
        return HttpStatus.UNAUTHORIZED;
      }
    }

    return HttpStatus.INTERNAL_SERVER_ERROR;
  }

  private isPrismaError(exception: unknown): boolean {
    return (
      exception instanceof Error &&
      exception.constructor.name === 'PrismaClientKnownRequestError'
    );
  }
}
