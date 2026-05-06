import { Link } from "react-router-dom";
import styles from "./HomePage.module.css";

export function HomePage() {
  return (
    <div className={styles.wrap}>
      <h1 className={styles.title}>Local-first utilities</h1>
      <p className={styles.lead}>
        Document and media tools plus a graphing calculator—organized so you can add more modules
        later. Heavy routes load on demand to keep the initial bundle smaller.
      </p>

      <section className={styles.cards}>
        <article className={styles.card}>
          <h2>Studio</h2>
          <p>PDF review and visual redaction, image markup, and lightweight video helpers.</p>
          <Link to="/studio">Open studio overview</Link>
        </article>
        <article className={styles.card}>
          <h2>Graphing calculator</h2>
          <p>Scientific expressions with parameters and a 2D plot powered by math sampling.</p>
          <Link to="/calculator">Open calculator</Link>
        </article>
      </section>

      <section className={styles.notice} aria-label="Privacy">
        <h2>Privacy</h2>
        <p>
          These tools run in your browser. Files you open are processed locally unless you add a
          server later. Do not rely on browser-only redaction for legal or classified workflows—
          underlying PDF content may remain recoverable without server-side sanitization.
        </p>
      </section>
    </div>
  );
}
