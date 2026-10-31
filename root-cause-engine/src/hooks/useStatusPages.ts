import { useCallback, useEffect, useState } from "react";
import { fetchStatusPages, type StatusPageSetting } from "../services/statusPagesApi";

/** Each project's public status page setting; `reload` after changing one. */
export function useStatusPages(): { pages: StatusPageSetting[]; reload: () => void } {
  const [pages, setPages] = useState<StatusPageSetting[]>([]);

  const reload = useCallback(() => {
    fetchStatusPages()
      .then(setPages)
      .catch(() => {
        // Secondary data: keep the previous list if this fails.
      });
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { pages, reload };
}
