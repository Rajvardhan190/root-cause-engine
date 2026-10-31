package com.rootcause.server.web;

import com.rootcause.server.auth.EmailAlreadyExistsException;
import com.rootcause.server.auth.InvalidCredentialsException;
import com.rootcause.server.auth.InvalidResetTokenException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.stream.Collectors;

/**
 * Turns exceptions into clean, consistent JSON error responses
 * ({@link ApiError}) with the right HTTP status, instead of Spring's default
 * error page. The frontend reads {@code message} to show the user what went
 * wrong (e.g. "Incorrect email or password.").
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(EmailAlreadyExistsException.class)
    public ResponseEntity<ApiError> handleEmailExists(EmailAlreadyExistsException ex) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(new ApiError("email_exists", ex.getMessage()));
    }

    @ExceptionHandler(InvalidCredentialsException.class)
    public ResponseEntity<ApiError> handleInvalidCredentials(InvalidCredentialsException ex) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(new ApiError("invalid_credentials", ex.getMessage()));
    }

    @ExceptionHandler(InvalidResetTokenException.class)
    public ResponseEntity<ApiError> handleInvalidResetToken(InvalidResetTokenException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(new ApiError("invalid_reset_token", ex.getMessage()));
    }

    private static final org.slf4j.Logger LOG = org.slf4j.LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(com.rootcause.server.pricing.PlanService.PlanLimitException.class)
    public ResponseEntity<ApiError> handlePlanLimit(RuntimeException ex) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(new ApiError("plan_limit", ex.getMessage()));
    }

    @ExceptionHandler(com.rootcause.server.auth.WeakPasswordException.class)
    public ResponseEntity<ApiError> handleWeakPassword(RuntimeException ex) {
        return ResponseEntity.badRequest().body(new ApiError("weak_password", ex.getMessage()));
    }

    @ExceptionHandler(com.rootcause.server.auth.LoginThrottle.TooManyAttemptsException.class)
    public ResponseEntity<ApiError> handleTooMany(RuntimeException ex) {
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).body(new ApiError("too_many_attempts", ex.getMessage()));
    }

    /** Broken JSON, or a value of the wrong kind (text where a number belongs). */
    @ExceptionHandler(org.springframework.http.converter.HttpMessageNotReadableException.class)
    public ResponseEntity<ApiError> handleUnreadable(Exception ex) {
        return ResponseEntity.badRequest().body(new ApiError("bad_request",
                "The request couldn't be read. Check that every value has the right format."));
    }

    /** A query or path value of the wrong kind (e.g. limit=abc), or a missing one. */
    @ExceptionHandler({org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class,
            org.springframework.web.bind.MissingServletRequestParameterException.class})
    public ResponseEntity<ApiError> handleBadParameter(Exception ex) {
        return ResponseEntity.badRequest().body(new ApiError("bad_request", "A value in the address is missing or invalid."));
    }

    /** Something the database refused, usually a value that is too long. */
    @ExceptionHandler(org.springframework.dao.DataIntegrityViolationException.class)
    public ResponseEntity<ApiError> handleDataIntegrity(org.springframework.dao.DataIntegrityViolationException ex) {
        LOG.warn("Database refused a write: {}", ex.getMostSpecificCause().getMessage());
        return ResponseEntity.badRequest().body(new ApiError("bad_request",
                "Something you entered is too long or not allowed. Please shorten it and try again."));
    }

    @ExceptionHandler(org.springframework.web.HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ApiError> handleMethod(Exception ex) {
        return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED).body(new ApiError("method_not_allowed",
                "That action isn't available here."));
    }

    @ExceptionHandler(org.springframework.web.HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<ApiError> handleMediaType(Exception ex) {
        return ResponseEntity.status(HttpStatus.UNSUPPORTED_MEDIA_TYPE).body(new ApiError("unsupported_media_type",
                "Send the data as JSON (Content-Type: application/json)."));
    }

    @ExceptionHandler(org.springframework.web.servlet.resource.NoResourceFoundException.class)
    public ResponseEntity<ApiError> handleNotFound(Exception ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new ApiError("not_found", "Not found."));
    }

    @ExceptionHandler(org.springframework.web.server.ResponseStatusException.class)
    public ResponseEntity<ApiError> handleStatus(org.springframework.web.server.ResponseStatusException ex) {
        return ResponseEntity.status(ex.getStatusCode()).body(new ApiError("error",
                ex.getReason() == null ? "The request failed." : ex.getReason()));
    }

    /** A live-update stream that timed out: nothing to send, the browser reconnects by itself. */
    @ExceptionHandler(org.springframework.web.context.request.async.AsyncRequestTimeoutException.class)
    public void handleStreamTimeout() {
        // Intentionally empty.
    }

    /** Anything unexpected: a clean message, never a stack trace or internal detail. */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiError> handleUnexpected(Exception ex) {
        LOG.error("Unexpected error", ex);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(new ApiError("server_error",
                "Something went wrong on our side. Please try again."));
    }

    /** Bean-validation failures on @Valid request bodies. */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiError> handleValidation(MethodArgumentNotValidException ex) {
        String message = ex.getBindingResult().getFieldErrors().stream()
                .map(err -> err.getDefaultMessage())
                .filter(m -> m != null && !m.isBlank())
                .distinct()
                .map(m -> m.endsWith(".") ? m : m + ".")
                .collect(Collectors.joining(" "));
        if (message.isBlank()) {
            message = "Please check the information you entered.";
        }
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(new ApiError("validation_error", message));
    }
}
