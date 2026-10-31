package com.rootcause.server.signals;

/**
 * The signal shape returned to the frontend — matches the TypeScript `Signal`
 * type in `types/overview.ts` exactly.
 */
public record SignalDto(
        String id,
        String timestamp,
        String source,
        String type,
        String description,
        String severity
) {
    public static SignalDto from(SignalEntity e) {
        return new SignalDto(
                e.getId(),
                e.getTimestamp(),
                e.getSource(),
                e.getType(),
                e.getDescription(),
                e.getSeverity()
        );
    }
}
