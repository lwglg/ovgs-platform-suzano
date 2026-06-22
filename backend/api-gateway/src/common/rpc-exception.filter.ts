import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { Response } from 'express';

interface RpcErrorPayload {
    statusCode?: number;
    message?: string | string[];
    error?: string;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
    private readonly logger = new Logger(AllExceptionsFilter.name);

    catch(exception: unknown, host: ArgumentsHost) {
        const ctx = host.switchToHttp();
        const response = ctx.getResponse<Response>();

        if (exception instanceof HttpException) {
            return response.status(exception.getStatus()).json(exception.getResponse());
        }

        // RPC exceptions arrive as plain objects from microservices
        if (exception instanceof RpcException) {
            const err = exception.getError() as RpcErrorPayload;
            const status = err.statusCode ?? HttpStatus.INTERNAL_SERVER_ERROR;
            return response.status(status).json({
                statusCode: status,
                message: err.message ?? 'Internal server error',
                error: err.error,
            });
        }

        // Raw objects forwarded by NATS (most common case from NestJS microservices)
        if (exception && typeof exception === 'object' && 'statusCode' in exception) {
            const err = exception as RpcErrorPayload;
            const status = err.statusCode ?? HttpStatus.INTERNAL_SERVER_ERROR;
            return response.status(status).json(err);
        }

        this.logger.error('Unhandled exception', exception);
        return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
            statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
            message: 'Internal server error',
        });
    }
}
