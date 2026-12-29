package com.example.webapp.service;

/** 400 으로 응답할 오류 (메시지는 화면에 그대로 보여 준다) */
public class BadRequestException extends RuntimeException {
    public BadRequestException(String message) {
        super(message);
    }
}
