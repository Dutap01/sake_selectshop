package com.example.webapp.service;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;

import javax.imageio.ImageIO;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/** 상품 사진 저장. 3:4 로 가운데를 잘라 900×1200 JPEG 로 줄여 저장한다 */
@Service
public class PhotoService {

    public static final int WIDTH = 900;
    public static final int HEIGHT = 1200;

    private final Path dir;

    public PhotoService(@Value("${app.upload-dir}") String uploadDir) {
        this.dir = Path.of(uploadDir).toAbsolutePath().normalize();
        try {
            Files.createDirectories(dir);
        } catch (IOException e) {
            throw new UncheckedIOException("사진 폴더를 만들 수 없습니다: " + dir, e);
        }
    }

    public String store(long sakeId, InputStream in) throws IOException {
        BufferedImage src = ImageIO.read(in);
        if (src == null) throw new BadRequestException("이미지 파일(JPG · PNG)만 올릴 수 있습니다.");
        BufferedImage out = resize(src);
        String name = sakeId + "-" + UUID.randomUUID().toString().substring(0, 12) + ".jpg";
        ImageIO.write(out, "jpg", dir.resolve(name).toFile());
        return name;
    }

    static BufferedImage resize(BufferedImage src) {
        int w = src.getWidth();
        int h = src.getHeight();
        // 3:4 로 가운데 자르기
        int cw = w;
        int ch = (int) Math.round(w * 4.0 / 3.0);
        if (ch > h) {
            ch = h;
            cw = (int) Math.round(h * 3.0 / 4.0);
        }
        int x = (w - cw) / 2;
        int y = (h - ch) / 2;
        BufferedImage out = new BufferedImage(WIDTH, HEIGHT, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = out.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
        g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, WIDTH, HEIGHT);
        g.drawImage(src, 0, 0, WIDTH, HEIGHT, x, y, x + cw, y + ch, null);
        g.dispose();
        return out;
    }

    /** 파일 이름 검사 (경로 이동 방지) */
    public Path resolve(String fileName) {
        if (fileName == null || !fileName.matches("[A-Za-z0-9._-]+")) return null;
        Path p = dir.resolve(fileName).normalize();
        return p.startsWith(dir) && Files.isRegularFile(p) ? p : null;
    }

    public void delete(String fileName) {
        Path p = resolve(fileName);
        if (p != null) {
            try {
                Files.deleteIfExists(p);
            } catch (IOException ignored) {
                // 파일이 이미 없으면 무시
            }
        }
    }
}
