package com.example.webapp.controller;

import java.time.LocalDate;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.webapp.service.SalesService;

/** 대시보드(A-002) · 판매 현황(A-005) */
@RestController
@RequestMapping("/api/admin")
public class AdminDashboardController {

    private final SalesService sales;

    public AdminDashboardController(SalesService sales) {
        this.sales = sales;
    }

    @GetMapping("/dashboard")
    public SalesService.Dashboard dashboard(@RequestParam(defaultValue = "day") String range) {
        return sales.dashboard(SalesService.Range.parse(range), LocalDate.now(SalesService.ZONE));
    }

    @GetMapping("/sales")
    public SalesService.Sales sales(@RequestParam(defaultValue = "day") String range,
            @RequestParam(defaultValue = "qty") String sort) {
        return sales.sales(SalesService.Range.parse(range), sort, LocalDate.now(SalesService.ZONE));
    }
}
