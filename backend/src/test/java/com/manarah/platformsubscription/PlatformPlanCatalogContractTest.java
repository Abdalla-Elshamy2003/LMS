package com.manarah.platformsubscription;

import org.junit.jupiter.api.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static com.manarah.platformsubscription.PlatformPlanCatalogService.*;

class PlatformPlanCatalogContractTest {
    static Terms terms(){return new Terms("CALENDAR_MONTH",Set.of("TEACHER","CENTER"),new Limit("LIMITED",11L),
        new Limit("LIMITED",23L),new Limit("LIMITED",4096L),new BigDecimal("2.50"),Map.of("TEST_FEATURE",true),Map.of(),1L,Instant.parse("2020-01-01T00:00:00Z"));}
    static void complete(PlatformPlan p){p.setPublicKey(p.getCode().toLowerCase(Locale.ROOT));p.setPricingMode("FIXED");p.setCommercialTerms(terms());}
    static PlatformPlan plan(){var p=new PlatformPlan();p.setCode("SYNTHETIC");p.setName("Synthetic");p.setCurrency("EGP");p.setPrice(new BigDecimal("17.25"));complete(p);return p;}
    @Test void fixedPublicationAndAccountEligibility(){var p=plan();validate(p,true);p.setPublished(true);assertThat(details(p).purchasable()).isTrue();requirePurchase(p,"CENTER");assertThatThrownBy(()->requirePurchase(p,"STUDENT")).hasMessage("PLAN_ACCOUNT_TYPE_INELIGIBLE");}
    @Test void quoteIsNotFree(){var p=plan();p.setPricingMode("QUOTE");assertThatThrownBy(()->validate(p,true)).hasMessage("INVALID_PLAN_TERMS");p.setPrice(null);validate(p,true);assertThatThrownBy(()->requirePurchase(p,"CENTER")).hasMessage("PLAN_QUOTE_REQUIRED");}
    @Test void legacyPublishedRemainsVisibleButCannotBePurchased(){var p=plan();p.setPublicKey(null);p.setPricingMode(null);p.setCommercialTerms(null);p.setPublished(true);assertThat(details(p).availability()).isEqualTo("LEGACY_INCOMPLETE");assertThat(p.getPrice()).isEqualByComparingTo("17.25");assertThatThrownBy(()->requirePurchase(p,"CENTER")).hasMessage("PLAN_TERMS_INCOMPLETE");assertThatThrownBy(()->validate(p,true)).hasMessage("INVALID_PLAN_TERMS");}
    @Test void unknownZeroAndUnlimitedRemainDifferent(){var p=plan();var t=terms();p.setCommercialTerms(new Terms(t.billingPeriod(),t.eligibleAccountTypes(),new Limit("LIMITED",0L),new Limit("UNLIMITED",null),null,t.additionalStudentPrice(),t.features(),t.restrictions(),t.version(),t.effectiveAt()));validate(p,false);assertThatThrownBy(()->validate(p,true)).hasMessage("INVALID_PLAN_TERMS");}
    @Test void missingTermsNeverBecomeMonthlyOrZero(){var p=plan();p.setCommercialTerms(null);validate(p,false);assertThatThrownBy(()->validate(p,true)).hasMessage("INVALID_PLAN_TERMS");assertThat(details(p).availability()).isEqualTo("DRAFT");}
    @Test void futureTermsCannotBePurchased(){var p=plan();var t=terms();p.setCommercialTerms(new Terms(t.billingPeriod(),t.eligibleAccountTypes(),t.teacherSeats(),t.activeStudents(),t.storageBytes(),t.additionalStudentPrice(),t.features(),t.restrictions(),1L,Instant.now().plusSeconds(3600)));p.setPublished(true);assertThat(details(p).availability()).isEqualTo("NOT_EFFECTIVE");assertThatThrownBy(()->requirePurchase(p,"TEACHER")).hasMessage("PLAN_NOT_EFFECTIVE");}
    @Test void structuredSerializationRetainsLegacyFields()throws Exception{var json=new com.fasterxml.jackson.databind.ObjectMapper().findAndRegisterModules();var p=plan();var view=new PlatformSubscriptionDtos.PlanView(1L,p.getCode(),p.getName(),p.getPrice(),p.getCurrency(),details(p));var tree=json.readTree(json.writeValueAsString(view));assertThat(tree.get("price").decimalValue()).isEqualByComparingTo("17.25");assertThat(tree.at("/catalogue/terms/storageBytes/value").asLong()).isEqualTo(4096);assertThat(tree.at("/catalogue/terms/eligibleAccountTypes").size()).isEqualTo(2);}

    @Test void zeroFixedPriceIsDraftOnlyAndCannotCreateApplicationInvoiceOrEvent() {
        var p=plan();p.setId(7L);p.setPrice(BigDecimal.ZERO);
        validate(p,false);
        assertThatThrownBy(()->validate(p,true)).hasMessage("INVALID_PLAN_TERMS");
        p.setPublished(true);
        assertThatThrownBy(()->requirePurchase(p,"CENTER")).hasMessage("INVALID_PLAN_TERMS");
        var plans=org.mockito.Mockito.mock(PlatformPlanRepository.class);
        var applications=org.mockito.Mockito.mock(PlatformApplicationRepository.class);
        var invoices=org.mockito.Mockito.mock(PlatformApplicationInvoiceRepository.class);
        var events=org.mockito.Mockito.mock(PlatformApplicationEventRepository.class);
        var tokens=org.mockito.Mockito.mock(PlatformApplicationTokenService.class);
        var jdbc=org.mockito.Mockito.mock(org.springframework.jdbc.core.JdbcTemplate.class);
        org.mockito.Mockito.when(plans.findById(7L)).thenReturn(Optional.of(p));
        org.mockito.Mockito.when(applications.findByIdempotencyKeyHash(org.mockito.ArgumentMatchers.anyString())).thenReturn(Optional.empty());
        var service=new PlatformApplicationService(plans,applications,invoices,events,tokens,jdbc);
        var request=new PlatformApplicationDtos.SubmitRequest(7L,"CENTER","Synthetic","synthetic@example.test",
            "+201234567890","Synthetic",null,null,null,null);
        assertThatThrownBy(()->service.submit("zero-price-test-key",request)).hasMessage("INVALID_PLAN_TERMS");
        org.mockito.Mockito.verify(applications,org.mockito.Mockito.never()).saveAndFlush(org.mockito.ArgumentMatchers.any());
        org.mockito.Mockito.verifyNoInteractions(invoices,events,tokens);
    }

    /** Explicit opt-in; the runner must first verify the task's container identity and network isolation. */
    @Test
    @org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable(named="MANARAH_CATALOGUE_DB_TESTS",matches="1")
    void postgresUpgradeConstraintsHistoryAndConcurrentTransitions()throws Exception {
        assertThat(System.getenv("CATALOGUE_TASK")).isEqualTo("8eb543");
        assertThat(System.getenv("MANARAH_TEST_PG_URL")).isEqualTo("jdbc:postgresql://127.0.0.1:5432/catalogue_disposable");
        var ds=new org.postgresql.ds.PGSimpleDataSource();ds.setURL(System.getenv("MANARAH_TEST_PG_URL"));ds.setUser("catalogue_owner");ds.setPassword("synthetic");
        try(var c=ds.getConnection()) {assertThat(scalar(c,"SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname=current_database()")).isEqualTo("manarah-disposable-test");}
        Map<String,java.util.function.Supplier<Object>> settings=new HashMap<>();
        com.manarah.TestDatabase.register(settings::put,"catalogue-upgrade-"+UUID.randomUUID());
        ds.setURL((String)settings.get("spring.datasource.url").get());
        org.flywaydb.core.Flyway.configure().dataSource(ds).locations("classpath:db/migration/postgres").target("46").load().migrate();
        String application,invoice;
        try(var c=ds.getConnection()) {
            sql(c,"INSERT INTO platform_plans(code,name,price,currency,published) VALUES ('LEGACY_TEST','Legacy',17.25,'EGP',true)");
            sql(c,"INSERT INTO platform_plans(code,name,price,currency,published) VALUES ('LEGACY_ZERO','Historical zero',0,'EGP',true)");
            sql(c,"INSERT INTO platform_applications(public_ref,idempotency_key_hash,request_fingerprint,account_type,full_name,email,phone,institution_name,plan_id,plan_code,plan_name,plan_price,plan_currency,submitted_at) SELECT 'SUB-TEST',repeat('a',64),repeat('b',64),'CENTER','Synthetic','test@example.test','000','Synthetic',id,code,name,price,currency,now() FROM platform_plans WHERE code='LEGACY_TEST'");
            sql(c,"INSERT INTO platform_application_invoices(application_id,amount,currency,issued_at,expires_at) SELECT id,plan_price,plan_currency,now(),now()+interval '1 day' FROM platform_applications WHERE public_ref='SUB-TEST'");
            application=scalar(c,"SELECT row_to_json(a)::text FROM platform_applications a");invoice=scalar(c,"SELECT row_to_json(i)::text FROM platform_application_invoices i");
        }
        org.flywaydb.core.Flyway.configure().dataSource(ds).locations("classpath:db/migration/postgres").load().migrate();
        String json=new com.fasterxml.jackson.databind.ObjectMapper().findAndRegisterModules().writeValueAsString(terms());
        try(var c=ds.getConnection()) {
            assertThat(scalar(c,"SELECT max(version::int) FROM flyway_schema_history WHERE success")).isEqualTo("47");
            assertThat(scalar(c,"SELECT row_to_json(a)::text FROM platform_applications a")).isEqualTo(application);
            assertThat(scalar(c,"SELECT row_to_json(i)::text FROM platform_application_invoices i")).isEqualTo(invoice);
            assertThat(scalar(c,"SELECT published AND price=17.25 AND pricing_mode IS NULL AND commercial_terms IS NULL FROM platform_plans WHERE code='LEGACY_TEST'")).isEqualTo("t");
            assertThat(scalar(c,"SELECT published AND price=0 AND pricing_mode IS NULL FROM platform_plans WHERE code='LEGACY_ZERO'")).isEqualTo("t");
            rejected(c,"UPDATE platform_application_invoices SET amount=99");
            rejected(c,"UPDATE platform_applications SET plan_price=99");
            rejected(c,"UPDATE platform_plans SET price=99 WHERE code='LEGACY_TEST'");
            rejected(c,"INSERT INTO platform_plans(code,name,price,currency,published) VALUES ('BAD','Bad',1,'EGP',true)");
            rejected(c,"INSERT INTO platform_plans(code,name,price,currency,public_key,pricing_mode) VALUES ('BAD','Bad',0,'EGP','quote-test','QUOTE')");
            rejected(c,"INSERT INTO platform_plans(code,name,price,currency,public_key) VALUES ('BAD','Bad',1,'EGP','mixed')");
            rejected(c,"INSERT INTO platform_plans(code,name,price,currency,public_key,pricing_mode,commercial_terms,published) VALUES ('BAD','Bad',1,'EGP','bad-test','FIXED','{}',true)");
            try(var p=c.prepareStatement("INSERT INTO platform_plans(code,name,price,currency,public_key,pricing_mode,commercial_terms) VALUES ('FIXED_TEST','Synthetic',17.25,'EGP','fixed-test','FIXED',?::jsonb)")){p.setString(1,json);p.executeUpdate();}
            try(var p=c.prepareStatement("INSERT INTO platform_plans(code,name,price,currency,public_key,pricing_mode,commercial_terms) VALUES ('ZERO_TEST','Synthetic',0,'EGP','zero-test','FIXED',?::jsonb)")){p.setString(1,json);p.executeUpdate();}
            assertThat(scalar(c,"SELECT NOT published AND price=0 FROM platform_plans WHERE code='ZERO_TEST'")).isEqualTo("t");
            assertThatThrownBy(()->sql(c,"UPDATE platform_plans SET published=true WHERE code='ZERO_TEST'"))
                .isInstanceOf(java.sql.SQLException.class).hasMessageContaining("INVALID_PLAN_TERMS");
            assertThatThrownBy(()->{try(var p=c.prepareStatement("INSERT INTO platform_plans(code,name,price,currency,public_key,pricing_mode,commercial_terms,published) VALUES ('ZERO_INSERT','Synthetic',0,'EGP','zero-insert','FIXED',?::jsonb,true)")){p.setString(1,json);p.executeUpdate();}})
                .isInstanceOf(java.sql.SQLException.class).hasMessageContaining("INVALID_PLAN_TERMS");
            try(var p=c.prepareStatement("INSERT INTO platform_plans(code,name,price,currency,public_key,pricing_mode,commercial_terms,published) VALUES ('QUOTE_TEST','Synthetic',NULL,'EGP','quote-test','QUOTE',?::jsonb,true)")){p.setString(1,json);p.executeUpdate();}
            assertThat(scalar(c,"SELECT price IS NULL FROM platform_plans WHERE code='QUOTE_TEST'")).isEqualTo("t");
            rejected(c,"UPDATE platform_plans SET commercial_terms=jsonb_set(commercial_terms,'{eligibleAccountTypes}','[\"STUDENT\"]') WHERE code='FIXED_TEST'");
            rejected(c,"UPDATE platform_plans SET commercial_terms=commercial_terms-'billingPeriod',published=true WHERE code='FIXED_TEST'");
        }
        try(var pool=java.util.concurrent.Executors.newFixedThreadPool(2)) {
            var start=new java.util.concurrent.CountDownLatch(1);
            var tasks=new ArrayList<java.util.concurrent.Future<String>>();
            for(int n=0;n<2;n++){final int index=n;tasks.add(pool.submit(()->{start.await();try(var c=ds.getConnection()) {try{sql(c,"INSERT INTO platform_plans(code,name,price,currency,public_key,pricing_mode) VALUES ('RACE_"+index+"','Synthetic',1,'EGP','same-key','FIXED')");return "CREATED";}catch(java.sql.SQLException ex){return ex.getSQLState();}}}));}
            start.countDown();assertThat(List.of(tasks.get(0).get(),tasks.get(1).get())).containsExactlyInAnyOrder("CREATED","23505");
            var publish=new java.util.concurrent.CountDownLatch(1);var outcomes=new ArrayList<java.util.concurrent.Future<Boolean>>();
            for(int n=0;n<2;n++)outcomes.add(pool.submit(()->{publish.await();try(var c=ds.getConnection()){c.setAutoCommit(false);boolean already;try(var s=c.createStatement();var r=s.executeQuery("SELECT published FROM platform_plans WHERE code='FIXED_TEST' FOR UPDATE")){r.next();already=r.getBoolean(1);}if(!already)sql(c,"UPDATE platform_plans SET published=true WHERE code='FIXED_TEST'");c.commit();return !already;}}));
            publish.countDown();assertThat(List.of(outcomes.get(0).get(),outcomes.get(1).get())).containsExactlyInAnyOrder(true,false);
        }
        try(var c=ds.getConnection()) {rejected(c,"UPDATE platform_plans SET commercial_terms=jsonb_set(commercial_terms,'{version}','2') WHERE code='FIXED_TEST'");}
    }
    static String scalar(java.sql.Connection c,String sql)throws Exception{try(var s=c.createStatement();var r=s.executeQuery(sql)){r.next();return r.getString(1);}}
    static void sql(java.sql.Connection c,String sql)throws java.sql.SQLException{try(var s=c.createStatement()){s.execute(sql);}}
    static void rejected(java.sql.Connection c,String sql){assertThatThrownBy(()->sql(c,sql)).isInstanceOf(java.sql.SQLException.class);}
}
