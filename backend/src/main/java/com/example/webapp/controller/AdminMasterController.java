package com.example.webapp.controller;

import java.util.List;
import java.util.Map;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.webapp.service.MasterService;

/** 마스터 데이터(A-008). kind = region | type | importer | brewery | rice */
@RestController
@RequestMapping("/api/admin/masters/{kind}")
public class AdminMasterController {

    private final MasterService masters;

    public AdminMasterController(MasterService masters) {
        this.masters = masters;
    }

    @GetMapping
    public List<MasterService.Item> list(@PathVariable String kind) {
        return masters.list(kind);
    }

    @PostMapping
    public Map<String, Long> create(@PathVariable String kind, @RequestBody MasterService.Upsert body) {
        return Map.of("id", masters.create(kind, body));
    }

    @PutMapping("/{id}")
    public void update(@PathVariable String kind, @PathVariable long id, @RequestBody MasterService.Upsert body) {
        masters.update(kind, id, body);
    }

    @DeleteMapping("/{id}")
    public MasterService.DeleteResult delete(@PathVariable String kind, @PathVariable long id) {
        return masters.delete(kind, id);
    }
}
