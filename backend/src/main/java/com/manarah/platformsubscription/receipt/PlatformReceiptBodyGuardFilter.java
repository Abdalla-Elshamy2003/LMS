package com.manarah.platformsubscription.receipt;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.*;
import java.util.*;

/** Servlet guard only. It never reads ahead; each read is charged when the authorized reader performs it. */
public final class PlatformReceiptBodyGuardFilter implements Filter {
    private final PlatformReceiptErrorWriter errors;
    public PlatformReceiptBodyGuardFilter(PlatformReceiptErrorWriter errors) { this.errors = errors; }
    @Override public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain) throws IOException, ServletException {
        var r = (HttpServletRequest) request;
        if (!PlatformReceiptRequestMatcher.INSTANCE.matches(r)) { chain.doFilter(request, response); return; }
        var out = (HttpServletResponse) response;
        out.setHeader("Cache-Control", "no-store");
        boolean tracking = PlatformApplicationTrackingRoutes.reference(r) != null;
        if (tracking) PlatformApplicationTrackingRoutes.headers(out);
        try {
            if (tracking) {
                // OPTIONS remains governed by CORS; unsupported methods are rejected by the boundary.
                if ("GET".equals(r.getMethod())) PlatformApplicationTrackingRoutes.validateInput(r);
            } else if (r.getContentLengthLong() > PlatformReceiptProperties.REQUEST_BYTES) throw PlatformReceiptException.tooLarge();
            chain.doFilter(new Guarded(r), response);
        } catch (PlatformReceiptException e) {
            if (tracking) errors.writeTracking(out, e); else errors.write(out, e);
        }
    }
    static final class Guarded extends HttpServletRequestWrapper {
        private ServletInputStream stream;
        Guarded(HttpServletRequest r) { super(r); }
        private boolean tracking() { return PlatformApplicationTrackingRoutes.reference(this) != null; }
        private PlatformReceiptException invalid() { return tracking() ? PlatformApplicationTrackingRoutes.invalid() : PlatformReceiptException.invalid(); }
        @Override public ServletInputStream getInputStream() throws IOException {
            if (!(getAttribute(PlatformApplicationAccess.ATTRIBUTE) instanceof PlatformApplicationAccess))
                throw tracking() ? PlatformApplicationTrackingRoutes.denied() : PlatformReceiptException.unauthorized();
            if (stream == null) {
                var source = super.getInputStream();
                stream = new ServletInputStream() {
                    private long count;
                    private void charge(int n) { if (n > 0 && (count += n) > PlatformReceiptProperties.REQUEST_BYTES) throw tracking() ? PlatformApplicationTrackingRoutes.invalid() : PlatformReceiptException.tooLarge(); }
                    @Override public int read() throws IOException { int b = source.read(); if (b >= 0) charge(1); return b; }
                    @Override public int read(byte[] b, int off, int len) throws IOException {
                        int bounded = (int)Math.min(len, Math.max(1, PlatformReceiptProperties.REQUEST_BYTES + 1L - count));
                        int n = source.read(b, off, bounded); charge(n); return n;
                    }
                    @Override public boolean isFinished() { return source.isFinished(); }
                    @Override public boolean isReady() { return source.isReady(); }
                    @Override public void setReadListener(ReadListener listener) { throw invalid(); }
                    @Override public void close() throws IOException { source.close(); }
                };
            }
            return stream;
        }
        @Override public BufferedReader getReader() { throw invalid(); }
        @Override public Collection<Part> getParts() { throw invalid(); }
        @Override public Part getPart(String name) { throw invalid(); }
        @Override public String getParameter(String name) { throw invalid(); }
        @Override public Map<String,String[]> getParameterMap() { throw invalid(); }
        @Override public Enumeration<String> getParameterNames() { throw invalid(); }
        @Override public String[] getParameterValues(String name) { throw invalid(); }
    }
}
