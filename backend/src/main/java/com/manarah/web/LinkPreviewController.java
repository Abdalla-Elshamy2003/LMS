package com.manarah.web;

import com.manarah.academy.PublicDirectory;
import com.manarah.academy.TeacherAcademyRepository;
import com.manarah.academy.TeacherBundle;
import com.manarah.academy.TeacherBundleRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Optional;

import static org.springframework.web.util.HtmlUtils.htmlEscape;

/**
 * What WhatsApp, Facebook and the like read when a teacher's or a package's link is shared. They run no JavaScript, so
 * the single-page app would show them the platform's own title for every link; nginx sends them here instead
 * (frontend/deploy/nginx.conf.template). Also lists those pages for search engines.
 */
@RestController
@RequestMapping("/api/public")
public class LinkPreviewController {
    private static final MediaType HTML = new MediaType(MediaType.TEXT_HTML, StandardCharsets.UTF_8);
    private static final String DEFAULT_IMAGE = "/brand/og-image.png";

    private final TeacherAcademyRepository academies;
    private final TeacherBundleRepository bundles;
    private final PublicDirectory directory;
    private final String site;

    public LinkPreviewController(TeacherAcademyRepository academies, TeacherBundleRepository bundles, PublicDirectory directory,
                                 @Value("${manarah.public-app-url:}") String site) {
        this.academies = academies; this.bundles = bundles; this.directory = directory;
        this.site = site.isBlank() ? "https://droos.com.co" : site.trim().replaceAll("/+$", "");
    }

    @GetMapping("/preview/t/{slug}")
    public ResponseEntity<String> teacher(@PathVariable String slug) {
        return page(academies.publicPages().stream().filter(p -> p.getSlug().equals(slug)).findFirst().map(p ->
                html("/t/" + slug, p.getName(), first(p.getHeadline(), p.getTagline(), "كورسات " + p.getName() + " على منصة دروس."), p.getPhotoUrl())));
    }

    @GetMapping("/preview/packages/{slug}")
    public ResponseEntity<String> bundle(@PathVariable String slug) {
        return page(bundles.findBySlug(slug).filter(TeacherBundle::isPublished).map(b ->
                html("/packages/" + slug, b.getName(), first(b.getTagline(), b.getDescription(), "باقة مدرسين على منصة دروس."), null)));
    }

    @GetMapping(value = "/sitemap-teachers.xml", produces = MediaType.APPLICATION_XML_VALUE)
    public String sitemap() {
        var xml = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n");
        for (var page : directory.pages()) xml.append("  <url><loc>").append(htmlEscape(site + "/t/" + page.card().getSlug())).append("</loc></url>\n");
        for (var b : bundles.findByPublishedTrueOrderBySortOrderAscIdAsc()) xml.append("  <url><loc>").append(htmlEscape(site + "/packages/" + b.getSlug())).append("</loc></url>\n");
        return xml.append("</urlset>\n").toString();
    }

    private static ResponseEntity<String> page(Optional<String> html) {
        return html.map(h -> ResponseEntity.ok().contentType(HTML).body(h)).orElseGet(() -> ResponseEntity.status(404).contentType(HTML)
                .body("<!doctype html><html lang=\"ar\" dir=\"rtl\"><head><meta charset=\"utf-8\"><meta name=\"robots\" content=\"noindex\"><title>الصفحة غير متاحة | دروس</title></head><body></body></html>"));
    }

    private String html(String path, String name, String description, String photo) {
        String title = htmlEscape(name + " | دروس"), text = htmlEscape(description.length() > 200 ? description.substring(0, 197) + "..." : description);
        String url = htmlEscape(site + path), image = htmlEscape(image(photo));
        return """
                <!doctype html>
                <html lang="ar" dir="rtl"><head><meta charset="utf-8">
                <title>%1$s</title>
                <meta name="description" content="%2$s">
                <link rel="canonical" href="%3$s">
                <meta property="og:type" content="website">
                <meta property="og:site_name" content="دروس">
                <meta property="og:locale" content="ar_EG">
                <meta property="og:title" content="%1$s">
                <meta property="og:description" content="%2$s">
                <meta property="og:url" content="%3$s">
                <meta property="og:image" content="%4$s">
                <meta name="twitter:card" content="summary">
                <meta name="twitter:title" content="%1$s">
                <meta name="twitter:description" content="%2$s">
                <meta name="twitter:image" content="%4$s">
                </head><body><h1>%1$s</h1><p>%2$s</p><p><a href="%3$s">%3$s</a></p></body></html>
                """.formatted(title, text, url, image);
    }

    /** Social apps do not draw SVG, which is what a teacher without a photo has. */
    private String image(String photo) {
        if (photo == null || photo.isBlank() || photo.endsWith(".svg")) return site + DEFAULT_IMAGE;
        return photo.startsWith("http") ? photo : site + photo;
    }

    private static String first(String... values) {
        return Arrays.stream(values).filter(v -> v != null && !v.isBlank()).findFirst().orElse("");
    }
}
