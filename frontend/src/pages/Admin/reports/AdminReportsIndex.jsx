import { Link } from "react-router-dom";
import { AdminNav } from "../AdminNav";
import { ADMIN_REPORTS } from "./registry";

export function AdminReportsIndex() {
  return (
    <section className="collection-page">
      <header className="collection-page__header">
        <AdminNav />
        <h1>Reports</h1>
        <p>
          Site-wide views across every collector. Per-person collection views stay under Collectors.
        </p>
      </header>
      <ul className="admin-directory" aria-label="Reports">
        {ADMIN_REPORTS.map((report) => (
          <li key={report.id}>
            <Link to={report.path}>
              <span className="admin-directory__name">{report.title}</span>
              <span className="admin-directory__email">{report.description}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
