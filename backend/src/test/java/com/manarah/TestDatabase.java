package com.manarah;

import org.springframework.test.context.DynamicPropertyRegistry;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

/**
 * One fixture-owned disposable database per run, including its own public schema.
 * Schema-only isolation cannot isolate migrations with public-qualified objects.
 * Requires an explicitly marked disposable local container and a test-only CREATEDB
 * migration owner. No datasource fallback, production configuration, or role creation.
 */
public final class TestDatabase {
    private TestDatabase() {}
    private static final Map<String,String> DATABASES = new HashMap<>();

    private static String required(String name) {
        String value=System.getenv(name);
        if(value==null) throw new IllegalStateException("Explicit test setting required: "+name);
        return value;
    }

    private static synchronized String database(String run,String url,String user,String password) {
        if(run==null || run.isBlank()) throw new IllegalArgumentException("Fixture identity required");
        if(DATABASES.containsKey(run)) return DATABASES.get(run);
        String name="fixture_"+UUID.randomUUID().toString().replace("-", "");
        try(var connection=DriverManager.getConnection(url,user,password);var statement=connection.createStatement()) {
            try(var result=statement.executeQuery("SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname=current_database()")) {
                if(!result.next() || !"manarah-disposable-test".equals(result.getString(1)))
                    throw new IllegalStateException("Bootstrap database lacks disposable-task marker");
            }
            statement.execute("CREATE DATABASE "+name+" TEMPLATE template0");
        } catch(SQLException e) { throw new IllegalStateException("Cannot provision isolated test database",e); }
        String fixtureUrl=url.substring(0,url.lastIndexOf('/')+1)+name;
        DATABASES.put(run,fixtureUrl);
        Runtime.getRuntime().addShutdownHook(new Thread(()->{
            try(var connection=DriverManager.getConnection(url,user,password);var statement=connection.createStatement()) {
                statement.execute("DROP DATABASE IF EXISTS "+name+" WITH (FORCE)");
            } catch(SQLException e) {
                // The task-owned container is also removed by the test runner.
                System.err.println("Disposable fixture cleanup failed: "+e.getSQLState());
            }
        },"cleanup-"+name));
        return fixtureUrl;
    }

    public static void register(DynamicPropertyRegistry props, String run) {
        String pgUrl=required("MANARAH_TEST_PG_URL");
        if(!"1".equals(required("MANARAH_TEST_PG_DISPOSABLE"))
            || !pgUrl.matches("jdbc:postgresql://127\\.0\\.0\\.1:[0-9]+/[a-z0-9_]+_disposable"))
            throw new IllegalStateException("Explicit loopback disposable container database required");
        String user=required("MANARAH_TEST_PG_USER");
        String password=required("MANARAH_TEST_PG_PASSWORD");
        String fixtureUrl=database(run,pgUrl,user,password);
        props.add("spring.datasource.url", () -> fixtureUrl);
        props.add("spring.datasource.username", () -> user);
        props.add("spring.datasource.password", () -> password);
        props.add("spring.flyway.url", () -> fixtureUrl);
        props.add("spring.flyway.user", () -> user);
        props.add("spring.flyway.password", () -> password);
        props.add("spring.flyway.schemas", () -> "public");
        props.add("spring.flyway.default-schema", () -> "public");
        props.add("spring.flyway.create-schemas", () -> "true");
    }
}
