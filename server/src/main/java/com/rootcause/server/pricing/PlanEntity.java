package com.rootcause.server.pricing;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.List;

/**
 * One pricing plan (Free / Pro / Enterprise) — the database version of the
 * tiers that used to be hard-coded in PricingPage.tsx.
 *
 * `price` is the label shown on the page; `amountPaise` is what Razorpay
 * actually charges (1 rupee = 100 paise). A plan is purchasable online only
 * when amountPaise > 0. Table auto-created by ddl-auto=update.
 */
@Entity
@Table(name = "plans")
public class PlanEntity {

    @Id
    private String id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String tagline;

    @Column(name = "price_label", nullable = false)
    private String price;

    private String period;

    @Column(name = "amount_paise", nullable = false)
    private long amountPaise;

    @Column(nullable = false)
    private String cta;

    @Column(name = "cta_to", nullable = false)
    private String ctaTo;

    @Column(nullable = false)
    private boolean featured;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb", nullable = false)
    private List<String> features;

    @Column(name = "display_order", nullable = false)
    private int displayOrder;

    protected PlanEntity() {
        // Required by JPA.
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getTagline() { return tagline; }
    public void setTagline(String tagline) { this.tagline = tagline; }

    public String getPrice() { return price; }
    public void setPrice(String price) { this.price = price; }

    public String getPeriod() { return period; }
    public void setPeriod(String period) { this.period = period; }

    public long getAmountPaise() { return amountPaise; }
    public void setAmountPaise(long amountPaise) { this.amountPaise = amountPaise; }

    public String getCta() { return cta; }
    public void setCta(String cta) { this.cta = cta; }

    public String getCtaTo() { return ctaTo; }
    public void setCtaTo(String ctaTo) { this.ctaTo = ctaTo; }

    public boolean isFeatured() { return featured; }
    public void setFeatured(boolean featured) { this.featured = featured; }

    public List<String> getFeatures() { return features; }
    public void setFeatures(List<String> features) { this.features = features; }

    public int getDisplayOrder() { return displayOrder; }
    public void setDisplayOrder(int displayOrder) { this.displayOrder = displayOrder; }
}
