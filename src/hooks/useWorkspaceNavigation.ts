import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

const VALID_PAGES = new Set([
  "",
  "overview",
  "mypath",
  "roadmap",
  "knowledge",
  "projects",
  "resources",
  "interview",
  "review",
  "settings",
]);

export function useWorkspaceNavigation() {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const routePage = location.pathname.split("/").filter(Boolean).join("/");
  const page = routePage || "overview";

  useEffect(() => {
    if (!VALID_PAGES.has(routePage)) {
      navigate("/", { replace: true });
    }
  }, [navigate, routePage]);

  const setPage = (nextPage: string) => {
    navigate(nextPage === "overview" ? "/" : `/${nextPage}`);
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
