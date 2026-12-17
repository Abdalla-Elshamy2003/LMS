package com.manarah.platformsubscription.receipt;

import com.fasterxml.jackson.core.JsonFactory;
import com.fasterxml.jackson.core.StreamReadFeature;
import com.fasterxml.jackson.databind.*;
import org.springframework.stereotype.Component;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.nio.ByteBuffer;
import java.nio.charset.*;
import java.text.Normalizer;
import java.time.OffsetDateTime;
import java.util.*;

@Component
public final class PlatformReceiptValidator {
    private final ObjectMapper json = new ObjectMapper(JsonFactory.builder().enable(StreamReadFeature.STRICT_DUPLICATE_DETECTION).build());
    public PlatformReceiptDtos.Payload metadata(PlatformReceiptMultipartReader.Parts parts) {
        try {
            if (parts.image() == null || parts.image().length == 0 || parts.metadata() == null) throw PlatformReceiptException.invalid();
            if (parts.image().length > PlatformReceiptProperties.IMAGE_BYTES || parts.metadata().length > PlatformReceiptProperties.METADATA_BYTES) throw PlatformReceiptException.tooLarge();
            String raw = StandardCharsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT).decode(ByteBuffer.wrap(parts.metadata())).toString();
            JsonNode node;
            try (var parser = json.createParser(raw)) {
                node = json.readTree(parser);
                if (parser.nextToken() != null) throw PlatformReceiptException.invalid();
            }
            if (node == null || !node.isObject()) throw PlatformReceiptException.invalid();
            Set<String> allowed = Set.of("declaredAmount", "declaredCurrency", "transferReference", "transferTimestamp", "senderInformation");
            node.fieldNames().forEachRemaining(n -> { if (!allowed.contains(n)) throw PlatformReceiptException.invalid(); });
            String amount = text(node, "declaredAmount", true), currency = text(node, "declaredCurrency", true);
            if (!amount.matches("(?:0|[1-9][0-9]{0,9})(?:\\.[0-9]{1,2})?") || !currency.matches("[A-Za-z]{3}")) throw PlatformReceiptException.invalid();
            BigDecimal value = new BigDecimal(amount).setScale(2);
            if (value.signum() <= 0) throw PlatformReceiptException.invalid();
            String time = text(node, "transferTimestamp", false);
            var parsedTime = time == null ? null : OffsetDateTime.parse(time);
            if (parsedTime != null && (parsedTime.getYear() < 1 || parsedTime.getYear() > 9999)) throw PlatformReceiptException.invalid();
            var instant = parsedTime == null ? null : parsedTime.toInstant();
            var data = new PlatformReceiptDtos.Metadata(value, currency.toUpperCase(Locale.ROOT),
                    optional(text(node, "transferReference", false), 120), instant,
                    optional(text(node, "senderInformation", false), 255));
            return new PlatformReceiptDtos.Payload(parts.metadata(), parts.image(), data, PlatformReceiptFingerprint.hash(parts.image()));
        } catch (PlatformReceiptException e) { throw e; }
        catch (Exception e) { throw PlatformReceiptException.invalid(); }
    }
    private static String text(JsonNode node, String name, boolean required) {
        var value = node.get(name);
        if (value == null || value.isNull()) { if (required) throw PlatformReceiptException.invalid(); return null; }
        if (!value.isTextual()) throw PlatformReceiptException.invalid();
        return value.textValue();
    }
    private static String optional(String value, int max) {
        if (value == null) return null;
        String v = Normalizer.normalize(value.trim(), Normalizer.Form.NFC);
        if (v.codePointCount(0, v.length()) > max || v.indexOf('\0') >= 0) throw PlatformReceiptException.invalid();
        return v.isEmpty() ? null : v;
    }
    public String image(byte[] bytes) {
        try (var input = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw new PlatformReceiptException(415, "UNSUPPORTED_RECEIPT_FORMAT");
            var reader = readers.next();
            try {
                reader.setInput(input, true, true);
                String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                if (!Set.of("png", "jpeg", "jpg").contains(format)) throw new PlatformReceiptException(415, "UNSUPPORTED_RECEIPT_FORMAT");
                int width = reader.getWidth(0), height = reader.getHeight(0);
                if (width <= 0 || height <= 0 || (long)width*height > 20_000_000) throw new PlatformReceiptException(422, "INVALID_RECEIPT_IMAGE");
                var decoded = reader.read(0);
                if (decoded == null || decoded.getWidth() != width || decoded.getHeight() != height) throw new PlatformReceiptException(422, "INVALID_RECEIPT_IMAGE");
                decoded.flush();
                return format.equals("png") ? "image/png" : "image/jpeg";
            } finally { reader.dispose(); }
        } catch (PlatformReceiptException e) { throw e; }
        catch (Exception e) { throw new PlatformReceiptException(422, "INVALID_RECEIPT_IMAGE"); }
    }
}
