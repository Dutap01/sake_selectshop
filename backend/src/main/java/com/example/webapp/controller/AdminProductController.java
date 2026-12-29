package com.example.webapp.controller;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.example.webapp.service.AdminProductService;
import com.example.webapp.service.AdminProductService.AdminRow;
import com.example.webapp.service.AdminProductService.BulkItem;
import com.example.webapp.service.AdminProductService.PhotoView;
import com.example.webapp.service.AdminProductService.ProductDetail;
import com.example.webapp.service.AdminProductService.ProductForm;
import com.example.webapp.service.BadRequestException;
import com.example.webapp.service.CsvImportService;

/** 상품 관리(A-003) · 등록 · 수정(A-004). 삭제 API 는 없다 */
@RestController
@RequestMapping("/api/admin/products")
public class AdminProductController {

    public record BulkRequest(List<BulkItem> items) {}

    private final AdminProductService products;
    private final CsvImportService csv;

    public AdminProductController(AdminProductService products, CsvImportService csv) {
        this.products = products;
        this.csv = csv;
    }

    @GetMapping
    public List<AdminRow> list() {
        return products.list();
    }

    @PostMapping("/bulk")
    public List<AdminRow> bulk(@RequestBody BulkRequest body) {
        if (body == null || body.items() == null || body.items().isEmpty()) throw new BadRequestException("저장할 변경이 없습니다.");
        products.bulkSave(body.items());
        return products.list();
    }

    @PostMapping
    public Map<String, Long> create(@RequestBody ProductForm form) {
        return Map.of("id", products.create(form));
    }

    @GetMapping("/{id}")
    public ProductDetail get(@PathVariable long id) {
        return products.get(id);
    }

    @PutMapping("/{id}")
    public ProductDetail update(@PathVariable long id, @RequestBody ProductForm form) {
        products.update(id, form);
        return products.get(id);
    }

    @PostMapping(value = "/{id}/photos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public List<PhotoView> upload(@PathVariable long id, @RequestParam("files") List<MultipartFile> files) throws IOException {
        return products.addPhotos(id, files);
    }

    @PutMapping("/{id}/photos/{photoId}/main")
    public List<PhotoView> main(@PathVariable long id, @PathVariable long photoId) {
        return products.setMainPhoto(id, photoId);
    }

    @DeleteMapping("/{id}/photos/{photoId}")
    public List<PhotoView> removePhoto(@PathVariable long id, @PathVariable long photoId) {
        return products.removePhoto(id, photoId);
    }

    @PostMapping(value = "/import", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public CsvImportService.ImportResult importCsv(@RequestParam("file") MultipartFile file) throws IOException {
        return csv.importCsv(file.getBytes());
    }

    /** CSV 양식 (머리글 한 줄, 엑셀에서 한글이 깨지지 않게 BOM 포함) */
    @GetMapping("/import-template")
    public ResponseEntity<byte[]> template() {
        String text = "﻿" + String.join(",", CsvImportService.HEADERS) + "\r\n";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"sake-import-template.csv\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(text.getBytes(StandardCharsets.UTF_8));
    }
}
