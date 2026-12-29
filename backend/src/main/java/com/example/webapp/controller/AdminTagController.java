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
import com.example.webapp.service.TagService;

/** 맛점수 · 태그(A-007) */
@RestController
@RequestMapping("/api/admin")
public class AdminTagController {

    public record TasteRequest(List<TagService.TasteSave> items) {}

    private final TagService tags;

    public AdminTagController(TagService tags) {
        this.tags = tags;
    }

    @GetMapping("/tags")
    public List<TagService.TagItem> list() {
        return tags.list();
    }

    @PostMapping("/tags")
    public Map<String, Long> create(@RequestBody TagService.TagUpsert body) {
        return Map.of("id", tags.create(body));
    }

    @PutMapping("/tags/{id}")
    public void update(@PathVariable long id, @RequestBody TagService.TagUpsert body) {
        tags.update(id, body);
    }

    @DeleteMapping("/tags/{id}")
    public MasterService.DeleteResult delete(@PathVariable long id) {
        return tags.delete(id);
    }

    @GetMapping("/tastes")
    public List<TagService.TasteRow> tastes() {
        return tags.tastes();
    }

    @PutMapping("/tastes")
    public List<TagService.TasteRow> saveTastes(@RequestBody TasteRequest body) {
        tags.saveTastes(body.items());
        return tags.tastes();
    }
}
