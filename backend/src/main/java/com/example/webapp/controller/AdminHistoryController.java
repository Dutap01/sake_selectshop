package com.example.webapp.controller;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.webapp.service.ChangeLogService;

/** 변경 이력(A-014, 선택). CSV 는 화면에서 만든다 */
@RestController
@RequestMapping("/api/admin/history")
public class AdminHistoryController {

    private final ChangeLogService changeLog;

    public AdminHistoryController(ChangeLogService changeLog) {
        this.changeLog = changeLog;
    }

    @GetMapping
    public List<ChangeLogService.Entry> list(@RequestParam(defaultValue = "30") int days,
            @RequestParam(required = false) String q) {
        return changeLog.list(days, q);
    }
}
