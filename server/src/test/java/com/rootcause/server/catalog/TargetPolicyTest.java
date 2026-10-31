package com.rootcause.server.catalog;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class TargetPolicyTest {

    @Test
    void theCloudMetadataServiceIsAlwaysRefused() {
        for (boolean allowPrivate : new boolean[]{true, false}) {
            assertEquals(TargetPolicy.METADATA_MESSAGE, TargetPolicy.problem("169.254.169.254", allowPrivate));
            assertEquals(TargetPolicy.METADATA_MESSAGE, TargetPolicy.problem("169.254.170.2", allowPrivate));
            assertEquals(TargetPolicy.METADATA_MESSAGE, TargetPolicy.problem("[fe80::1]", allowPrivate));
            assertEquals(TargetPolicy.METADATA_MESSAGE, TargetPolicy.problem("metadata.google.internal", allowPrivate));
        }
    }

    @Test
    void privateAddressesAreAllowedOnlyOnYourOwnComputer() {
        for (String host : new String[]{"127.0.0.1", "localhost", "10.1.2.3", "172.16.0.9", "192.168.1.20",
                "100.64.3.4", "[::1]", "[fd00::5]", "0.0.0.0"}) {
            assertNull(TargetPolicy.problem(host, true), host);
            assertEquals(TargetPolicy.PRIVATE_MESSAGE, TargetPolicy.problem(host, false), host);
        }
    }

    @Test
    void publicAndUnknownAddressesAreFine() {
        assertNull(TargetPolicy.problem("8.8.8.8", false));
        assertNull(TargetPolicy.problem("172.32.0.1", false)); // just outside 172.16.0.0/12
        assertNull(TargetPolicy.problem("100.128.0.1", false)); // just outside 100.64.0.0/10
        assertNull(TargetPolicy.problem("no-such-host.invalid", false));
        assertNull(TargetPolicy.problem(null, false));
        assertNull(TargetPolicy.problem("198.20.0.1", false)); // just outside 198.18.0.0/15
        assertNull(TargetPolicy.problem("[2001:4860:4860::8888]", false)); // a public IPv6 address
    }

    @Test
    void specialRangesAndWrappedPrivateAddressesAreRefused() {
        for (String host : new String[]{"0.0.0.1", "192.0.0.8", "198.18.0.1", "198.19.255.1", "240.0.0.1",
                "255.255.255.255", "[64:ff9b::a00:1]", "[64:ff9b::7f00:1]", "[::7f00:1]"}) {
            assertEquals(TargetPolicy.PRIVATE_MESSAGE, TargetPolicy.problem(host, false), host);
        }
    }
}
