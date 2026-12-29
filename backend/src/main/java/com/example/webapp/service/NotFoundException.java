package com.example.webapp.service;

/** 404 로 응답할 오류 */
public class NotFoundException extends RuntimeException {
    public NotFoundException(String message) {
        super(message);
    }
}
