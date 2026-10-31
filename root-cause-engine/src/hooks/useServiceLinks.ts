import { useCallback, useEffect, useState } from "react";
import { fetchServiceLinks } from "../services/serviceLinksApi";
import type { Service, ServiceLink } from "../types/service";

/**
 * The real "depends on" chain between services. Reloads whenever the list of
 * services refreshes, so a link added or removed elsewhere shows up here too.
 */
export function useServiceLinks(services: Service[]): { links: ServiceLink[]; reload: () => void } {
  const [links, setLinks] = useState<ServiceLink[]>([]);

  const reload = useCallback(() => {
    fetchServiceLinks()
      .then(setLinks)
      .catch(() => {
        // Secondary data: a failed load just keeps the previous list.
      });
  }, []);

  useEffect(() => {
    reload();
  }, [reload, services]);

  return { links, reload };
}
