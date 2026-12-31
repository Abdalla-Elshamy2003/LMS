package com.manarah.platformsubscription.receipt;

import java.util.Set;
import static com.manarah.platformsubscription.receipt.PlatformReceiptScanner.Outcome;

/** Exact limit alerts verified in Cisco-Talos/clamav tag clamav-1.5.5,
 * libclamav/others.c (cli_checklimits, cli_checktimelimit, recursion check) and
 * libclamav/scanners.c (cl_scandesc_ex, cl_scanmap_ex). No heuristic-wide exclusion.
 * Retained pinned image: sha256:04ec99fc678d0470c78320cd8166f8993eb59e1a12a5efe44c6c28287d996cd5.
 * This classifier does not commission or activate the independent authority. */
final class PlatformReceiptClamdClassification {
    private PlatformReceiptClamdClassification() {}
    private static final Set<String> LIMITS=Set.of(
        "Heuristics.Limits.Exceeded.MaxFileSize", "Heuristics.Limits.Exceeded.MaxScanSize",
        "Heuristics.Limits.Exceeded.MaxFiles", "Heuristics.Limits.Exceeded.MaxScanTime",
        "Heuristics.Limits.Exceeded.MaxRecursion");
    static Outcome classify(String reply) {
        if("stream: OK".equals(reply))return Outcome.CLEAN;
        if(reply==null || !reply.matches("stream: [A-Za-z0-9_.() -]{1,180} FOUND"))return Outcome.UNKNOWN_FAILURE;
        String name=reply.substring("stream: ".length(),reply.length()-" FOUND".length());
        return LIMITS.contains(name)?Outcome.UNKNOWN_FAILURE:Outcome.INFECTED;
    }
}
