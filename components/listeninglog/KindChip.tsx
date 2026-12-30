// Album, EP, single or compilation, each in a colour of its own, wherever the Designer lists releases.
import { KIND_NAME, type Kind } from '@/lib/listeningLog';
import styles from './designer.module.css';

export default function KindChip({ kind }: { kind: Kind }) {
  return <span className={styles.kind} data-kind={kind}>{KIND_NAME[kind]}</span>;
}
