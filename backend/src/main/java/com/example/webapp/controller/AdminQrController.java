package com.example.webapp.controller;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.webapp.jooq.enums.PriceMode;
import com.example.webapp.service.BadRequestException;
import com.example.webapp.service.QrService;

/** QR 출력(A-011). mode: RETAIL = 진열대용, DINE = 테이블용 */
@RestController
@RequestMapping("/api/admin/qr")
public class AdminQrController {

    public record IssueRequest(List<Long> sakeIds, PriceMode mode, boolean reissue) {}

    private final QrService qr;

    public AdminQrController(QrService qr) {
        this.qr = qr;
    }

    @GetMapping
    public List<QrService.QrItem> list(@RequestParam(defaultValue = "RETAIL") PriceMode mode) {
        return qr.list(mode);
    }

    @PostMapping
    public List<QrService.QrItem> issue(@RequestBody IssueRequest body) {
        if (body.sakeIds() == null || body.sakeIds().isEmpty()) throw new BadRequestException("상품을 고르세요.");
        if (body.mode() == null) throw new BadRequestException("진열대용 / 테이블용을 고르세요.");
        return qr.issue(body.sakeIds(), body.mode(), body.reissue());
    }
}
