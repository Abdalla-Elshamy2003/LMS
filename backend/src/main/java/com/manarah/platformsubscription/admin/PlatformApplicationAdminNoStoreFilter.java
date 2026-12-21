package com.manarah.platformsubscription.admin;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;

/** Outer servlet filter: includes authentication errors and nested error dispatches. */
public final class PlatformApplicationAdminNoStoreFilter implements Filter {
    private static final String ROOT = "/api/platform/admin/applications";
    private static final String MARKER = PlatformApplicationAdminNoStoreFilter.class.getName();

    @Override public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        var r = (HttpServletRequest) request;
        String path = r.getRequestURI().substring(r.getContextPath().length());
        if (!Boolean.TRUE.equals(r.getAttribute(MARKER))
                && !path.equals(ROOT) && !path.startsWith(ROOT + "/")) {
            chain.doFilter(request, response);
            return;
        }
        r.setAttribute(MARKER, true);
        var out = new NoStoreResponse((HttpServletResponse) response);
        chain.doFilter(request, out);
    }

    private static final class NoStoreResponse extends HttpServletResponseWrapper {
        NoStoreResponse(HttpServletResponse response) { super(response); protect(); }
        private void protect() { super.setHeader("Cache-Control", "no-store"); }
        @Override public void setHeader(String name, String value) {
            if ("Cache-Control".equalsIgnoreCase(name)) protect(); else super.setHeader(name, value);
        }
        @Override public void addHeader(String name, String value) {
            if ("Cache-Control".equalsIgnoreCase(name)) protect(); else super.addHeader(name, value);
        }
        @Override public void reset() { super.reset(); protect(); }
        @Override public void sendError(int status) throws IOException { protect(); super.sendError(status); }
        @Override public void sendError(int status, String message) throws IOException {
            protect(); super.sendError(status, message);
        }
    }
}
