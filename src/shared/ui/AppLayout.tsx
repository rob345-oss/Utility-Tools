import { Suspense } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { APP_NAME } from "../lib/constants";
import styles from "./AppLayout.module.css";

export function AppLayout() {
  const link = ({ isActive }: { isActive: boolean }) =>
    `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`.trim();
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <NavLink to="/" end>
            {APP_NAME}
          </NavLink>
        </div>
        <nav className={styles.nav}>
          <NavLink to="/studio" className={link}>
            Studio
          </NavLink>
          <NavLink to="/studio/pdf" className={link}>
            PDF
          </NavLink>
          <NavLink to="/studio/images" className={link}>
            Images
          </NavLink>
          <NavLink to="/studio/video" className={link}>
            Video
          </NavLink>
          <NavLink to="/calculator" className={link}>
            Calculator
          </NavLink>
        </nav>
      </header>
      <main className={styles.main}>
        <Suspense fallback={<p className={styles.fallback}>Loading…</p>}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
