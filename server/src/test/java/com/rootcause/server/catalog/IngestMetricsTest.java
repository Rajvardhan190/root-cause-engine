package com.rootcause.server.catalog;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class IngestMetricsTest {

    @Test
    void validPercentagesAreKeptAndRoundedToOneDecimal() {
        assertEquals(42.3, IngestController.percentOrNull(42.34));
        assertEquals(0.0, IngestController.percentOrNull(0.0));
        assertEquals(100.0, IngestController.percentOrNull(100.0));
    }

    @Test
    void nonsenseValuesAreIgnored() {
        assertNull(IngestController.percentOrNull(null));
        assertNull(IngestController.percentOrNull(-1.0));
        assertNull(IngestController.percentOrNull(100.5));
        assertNull(IngestController.percentOrNull(Double.NaN));
        assertNull(IngestController.percentOrNull(Double.POSITIVE_INFINITY));
    }
}
