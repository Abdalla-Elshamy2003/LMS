package com.manarah.platformsubscription.billing;

import com.manarah.common.exception.ApiExceptions.BadRequestException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Locale;
import java.util.Set;

/** The checks every money form here shares: what an administrator or an owner types about a transfer. */
public final class BillingInput {
    public static final ZoneId CAIRO = ZoneId.of("Africa/Cairo");
    private static final BigDecimal MAX = new BigDecimal("10000000");
    private static final Set<String> METHODS = Set.of("INSTAPAY", "BANK_TRANSFER");

    private BillingInput() {}

    /** What an administrator saw on the bank or InstaPay statement. {@code verifiedByAdmin} must be true: it is their word that the money arrived. */
    public record ConfirmPayment(BigDecimal receivedAmount, String reference, LocalDate receivedOn, String method,
                                 Boolean verifiedByAdmin, String notes) {}

    public record Checked(BigDecimal amount, String reference, LocalDate receivedOn, String method, String notes) {}

    public static Checked confirmation(ConfirmPayment in, BigDecimal required) {
        if (in == null) throw new BadRequestException("اكتب بيانات الدفع");
        if (!Boolean.TRUE.equals(in.verifiedByAdmin())) throw new BadRequestException("أكّد إنك راجعت وصول المبلغ بنفسك");
        BigDecimal amount = money(in.receivedAmount(), "المبلغ المستلم");
        if (amount.compareTo(required) < 0)
            throw new BadRequestException("المبلغ المستلم أقل من المطلوب (" + required.toPlainString() + " ج.م). كلّم العميل يكمّل الباقي الأول.");
        return new Checked(amount, reference(in.reference()), day(in.receivedOn()), method(in.method()), optional(in.notes(), 1000, "الملاحظات"));
    }

    public static BigDecimal money(BigDecimal v, String label) {
        if (v == null || v.signum() <= 0) throw new BadRequestException(label + " لازم يكون أكبر من صفر");
        return signed(v, label);
    }

    public static BigDecimal signed(BigDecimal v, String label) {
        if (v == null || v.signum() == 0) throw new BadRequestException(label + " مطلوب");
        if (v.abs().compareTo(MAX) > 0) throw new BadRequestException(label + " أكبر من اللازم");
        if (v.stripTrailingZeros().scale() > 2) throw new BadRequestException(label + " بحد أقصى قرشين بعد العلامة");
        return v.setScale(2, java.math.RoundingMode.UNNECESSARY);
    }

    public static String reference(String raw) {
        String v = required(raw, 120, "رقم العملية");
        if (v.length() < 4) throw new BadRequestException("رقم العملية قصير. انسخه زي ما هو من كشف الحساب.");
        return v;
    }

    public static LocalDate day(LocalDate v) {
        LocalDate today = LocalDate.now(CAIRO);
        if (v == null) throw new BadRequestException("اختار تاريخ التحويل");
        if (v.isAfter(today)) throw new BadRequestException("تاريخ التحويل لسه ماجاش");
        if (v.isBefore(today.minusYears(1))) throw new BadRequestException("تاريخ التحويل قديم. راجعه تاني.");
        return v;
    }

    public static String method(String raw) {
        String v = raw == null || raw.isBlank() ? "INSTAPAY" : raw.trim().toUpperCase(Locale.ROOT);
        if (!METHODS.contains(v)) throw new BadRequestException("طريقة التحويل غير معروفة");
        return v;
    }

    public static String required(String raw, int max, String label) {
        String v = optional(raw, max, label);
        if (v == null) throw new BadRequestException(label + " مطلوب");
        return v;
    }

    public static String optional(String raw, int max, String label) {
        if (raw == null || raw.isBlank()) return null;
        String v = raw.trim();
        if (v.length() > max) throw new BadRequestException(label + " طويل. الحد " + max + " حرف.");
        if (v.indexOf('\0') >= 0) throw new BadRequestException(label + " فيه رموز غير مسموحة");
        return v;
    }
}
