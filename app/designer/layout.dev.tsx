import DesignerBar from '@/components/designer/DesignerBar';
import styles from '@/components/designer/bar.module.css';

// Every page of the Designer sits under the same bar.
export default function DesignerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.wrap}>
      <DesignerBar />
      {children}
    </div>
  );
}
