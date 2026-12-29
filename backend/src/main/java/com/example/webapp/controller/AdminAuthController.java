package com.example.webapp.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.webapp.config.SecurityConfig;
import com.example.webapp.service.AdminAccountService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

/** 관리자 로그인(A-001) · 로그아웃 · 비밀번호 재설정 · 변경 */
@RestController
@RequestMapping("/api/admin/auth")
public class AdminAuthController {

    public record LoginRequest(String email, String password) {}

    public record EmailRequest(String email) {}

    public record ResetRequest(String token, String password) {}

    public record PasswordRequest(String current, String password) {}

    public record Me(String email) {}

    private final AdminAccountService accounts;
    private final SecurityContextRepository contextRepository;

    public AdminAuthController(AdminAccountService accounts, SecurityContextRepository contextRepository) {
        this.accounts = accounts;
        this.contextRepository = contextRepository;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest body, HttpServletRequest req, HttpServletResponse res) {
        var result = accounts.login(body.email(), body.password());
        if (result instanceof AdminAccountService.Failure f) {
            return ResponseEntity.status(f.locked() ? HttpStatus.LOCKED : HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", f.message()));
        }
        String email = ((AdminAccountService.Success) result).email();
        if (req.getSession(false) != null) req.changeSessionId(); // 세션 고정 공격 방지
        var auth = UsernamePasswordAuthenticationToken.authenticated(email, null,
                List.of(new SimpleGrantedAuthority("ROLE_" + SecurityConfig.ROLE)));
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);
        contextRepository.saveContext(context, req, res);
        return ResponseEntity.ok(new Me(email));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest req) {
        HttpSession s = req.getSession(false);
        if (s != null) s.invalidate();
        SecurityContextHolder.clearContext();
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public Me me(Authentication auth) {
        return new Me(auth.getName());
    }

    @PostMapping("/reset-request")
    public Map<String, String> resetRequest(@RequestBody EmailRequest body) {
        accounts.requestReset(body.email());
        return Map.of("message", "입력한 이메일이 관리자 계정이면 재설정 링크를 보냈습니다. (30분 유효)");
    }

    @PostMapping("/reset")
    public Map<String, String> reset(@RequestBody ResetRequest body) {
        accounts.resetPassword(body.token(), body.password());
        return Map.of("message", "비밀번호를 바꿨습니다. 새 비밀번호로 로그인하세요.");
    }

    @PutMapping("/password")
    public Map<String, String> password(@RequestBody PasswordRequest body) {
        accounts.changePassword(body.current(), body.password());
        return Map.of("message", "비밀번호를 바꿨습니다.");
    }
}
