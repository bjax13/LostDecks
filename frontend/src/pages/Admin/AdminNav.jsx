import { Link, useLocation } from "react-router-dom";

function isCollectorsSection(path) {
  return path === "/admin" || (path.startsWith("/admin/") && !path.startsWith("/admin/reports"));
}

export function AdminNav() {
  const { pathname } = useLocation();
  const collectorsActive = isCollectorsSection(pathname);
  const reportsActive = pathname.startsWith("/admin/reports");

  return (
    <nav className="admin-nav" aria-label="Admin sections">
      {[
        { to: "/admin", label: "Collectors", active: collectorsActive },
        { to: "/admin/reports", label: "Reports", active: reportsActive },
      ].map((link) => {
        const active = link.active;
        return (
          <Link
            key={link.to}
            to={link.to}
            className={active ? "admin-nav__link admin-nav__link--active" : "admin-nav__link"}
            aria-current={active ? "page" : undefined}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
