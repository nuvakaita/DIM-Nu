import { useThunkDispatch } from 'app/store/thunk-dispatch';
import { useSelector } from 'react-redux';
import { openNuva } from './nuva-actions';
import { NuvaState } from './nuva-reducer';
import * as styles from './NuvaPanel.m.scss';

function nuvaStateSelector(state: { nuva: NuvaState }) {
  return state.nuva;
}

export default function NuvaButton({ className }: { className?: string }) {
  const dispatch = useThunkDispatch();
  const { isOpen, isStreaming } = useSelector(nuvaStateSelector);

  if (isOpen) return null;

  return (
    <button
      type="button"
      className={`${className ?? ''} ${styles.nuvaButton}`}
      onClick={() => dispatch(openNuva())}
      title="Nuva — AI vault assistant (N)"
      aria-label="Open Nuva AI assistant"
    >
      ✨
      {isStreaming && <span className={styles.streamingDot} aria-hidden />}
    </button>
  );
}
