import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { resolveWorkspacePage, shouldUseHistoryBack, workspacePagePath } from "../lib/navigation";

export function useWorkspaceNavigation() {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const page = resolveWorkspacePage(location.pathname);

  useEffect(() => {
    // Canonicalise legacy/alias routes (e.g. /roadmap -> /mypath,
    // /overview -> /) without adding a history entry. Unknown routes
    // keep their URL and render the not-found page in place.
    if (page !== "not-found" && location.pathname !== workspacePagePath(page)) {
      navigate(workspacePagePath(page), { replace: true });
    }
  }, [location.pathname, navigate, page]);

  const setPage = (nextPage: string) => {
    navigate(workspacePagePath(nextPage));
  };

  const goToPage = (nextPage: string) => {
    setPage(nextPage);
    setMobileMoreOpen(false);
  };

  const goBack = () => {
    setMobileMoreOpen(false);
    if (shouldUseHistoryBack(window.history.state)) {
      navigate(-1);
    } else {
      navigate(workspacePagePath("overview"));
    }
  };

  return {
    page,
    setPage,
    goToPage,
    goBack,
    mobileMoreOpen,
    setMobileMoreOpen,
  };
}
