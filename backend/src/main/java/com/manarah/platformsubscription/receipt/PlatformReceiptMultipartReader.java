package com.manarah.platformsubscription.receipt;

import jakarta.servlet.http.HttpServletRequest;
import org.eclipse.jetty.http.MultiPart;
import org.eclipse.jetty.http.MultiPartCompliance;
import org.eclipse.jetty.io.Content;
import org.springframework.http.MediaType;
import org.springframework.http.ContentDisposition;
import org.springframework.stereotype.Component;
import java.io.*;
import java.nio.ByteBuffer;
import java.util.*;

@Component
public final class PlatformReceiptMultipartReader {
    public record Parts(byte[] metadata, byte[] image) {}
    public Parts read(HttpServletRequest request) throws IOException {
        try {
            if (request.getHeader("Content-Encoding") != null && !"identity".equalsIgnoreCase(request.getHeader("Content-Encoding")))
                throw new PlatformReceiptException(415, "UNSUPPORTED_RECEIPT_FORMAT");
            var type = MediaType.parseMediaType(request.getContentType());
            if (!("multipart".equalsIgnoreCase(type.getType()) && "form-data".equalsIgnoreCase(type.getSubtype()))) throw new PlatformReceiptException(415, "UNSUPPORTED_RECEIPT_FORMAT");
            String boundary = type.getParameter("boundary");
            if (boundary != null && boundary.startsWith("\"") && boundary.endsWith("\"")) boundary = boundary.substring(1, boundary.length()-1);
            if (boundary == null || !boundary.matches("[A-Za-z0-9'()+_,./:=? -]{1,70}") || boundary.endsWith(" ")) throw PlatformReceiptException.invalid();
            var listener = new Listener();
            var parser = new MultiPart.Parser(boundary, MultiPartCompliance.RFC7578, listener);
            parser.setMaxParts(2);
            parser.setPartHeadersMaxLength(4096);
            byte[] buffer = new byte[8192];
            var input = request.getInputStream();
            long total = 0;
            for (int n; (n = input.read(buffer)) != -1;) {
                total += n;
                if (total > PlatformReceiptProperties.REQUEST_BYTES) throw PlatformReceiptException.tooLarge();
                var chunk = Content.Chunk.from(ByteBuffer.wrap(buffer, 0, n), false);
                try { parser.parse(chunk); } finally { chunk.release(); }
                listener.check();
            }
            parser.parse(Content.Chunk.EOF);
            listener.check();
            if (!listener.complete || listener.parts.size() != 2) throw PlatformReceiptException.invalid();
            return new Parts(listener.parts.get("metadata"), listener.parts.get("image"));
        } catch (PlatformReceiptException e) { throw e; }
        catch (IllegalArgumentException e) { throw PlatformReceiptException.invalid(); }
    }
    private static final class Listener implements MultiPart.Parser.Listener {
        final Map<String,byte[]> parts = new HashMap<>();
        final Map<String,String> headers = new HashMap<>();
        ByteArrayOutputStream bytes;
        String name;
        int limit;
        boolean complete;
        PlatformReceiptException failure;
        void check() { if (failure != null) throw failure; }
        void fail(PlatformReceiptException e) { if (failure == null) failure = e; }
        @Override public void onPartBegin() { headers.clear(); name = null; bytes = new ByteArrayOutputStream(); }
        @Override public void onPartHeader(String key, String value) {
            if (headers.putIfAbsent(key.toLowerCase(Locale.ROOT), value) != null) fail(PlatformReceiptException.invalid());
        }
        @Override public void onPartHeaders() {
            if (failure != null) return;
            try {
                if (!Set.of("content-disposition", "content-type").containsAll(headers.keySet())) throw PlatformReceiptException.invalid();
                String raw = headers.get("content-disposition");
                if (raw == null || !raw.toLowerCase(Locale.ROOT).startsWith("form-data;")) throw PlatformReceiptException.invalid();
                var disposition = ContentDisposition.parse(raw);
                name = disposition.getName();
                if (!("metadata".equals(name) || "image".equals(name)) || parts.containsKey(name)) throw PlatformReceiptException.invalid();
                var type = MediaType.parseMediaType(headers.getOrDefault("content-type", "application/octet-stream"));
                if ("metadata".equals(name) && (!("application".equalsIgnoreCase(type.getType()) && "json".equalsIgnoreCase(type.getSubtype()))
                        || (type.getCharset() != null && !java.nio.charset.StandardCharsets.UTF_8.equals(type.getCharset()))))
                    throw new PlatformReceiptException(415, "UNSUPPORTED_RECEIPT_FORMAT");
                limit = "metadata".equals(name) ? PlatformReceiptProperties.METADATA_BYTES : PlatformReceiptProperties.IMAGE_BYTES;
            } catch (PlatformReceiptException e) { fail(e); }
            catch (RuntimeException e) { fail(PlatformReceiptException.invalid()); }
        }
        @Override public void onPartContent(Content.Chunk chunk) {
            if (failure != null) return;
            var b = chunk.getByteBuffer();
            if (name == null) { fail(PlatformReceiptException.invalid()); return; }
            if ((long) bytes.size() + b.remaining() > limit) { fail(PlatformReceiptException.tooLarge()); return; }
            byte[] copy = new byte[b.remaining()]; b.get(copy); bytes.writeBytes(copy);
        }
        @Override public void onPartEnd() {
            if (failure == null) {
                if (bytes.size() == 0) fail(PlatformReceiptException.invalid());
                else parts.put(name, bytes.toByteArray());
            }
        }
        @Override public void onComplete() { complete = true; }
        @Override public void onFailure(Throwable cause) { fail(PlatformReceiptException.invalid()); }
        @Override public void onViolation(MultiPartCompliance.Violation violation) { fail(PlatformReceiptException.invalid()); }
    }
}
