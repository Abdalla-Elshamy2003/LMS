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
        try {
            if (r.getContentLengthLong() > PlatformReceiptProperties.REQUEST_BYTES) throw PlatformReceiptException.tooLarge();
            chain.doFilter(new Guarded(r), response);
        } catch (PlatformReceiptException e) { errors.write(out, e); }
    }
    static final class Guarded extends HttpServletRequestWrapper {
        private ServletInputStream stream;
        Guarded(HttpServletRequest r) { super(r); }
        @Override public ServletInputStream getInputStream() throws IOException {
            if (!(getAttribute(PlatformApplicationAccess.ATTRIBUTE) instanceof PlatformApplicationAccess))
                throw PlatformReceiptException.unauthorized();
            if (stream == null) {
                var source = super.getInputStream();
                stream = new ServletInputStream() {
                    private long count;
                    private void charge(int n) { if (n > 0 && (count += n) > PlatformReceiptProperties.REQUEST_BYTES) throw PlatformReceiptException.tooLarge(); }
                    @Override public int read() throws IOException { int b = source.read(); if (b >= 0) charge(1); return b; }
                    @Override public int read(byte[] b, int off, int len) throws IOException {
                        int bounded = (int)Math.min(len, Math.max(1, PlatformReceiptProperties.REQUEST_BYTES + 1L - count));
                        int n = source.read(b, off, bounded); charge(n); return n;
                    }
                    @Override public boolean isFinished() { return source.isFinished(); }
                    @Override public boolean isReady() { return source.isReady(); }
                    @Override public void setReadListener(ReadListener listener) { throw PlatformReceiptException.invalid(); }
                    @Override public void close() throws IOException { source.close(); }
                };
            }
            return stream;
        }
        @Override public BufferedReader getReader() { throw PlatformReceiptException.invalid(); }
        @Override public Collection<Part> getParts() { throw PlatformReceiptException.invalid(); }
        @Override public Part getPart(String name) { throw PlatformReceiptException.invalid(); }
        @Override public String getParameter(String name) { throw PlatformReceiptException.invalid(); }
        @Override public Map<String,String[]> getParameterMap() { throw PlatformReceiptException.invalid(); }
        @Override public Enumeration<String> getParameterNames() { throw PlatformReceiptException.invalid(); }
        @Override public String[] getParameterValues(String name) { throw PlatformReceiptException.invalid(); }
    }
}
