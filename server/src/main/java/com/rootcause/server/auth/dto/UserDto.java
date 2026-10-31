package com.rootcause.server.auth.dto;

import com.rootcause.server.user.User;

/**
 * The user shape returned to the frontend. Deliberately excludes the
 * password hash. {@code role} is lower-cased ("user" / "admin") to match the
 * frontend's UserRole type exactly, so AuthContext can consume it unchanged.
 */
public record UserDto(
        String id,
        String name,
        String email,
        String company,
        String role
) {
    public static UserDto from(User user) {
        return new UserDto(
                user.getId().toString(),
                user.getName(),
                user.getEmail(),
                user.getCompany(),
                user.getRole().name().toLowerCase(java.util.Locale.ROOT)
        );
    }
}
