import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { resolveWorkspacePage, workspacePagePath } from "../lib/navigation";

export function useWorkspaceNavigation() {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const resolvedPage = resolveWorkspacePage(location.pathname);
  const page = resolvedPage ?? "overview";

  useEffect(() => {
    if (resolvedPage === null) {
      navigate("/", { replace: true });
    } else if (location.pathname !== workspacePagePath(resolvedPage)) {
      // Canonicalise legacy/alias routes (e.g. /roadmap -> /mypath,
      // /overview -> /) without adding a history entry.
      navigate(workspacePagePath(resolvedPage), { replace: true });
    }
  }, [location.pathname, navigate, resolvedPage]);

  const setPage = (nextPage: string) => {
    navigate(workspacePagePath(nextPage));
  };

  const goToPage = (nextPage: string) => {
    setPage(nextPage);
    setMobileMoreOpen(false);
  };

  return {
    page,
    setPage,
    goToPage,
    mobileMoreOpen,
    setMobileMoreOpen,
  };
}
