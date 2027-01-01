package com.manarah.common.exception;

import org.springframework.http.HttpStatus;

/** Domain-level exceptions carrying an HTTP status, translated by {@link GlobalExceptionHandler}. */
public class ApiExceptions {

    private ApiExceptions() {
    }

    public static class ApiException extends RuntimeException {
        private final HttpStatus status;

        public ApiException(HttpStatus status, String message) {
            super(message);
            this.status = status;
        }

        public HttpStatus getStatus() {
            return status;
        }
    }

    public static class NotFoundException extends ApiException {
        public NotFoundException(String message) {
            super(HttpStatus.NOT_FOUND, message);
        }

        public static NotFoundException of(String entity, Object id) {
            return new NotFoundException(entity + " غير موجود (" + id + ")");
        }
    }

    public static class BadRequestException extends ApiException {
        public BadRequestException(String message) {
            super(HttpStatus.BAD_REQUEST, message);
        }
    }

    public static class ConflictException extends ApiException {
        public ConflictException(String message) {
            super(HttpStatus.CONFLICT, message);
        }
    }

    public static class ForbiddenException extends ApiException {
        public ForbiddenException(String message) {
            super(HttpStatus.FORBIDDEN, message);
        }
    }

    public static class UnauthorizedException extends ApiException {
        public UnauthorizedException(String message) {
            super(HttpStatus.UNAUTHORIZED, message);
        }
    }

    /** The person is blocked (by head office or by their teacher); the message says why. Sent with code ACCOUNT_BLOCKED. */
    public static class AccountBlockedException extends ApiException {
        public static final String CODE = "ACCOUNT_BLOCKED";

        public AccountBlockedException(String message) {
            super(HttpStatus.FORBIDDEN, message);
        }
    }

    /** A refusal the app reacts to by its code ({@code details.code}), not by its wording. */
    public static class CodedException extends ApiException {
        private final String code;

        public CodedException(HttpStatus status, String code, String message) {
            super(status, message);
            this.code = code;
        }

        public String getCode() {
            return code;
        }
    }

    public static class TooManyRequestsException extends ApiException {
        public TooManyRequestsException(String message) {
            super(HttpStatus.TOO_MANY_REQUESTS, message);
        }
    }
}
