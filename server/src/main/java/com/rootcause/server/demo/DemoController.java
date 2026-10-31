package com.rootcause.server.demo;

import com.rootcause.server.auth.dto.AuthResponse;
import com.rootcause.server.auth.dto.UserDto;
import com.rootcause.server.security.JwtService;
import com.rootcause.server.user.User;
import com.rootcause.server.web.ApiError;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * POST /api/auth/demo -> signs the visitor in to the demo company (no
 * password; the account is read-only, see {@link DemoReadOnly}).
 */
@RestController
public class DemoController {

    private final DemoWorkspace demo;
    private final JwtService jwt;
    private final com.rootcause.server.security.AuthCookies cookies;

    public DemoController(DemoWorkspace demo, JwtService jwt, com.rootcause.server.security.AuthCookies cookies) {
        this.demo = demo;
        this.jwt = jwt;
        this.cookies = cookies;
    }

    /** Signs in to the demo with a session cookie that ends when the browser closes. */
    @PostMapping("/api/auth/demo")
    public ResponseEntity<?> enter(jakarta.servlet.http.HttpServletRequest http,
                                   jakarta.servlet.http.HttpServletResponse response) {
        User user = demo.isEnabled() ? demo.user() : null;
        if (user == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(new ApiError("demo_off", "The live demo isn't available right now."));
        }
        String token = jwt.generateToken(user, false);
        cookies.signIn(http, response, token, false);
        return ResponseEntity.ok(AuthResponse.signedIn(token, UserDto.from(user)));
    }
}
