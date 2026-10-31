package com.rootcause.server.pricing;

import java.util.List;

/**
 * The plan shape returned to the Pricing page. `purchasable` tells the page
 * whether to show an online "pay" button (amountPaise > 0).
 */
public record PlanDto(
        String id,
        String name,
        String tagline,
        String price,
        String period,
        String cta,
        String ctaTo,
        boolean featured,
        boolean purchasable,
        List<String> features
) {
    public static PlanDto from(PlanEntity e) {
        return new PlanDto(
                e.getId(),
                e.getName(),
                e.getTagline(),
                e.getPrice(),
                e.getPeriod(),
                e.getCta(),
                e.getCtaTo(),
                e.isFeatured(),
                e.getAmountPaise() > 0,
                e.getFeatures()
        );
    }
}
