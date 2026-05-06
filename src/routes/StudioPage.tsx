import { Link } from "react-router-dom";
import styles from "./StudioPage.module.css";

export function StudioPage() {
  return (
    <div className={styles.wrap}>
      <h1 className={styles.title}>Studio</h1>
      <p className={styles.lead}>
        Pick a tool. Each section is lazy-loaded so future additions do not bloat the home screen.
      </p>
      <ul className={styles.list}>
        <li>
          <Link to="/studio/pdf">PDF — view pages and apply visual redaction bars</Link>
        </li>
        <li>
          <Link to="/studio/images">Images — open photos, draw rectangles, export PNG</Link>
        </li>
        <li>
          <Link to="/studio/video">Video — thumbnails and WebM clip capture from a time range</Link>
        </li>
      </ul>
    </div>
  );
}
