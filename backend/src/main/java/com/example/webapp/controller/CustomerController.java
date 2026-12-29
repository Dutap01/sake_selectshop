package com.example.webapp.controller;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.webapp.jooq.enums.PriceMode;
import com.example.webapp.service.BadRequestException;
import com.example.webapp.service.CatalogService;
import com.example.webapp.service.ModeService;
import com.example.webapp.service.NotFoundException;
import com.example.webapp.service.PhotoService;
import com.example.webapp.service.ProductQueryService;
import com.example.webapp.service.ProductQueryService.Detail;
import com.example.webapp.service.ProductQueryService.ListQuery;
import com.example.webapp.service.RecommendConfig;
import com.example.webapp.service.RecommendService;
import com.example.webapp.service.SettingService;
import com.example.webapp.service.StaffService;

import jakarta.servlet.http.HttpServletRequest;

/**
 * 고객 API (로그인 없음). 응답 가격은 현재 모드 가격 1개만.
 * 모드는 X-Sake-Pm(불투명 토큰) · X-Sake-Device(kiosk|phone) 헤더로 정한다 (ModeService).
 */
@RestController
@RequestMapping("/api")
public class CustomerController {

    public record Option(String key, String label) {}

    public record ModeView(String label, String footer) {}

    public record Boot(String storeName, String homeLabel, String homeTitle, String homeSubtitle, String photoBg,
            String soldoutDisplay, boolean idleReset, int idleSeconds, ModeView mode,
            List<String> axes, List<Option> priceBands, List<Option> styles) {}

    /** QR 진입: modeToken = 이 기기에 저장할 토큰 (null 이면 저장된 토큰을 지우고 기본 모드) */
    public record QrEntry(String modeToken, boolean keepMode, ModeView mode, Detail detail) {}

    public record RecommendRequest(String flow, Map<String, String> answers) {}

    public record ClickRequest(long sakeId) {}

    public record PinRequest(String pin) {}

    private final ProductQueryService products;
    private final CatalogService catalog;
    private final ModeService modes;
    private final SettingService settings;
    private final RecommendService recommend;
    private final RecommendConfig config;
    private final StaffService staff;
    private final PhotoService photos;

    public CustomerController(ProductQueryService products, CatalogService catalog, ModeService modes, SettingService settings,
            RecommendService recommend, RecommendConfig config, StaffService staff, PhotoService photos) {
        this.products = products;
        this.catalog = catalog;
        this.modes = modes;
        this.settings = settings;
        this.recommend = recommend;
        this.config = config;
        this.staff = staff;
        this.photos = photos;
    }

    private ModeView view(PriceMode m) {
        var i = modes.info(m);
        return new ModeView(i.label(), i.footer());
    }

    @GetMapping("/boot")
    public Boot boot(HttpServletRequest req) {
        var root = config.root();
        return new Boot(settings.get(SettingService.STORE_NAME), settings.get(SettingService.HOME_LABEL),
                settings.get(SettingService.HOME_TITLE), settings.get(SettingService.HOME_SUBTITLE),
                settings.get(SettingService.PHOTO_BG), settings.get(SettingService.SOLDOUT_DISPLAY),
                settings.getBool(SettingService.IDLE_RESET), settings.getInt(SettingService.IDLE_SECONDS),
                view(modes.resolve(req)), root.axes(),
                root.priceBands().stream().map(b -> new Option(b.key(), b.label())).toList(),
                root.styles().stream().map(s -> new Option(s.key(), s.label())).toList());
    }

    @GetMapping("/products")
    public ProductQueryService.ListResult list(HttpServletRequest req,
            @RequestParam(required = false) String tab, @RequestParam(required = false) String f,
            @RequestParam(required = false) String q, @RequestParam(required = false) String taste,
            @RequestParam(required = false) String region, @RequestParam(required = false) String type,
            @RequestParam(required = false) String brewery, @RequestParam(required = false) String price,
            @RequestParam(required = false) String limit) {
        ListQuery query = new ListQuery(StringUtils.hasText(tab) ? tab : "all", f, q, parseTaste(taste),
                ids(region), ids(type), ids(brewery), strings(price), ids(limit));
        return products.list(query, modes.resolve(req));
    }

    @GetMapping("/products/{slug}")
    public Detail detail(HttpServletRequest req, @PathVariable String slug) {
        return products.detail(slug, modes.resolve(req));
    }

    @GetMapping("/s/{id}")
    public QrEntry qr(HttpServletRequest req, @PathVariable long id, @RequestParam(required = false) String c) {
        var row = catalog.byId(id).orElseThrow(() -> new NotFoundException("상품을 찾을 수 없습니다."));
        if (!StringUtils.hasText(c)) {
            // 코드 없이 들어오면: 이 기기에 저장된 모드, 없으면 관리자 기본값
            PriceMode m = modes.resolve(req);
            return new QrEntry(null, true, view(m), products.detail(row, m));
        }
        var fromQr = modes.fromQr(id, c);
        PriceMode m = fromQr.orElseGet(() -> modes.defaultMode(false)); // 재발급 등으로 폐기된 코드 → 기본 모드
        return new QrEntry(fromQr.map(modes::tokenOf).orElse(null), false, view(m), products.detail(row, m));
    }

    @GetMapping("/recommend/flows")
    public List<RecommendService.FlowView> flows() {
        return recommend.flows();
    }

    @PostMapping("/recommend")
    public RecommendService.Result recommend(HttpServletRequest req, @RequestBody RecommendRequest body) {
        if (body == null || body.flow() == null) throw new BadRequestException("추천 유형이 없습니다.");
        return recommend.recommend(body.flow(), body.answers(), modes.resolve(req), modes.isKiosk(req) ? "kiosk" : "phone");
    }

    @PostMapping("/recommend/{logId}/click")
    public void click(@PathVariable long logId, @RequestBody ClickRequest body) {
        recommend.logClick(logId, body.sakeId());
    }

    @PostMapping("/staff/verify-pin")
    public StaffService.PinResult verifyPin(HttpServletRequest req, @RequestBody PinRequest body) {
        return staff.verify(req.getRemoteAddr(), body == null ? null : body.pin());
    }

    @GetMapping("/photos/{fileName}")
    public ResponseEntity<Resource> photo(@PathVariable String fileName) throws IOException {
        Path p = photos.resolve(fileName);
        if (p == null) return ResponseEntity.notFound().build();
        String ct = Files.probeContentType(p);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(30, TimeUnit.DAYS).cachePublic())
                .contentType(ct == null ? MediaType.IMAGE_JPEG : MediaType.parseMediaType(ct))
                .body(new FileSystemResource(p));
    }

    // ---- 파라미터 해석

    /** "1:4,5:4" → {0:4, 4:4} (축 번호는 1~6) */
    static Map<Integer, Integer> parseTaste(String s) {
        Map<Integer, Integer> out = new HashMap<>();
        if (!StringUtils.hasText(s)) return out;
        for (String part : s.split(",")) {
            String[] kv = part.split(":");
            if (kv.length != 2) continue;
            try {
                int axis = Integer.parseInt(kv[0].trim());
                int level = Integer.parseInt(kv[1].trim());
                if (axis >= 1 && axis <= 6 && level >= 1 && level <= 5) out.put(axis - 1, level);
            } catch (NumberFormatException ignored) {
                // 잘못된 값은 무시
            }
        }
        return out;
    }

    static Set<Long> ids(String s) {
        if (!StringUtils.hasText(s)) return Set.of();
        return Arrays.stream(s.split(",")).map(String::trim).filter(x -> x.matches("\\d+")).map(Long::valueOf)
                .collect(Collectors.toSet());
    }

    static Set<String> strings(String s) {
        if (!StringUtils.hasText(s)) return Set.of();
        return Arrays.stream(s.split(",")).map(String::trim).filter(x -> !x.isEmpty()).collect(Collectors.toSet());
    }
}
