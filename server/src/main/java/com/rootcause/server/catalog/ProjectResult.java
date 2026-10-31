package com.rootcause.server.catalog;

import java.util.List;

/**
 * What POST /api/projects returns: the services that were created (in chain
 * order, front part first), the links between them, and, for an app project,
 * the app's API key (shown this one time only).
 */
public record ProjectResult(
        List<ServiceDto> services,
        List<ServiceLinkController.LinkDto> links,
        String appServiceId,
        String appKey
) {
}
