package com.manarah.platformsubscription;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import com.manarah.common.exception.ApiExceptions.*;

/** Catalogue policy only. No seed values, lifecycle changes or receipt/authority wiring. */
public final class PlatformPlanCatalogService {
    private PlatformPlanCatalogService() {}
    /** null limit = unknown; LIMITED/0 = zero; UNLIMITED/null = explicitly unlimited. */
    public record Limit(String mode, Long value) {}
    public record Terms(String billingPeriod, Set<String> eligibleAccountTypes, Limit teacherSeats,
            Limit activeStudents, Limit storageBytes, BigDecimal additionalStudentPrice,
            Map<String,Boolean> features, Map<String,Boolean> restrictions, Long version,
            @com.fasterxml.jackson.annotation.JsonFormat(shape=com.fasterxml.jackson.annotation.JsonFormat.Shape.STRING) Instant effectiveAt) {
        public Terms {
            eligibleAccountTypes=eligibleAccountTypes==null?null:Set.copyOf(eligibleAccountTypes);
            features=features==null?null:Map.copyOf(features);
            restrictions=restrictions==null?null:Map.copyOf(restrictions);
        }
    }
    public record Details(String key,String pricingMode,Terms terms,String availability,boolean purchasable) {}
    public static Details details(PlatformPlan p) {
        String state=!p.isPublished()?"DRAFT":p.getPricingMode()==null?"LEGACY_INCOMPLETE":
            p.getCommercialTerms().effectiveAt().isAfter(Instant.now())?"NOT_EFFECTIVE":"PUBLISHED";
        return new Details(p.getPublicKey(),p.getPricingMode(),p.getCommercialTerms(),state,
            "PUBLISHED".equals(state) && "FIXED".equals(p.getPricingMode()));
    }
    public static void validate(PlatformPlan p,boolean publication) {
        if(p.getCode()==null || !p.getCode().matches("[A-Z][A-Z0-9_-]{1,63}")
            || p.getName()==null || p.getName().isBlank() || p.getName().length()>255
            || p.getCurrency()==null || !p.getCurrency().matches("[A-Z]{3}"))bad();
        String mode=p.getPricingMode();Terms t=p.getCommercialTerms();
        if(mode==null) {
            if(publication || p.getPublicKey()!=null || t!=null || !money(p.getPrice()))bad();
            return; // old four-field requests may still create incomplete drafts
        }
        if(!Set.of("FIXED","QUOTE").contains(mode) || p.getPublicKey()==null
            || !p.getPublicKey().matches("[a-z][a-z0-9_-]{1,63}"))bad();
        if("FIXED".equals(mode)?!money(p.getPrice()):p.getPrice()!=null)bad();
        if(publication && "FIXED".equals(mode) && p.getPrice().signum()<=0)bad();
        if(t==null) {if(publication)bad();return;}
        if(t.version()==null || t.version()<1 || t.effectiveAt()==null
            || t.eligibleAccountTypes()==null || t.eligibleAccountTypes().isEmpty()
            || !Set.of("TEACHER","CENTER").containsAll(t.eligibleAccountTypes()))bad();
        if(t.billingPeriod()!=null && !"CALENDAR_MONTH".equals(t.billingPeriod()))bad();
        for(Limit l:new Limit[]{t.teacherSeats(),t.activeStudents(),t.storageBytes()}) {
            if(l!=null && !("LIMITED".equals(l.mode()) && l.value()!=null && l.value()>=0
                || "UNLIMITED".equals(l.mode()) && l.value()==null))bad();
        }
        if(t.additionalStudentPrice()!=null && !money(t.additionalStudentPrice()))bad();
        for(Map<String,Boolean> flags:Arrays.asList(t.features(),t.restrictions()))
            if(flags!=null && (flags.size()>100 || flags.entrySet().stream().anyMatch(e->
                !e.getKey().matches("[A-Z][A-Z0-9_]{0,63}") || e.getValue()==null)))bad();
        if(publication && "FIXED".equals(mode) && (t.billingPeriod()==null || t.teacherSeats()==null
            || t.activeStudents()==null || t.storageBytes()==null || t.additionalStudentPrice()==null
            || t.features()==null || t.restrictions()==null))bad();
    }
    private static boolean money(BigDecimal n){return n!=null && n.signum()>=0 && n.scale()<=2 && n.precision()-n.scale()<=10;}
    private static void bad(){throw new BadRequestException("INVALID_PLAN_TERMS");}
    public static void requirePurchase(PlatformPlan p,String accountType) {
        if(p.getPricingMode()==null)throw new ConflictException("PLAN_TERMS_INCOMPLETE");
        validate(p,true);
        if("QUOTE".equals(p.getPricingMode()))throw new ConflictException("PLAN_QUOTE_REQUIRED");
        if(p.getCommercialTerms().effectiveAt().isAfter(Instant.now()))throw new ConflictException("PLAN_NOT_EFFECTIVE");
        if(!p.getCommercialTerms().eligibleAccountTypes().contains(accountType))throw new ConflictException("PLAN_ACCOUNT_TYPE_INELIGIBLE");
    }
}
