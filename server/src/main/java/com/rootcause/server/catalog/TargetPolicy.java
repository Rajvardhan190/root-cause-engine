package com.rootcause.server.catalog;

import java.net.Inet4Address;
import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.Locale;

/**
 * Which addresses the server is allowed to check. Without this, anyone with an
 * account could make the server visit addresses that are only reachable from
 * inside its own network (a classic "server-side request forgery").
 *
 *  - Link-local addresses (169.254.x.x, fe80::), which include the cloud
 *    "metadata" service that hands out server credentials, are ALWAYS refused.
 *  - Private and special addresses (localhost, 0.x, 10.x, 172.16-31.x,
 *    192.168.x, 100.64.x, 192.0.0.x, 198.18-19.x, 240.x and up, fc00::, and
 *    IPv6 forms that wrap any of them) are allowed only when the server runs
 *    on your own computer (ALLOW_PRIVATE_TARGETS=true). Off by default.
 *
 * DNS rebinding (a name that answers "public" when checked and "private" a
 * moment later when connected to): the JVM keeps a looked-up address for
 * {@link #DNS_CACHE_SECONDS} seconds, so the connection right after the check
 * uses the same, already-checked address. Every redirect is checked again.
 */
public final class TargetPolicy {

    /** How long looked-up addresses are kept (set at start-up, see ServerApplication). */
    public static final int DNS_CACHE_SECONDS = 60;

    private TargetPolicy() {
    }

    /** Pin DNS answers for a while so "check, then connect" sees the same address. */
    public static void pinDnsAnswers() {
        java.security.Security.setProperty("networkaddress.cache.ttl", String.valueOf(DNS_CACHE_SECONDS));
        java.security.Security.setProperty("networkaddress.cache.negative.ttl", "10");
    }

    public static final String METADATA_MESSAGE =
            "That address belongs to the server's internal network and can't be checked.";
    public static final String PRIVATE_MESSAGE =
            "Private network addresses (like localhost or 192.168.x.x) can't be checked on this server. "
                    + "Use the public address of your site.";

    /** Why this host may not be checked, or null when it may. Unknown hosts are allowed (their checks just fail). */
    public static String problem(String host, boolean allowPrivate) {
        if (host == null || host.isBlank()) {
            return null;
        }
        String h = host.toLowerCase(Locale.ROOT);
        if (h.startsWith("[") && h.endsWith("]")) {
            h = h.substring(1, h.length() - 1);
        }
        if (h.equals("metadata.google.internal") || h.endsWith(".metadata.google.internal")) {
            return METADATA_MESSAGE;
        }
        InetAddress[] addresses;
        try {
            addresses = InetAddress.getAllByName(h);
        } catch (UnknownHostException | SecurityException e) {
            return null;
        }
        for (InetAddress a : addresses) {
            String why = classify(a, allowPrivate);
            if (why != null) {
                return why;
            }
        }
        return null;
    }

    static String classify(InetAddress a, boolean allowPrivate) {
        if (a.isLinkLocalAddress() || isIpv4MappedLinkLocal(a)) {
            return METADATA_MESSAGE;
        }
        if (allowPrivate) {
            return null;
        }
        if (a.isLoopbackAddress() || a.isAnyLocalAddress() || a.isSiteLocalAddress() || a.isMulticastAddress()) {
            return PRIVATE_MESSAGE;
        }
        byte[] b = a.getAddress();
        if (a instanceof Inet4Address && isSpecialIpv4(b)) {
            return PRIVATE_MESSAGE;
        }
        if (a instanceof Inet6Address) {
            if ((b[0] & 0xfe) == 0xfc) {
                return PRIVATE_MESSAGE; // fc00::/7, unique local
            }
            // IPv6 addresses that carry an IPv4 address inside (NAT64 64:ff9b::/96, IPv4-compatible ::a.b.c.d):
            // judge the IPv4 address they lead to.
            boolean nat64 = (b[0] & 0xff) == 0x00 && (b[1] & 0xff) == 0x64 && (b[2] & 0xff) == 0xff && (b[3] & 0xff) == 0x9b
                    && java.util.Arrays.equals(java.util.Arrays.copyOfRange(b, 4, 12), new byte[8]);
            boolean compatible = java.util.Arrays.equals(java.util.Arrays.copyOfRange(b, 0, 12), new byte[12]);
            if (nat64 || compatible) {
                try {
                    InetAddress inner = InetAddress.getByAddress(java.util.Arrays.copyOfRange(b, 12, 16));
                    return classify(inner, false);
                } catch (UnknownHostException ignored) {
                    return PRIVATE_MESSAGE;
                }
            }
        }
        return null;
    }

    /** IPv4 ranges that are never a public website. */
    private static boolean isSpecialIpv4(byte[] b) {
        int a0 = b[0] & 0xff;
        int a1 = b[1] & 0xff;
        return a0 == 0                                   // 0.0.0.0/8 "this network"
                || (a0 == 100 && (a1 & 0xc0) == 64)      // 100.64.0.0/10 carrier-grade NAT
                || (a0 == 192 && a1 == 0 && (b[2] & 0xff) == 0) // 192.0.0.0/24 protocol assignments
                || (a0 == 198 && (a1 == 18 || a1 == 19)) // 198.18.0.0/15 benchmarking
                || a0 >= 240;                            // 240.0.0.0/4 reserved + 255.255.255.255
    }

    private static boolean isIpv4MappedLinkLocal(InetAddress a) {
        byte[] b = a.getAddress();
        return b.length == 4 && (b[0] & 0xff) == 169 && (b[1] & 0xff) == 254;
    }
}
