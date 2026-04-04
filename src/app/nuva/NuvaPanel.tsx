import reduxStore from 'app/store/store';
import { useThunkDispatch } from 'app/store/thunk-dispatch';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import NuvaItemCard from './NuvaItemCard';
import { clearNuvaConversation, closeNuva, setNuvaError } from './nuva-actions';
import { NuvaMessage, NuvaState } from './nuva-reducer';
import { NUVA_MODELS, abortNuvaStream, sendNuvaMessage } from './nuva-orchestrator';
import * as styles from './NuvaPanel.m.scss';


const SUGGESTED_PROMPTS: { category: string; text: string }[] = [
  { category: '🗡️ Research', text: 'Which of my duplicate weapons should I keep?' },
  { category: '📦 Manage', text: 'Show me all my exotic weapons in the vault' },
  { category: '⚡ Loadout', text: 'Build me a solar ability loop for my Warlock' },
];

function nuvaStateSelector(state: { nuva: NuvaState }) {
  return state.nuva;
}

function nuvaApiKeySelector(state: any): string {
  return state.dimApi?.settings?.nuvaApiKey ?? '';
}

function nuvaModelSelector(state: any): string {
  return state.dimApi?.settings?.nuvaModel ?? 'claude-sonnet-4-6';
}

export default function NuvaPanel() {
  const dispatch = useThunkDispatch();
  const nuva = useSelector(nuvaStateSelector);
  const apiKey = useSelector(nuvaApiKeySelector);
  const model = useSelector(nuvaModelSelector);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [nuva.messages, scrollToBottom]);

  useEffect(() => {
    if (nuva.isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [nuva.isOpen]);

  const handleSend = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || nuva.isStreaming) return;

      if (!apiKey) {
        dispatch(
          setNuvaError(
            'No API key set. Add your Anthropic API key in Settings → Nuva Mode.',
          ),
        );
        return;
      }

      await sendNuvaMessage(
        trimmed,
        nuva.messages,
        apiKey,
        model,
        dispatch,
        reduxStore.getState,
      );
    },
    [nuva.isStreaming, nuva.messages, apiKey, model, dispatch],
  );

  const handlePromptClick = useCallback(
    (text: string) => {
      if (inputRef.current) {
        inputRef.current.value = text;
      }
      handleSend(text);
    },
    [handleSend],
  );

  const handleClose = useCallback(() => {
    abortNuvaStream();
    dispatch(closeNuva());
  }, [dispatch]);

  const handleClear = useCallback(() => {
    abortNuvaStream();
    dispatch(clearNuvaConversation());
  }, [dispatch]);

  const handleModelChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      dispatch({
        type: 'dim_api/SET_SETTING',
        payload: { nuvaModel: e.target.value },
      } as any);
    },
    [dispatch],
  );

  return (
    <AnimatePresence>
      {nuva.isOpen && (
        <motion.div
          className={styles.panel}
          initial={{ x: 420 }}
          animate={{ x: 0 }}
          exit={{ x: 420 }}
          transition={{ type: 'spring', duration: 0.3, bounce: 0 }}
        >
          {/* Header */}
          <div className={styles.header}>
            <span className={styles.title}>✨ Nuva</span>
            <select
              className={styles.modelSelect}
              value={model}
              onChange={handleModelChange}
              title="Model"
            >
              {NUVA_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <div className={styles.headerActions}>
              {nuva.messages.length > 0 && (
                <button className={styles.iconBtn} onClick={handleClear} title="Clear conversation">
                  Clear
                </button>
              )}
              <button className={styles.iconBtn} onClick={handleClose} title="Close Nuva" aria-label="Close">
                ✕
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className={styles.messages}>
            {nuva.messages.length === 0 ? (
              <div className={styles.emptyState}>
                <div className={styles.emptyTitle}>Ask anything about your vault</div>
                <div className={styles.suggestedPrompts}>
                  {SUGGESTED_PROMPTS.map((p) => (
                    <button
                      key={p.text}
                      className={styles.promptTile}
                      onClick={() => handlePromptClick(p.text)}
                    >
                      <div className={styles.promptCategory}>{p.category}</div>
                      {p.text}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              nuva.messages.map((msg) => (
                <MessageRow key={msg.id} message={msg} />
              ))
            )}

            {nuva.error && (
              <div className={styles.error}>
                <span>{nuva.error}</span>
                <button
                  className={styles.retryBtn}
                  onClick={() => dispatch(setNuvaError(null))}
                >
                  Dismiss
                </button>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <NuvaInput
            ref={inputRef}
            onSend={handleSend}
            disabled={nuva.isStreaming || !apiKey}
            placeholder={
              !apiKey
                ? 'Add API key in Settings → Nuva Mode'
                : nuva.isStreaming
                  ? 'Thinking…'
                  : 'Ask anything about your vault…'
            }
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const ITEM_TAG_RE = /<item id="([^"]+)"[^>]*\/>/g;

function renderText(text: string) {
  const parts = text.split(ITEM_TAG_RE);
  if (parts.length === 1) return text;
  return parts.map((part, i) =>
    i % 2 === 0 ? part : <NuvaItemCard key={i} itemId={part} />,
  );
}

function MessageRow({ message }: { message: NuvaMessage }) {
  return (
    <div className={styles.message} data-role={message.role}>
      <div className={styles.messageRole}>
        {message.role === 'user' ? 'You' : '✨ Nuva'}
      </div>
      <div className={styles.messageBubble}>
        {renderText(message.text)}
        {message.streaming && <span className={styles.cursor} aria-hidden />}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// NuvaInput — separated to keep ref forwarding clean
// ---------------------------------------------------------------------------
import { forwardRef } from 'react';

const NuvaInput = forwardRef<
  HTMLTextAreaElement,
  { onSend: (text: string) => void; disabled: boolean; placeholder: string }
>(function NuvaInput({ onSend, disabled, placeholder }, ref) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const target = e.currentTarget;
      onSend(target.value);
      target.value = '';
      // Reset textarea height
      target.style.height = 'auto';
    }
  };

  const handleInput = (e: React.FormEvent<HTMLTextAreaElement>) => {
    const target = e.currentTarget;
    target.style.height = 'auto';
    target.style.height = `${Math.min(target.scrollHeight, 160)}px`;
  };

  const handleSendClick = () => {
    const el = (ref as React.RefObject<HTMLTextAreaElement>)?.current;
    if (el) {
      onSend(el.value);
      el.value = '';
      el.style.height = 'auto';
    }
  };

  return (
    <div className={styles.inputArea}>
      <textarea
        ref={ref}
        className={styles.textarea}
        placeholder={placeholder}
        disabled={disabled}
        onKeyDown={handleKeyDown}
        onInput={handleInput}
        rows={1}
      />
      <button
        className={styles.sendBtn}
        onClick={handleSendClick}
        disabled={disabled}
        title="Send (Enter)"
      >
        ↑
      </button>
    </div>
  );
});
