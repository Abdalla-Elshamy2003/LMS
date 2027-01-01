package com.manarah;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;

/** Small JSON-over-MockMvc helpers for tests that walk through the staff screens' endpoints. */
public abstract class PeopleTestBase {
    @Autowired protected MockMvc mvc;
    @Autowired protected ObjectMapper json;

    protected record Reply(int status, JsonNode body) {}

    protected Reply send(HttpMethod method, String path, String token, Object body) throws Exception {
        var req = request(method, path);
        if (token != null) req.header("Authorization", "Bearer " + token);
        if (body != null) req.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        var res = mvc.perform(req).andReturn().getResponse();
        String text = res.getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        return new Reply(res.getStatus(), text.isBlank() ? json.createObjectNode() : json.readTree(text));
    }

    protected JsonNode ok(HttpMethod method, String path, String token, Object body) throws Exception {
        Reply r = send(method, path, token, body);
        assertThat(r.status()).as(method + " " + path + " " + r.body()).isBetween(200, 299);
        return r.body();
    }

    protected JsonNode get(String path, String token) throws Exception { return ok(HttpMethod.GET, path, token, null); }
    protected JsonNode post(String path, String token, Object body) throws Exception { return ok(HttpMethod.POST, path, token, body); }
    protected int code(HttpMethod method, String path, String token, Object body) throws Exception { return send(method, path, token, body).status(); }

    protected String login(String email) throws Exception {
        return post("/api/auth/login", null, Map.of("email", email, "password", "manarah123")).get("accessToken").asText();
    }

    protected long course(String token, String title) throws Exception {
        return post("/api/courses", token, Map.of("title", title, "subject", "علوم", "price", 0)).path("summary").path("id").asLong();
    }

    protected long student(String token, String name) throws Exception {
        return post("/api/students", token, Map.of("fullName", name)).path("summary").path("id").asLong();
    }
}
