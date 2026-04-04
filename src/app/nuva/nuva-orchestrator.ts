import { RootState } from 'app/store/types';
import { Dispatch } from 'redux';
import {
  addUserMessage,
  appendAssistantChunk,
  finalizeAssistantMessage,
  setNuvaError,
  setNuvaStreaming,
  startAssistantMessage,
} from './nuva-actions';
import { buildInventoryContext } from './nuva-context';
import { NuvaMessage } from './nuva-reducer';
import { NUVA_TOOL_DEFS, executeNuvaTool } from './nuva-tools';

export const NUVA_MODELS = [
  { id: 'claude-sonnet-4-6', label: 'Sonnet 4.6 (Recommended)' },
  { id: 'claude-opus-4-6', label: 'Opus 4.6 (Most Capable)' },
  { id: 'claude-haiku-4-5-20251001', label: 'Haiku 4.5 (Fastest)' },
] as const;

export type NuvaModelId = (typeof NUVA_MODELS)[number]['id'];

const ANTHROPIC_API = 'https://api.anthropic.com/v1/messages';

const BASE_SYSTEM_PROMPT = `You are Nuva, an expert Destiny 2 AI companion embedded in DIM (Destiny Item Manager).
You help players manage their vault, evaluate weapon rolls, build loadouts, and understand the current meta.

Be direct, opinionated, and practical. Give specific recommendations, not hedged non-answers.
When you're uncertain about current game state (patches, meta shifts), say so briefly and proceed.
Keep responses concise — this is a sidebar panel, not a wiki article.

When referencing specific items from the player's inventory, embed them inline using:
  <item id="ITEM_INSTANCE_ID" />
This renders a live item card the player can click. Only use this for items you know exist in inventory.`;

// ---------------------------------------------------------------------------
// Internal API message types
// ---------------------------------------------------------------------------

type ApiTextBlock = { type: 'text'; text: string };
type ApiToolUseBlock = { type: 'tool_use'; id: string; name: string; input: unknown };
type ApiToolResultBlock = { type: 'tool_result'; tool_use_id: string; content: string };
type ApiContentBlock = ApiTextBlock | ApiToolUseBlock | ApiToolResultBlock;

interface ApiMessage {
  role: 'user' | 'assistant';
  content: string | ApiContentBlock[];
}

// ---------------------------------------------------------------------------
// Building blocks being collected during one streaming turn
// ---------------------------------------------------------------------------

interface BuildingTextBlock { type: 'text'; index: number; text: string }
interface BuildingToolUseBlock { type: 'tool_use'; index: number; id: string; name: string; inputJson: string }
type BuildingBlock = BuildingTextBlock | BuildingToolUseBlock;

// ---------------------------------------------------------------------------
// Stream abort controller
// ---------------------------------------------------------------------------

let abortController: AbortController | null = null;

export function abortNuvaStream() {
  abortController?.abort();
  abortController = null;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildApiMessages(history: NuvaMessage[]): ApiMessage[] {
  return history.map((m) => ({ role: m.role, content: m.text }));
}

// ---------------------------------------------------------------------------
// Core streaming turn — supports the full agentic tool loop
// ---------------------------------------------------------------------------

async function streamTurn(
  apiMessages: ApiMessage[],
  systemPrompt: string,
  assistantMsgId: string,
  apiKey: string,
  model: string,
  getState: () => RootState,
  dispatch: Dispatch,
  signal: AbortSignal,
  depth: number,
): Promise<void> {
  if (depth > 6) {
    // Safety valve: max 6 tool-use rounds per user turn
    dispatch(appendAssistantChunk({ id: assistantMsgId, chunk: '\n\n[Max tool depth reached]' }));
    dispatch(finalizeAssistantMessage({ id: assistantMsgId }));
    dispatch(setNuvaStreaming(false));
    return;
  }

  const response = await fetch(ANTHROPIC_API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model,
      max_tokens: 2048,
      stream: true,
      system: systemPrompt,
      tools: NUVA_TOOL_DEFS,
      messages: apiMessages,
    }),
    signal,
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: { message: response.statusText } }));
    throw new Error(err?.error?.message ?? `API error ${response.status}`);
  }

  if (!response.body) throw new Error('No response body');

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  // Blocks being built during this stream
  const blocks: Map<number, BuildingBlock> = new Map();
  let stopReason: string | null = null;

  outer: while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const data = line.slice(6).trim();
      if (data === '[DONE]') break outer;

      let event: Record<string, unknown>;
      try {
        event = JSON.parse(data);
      } catch {
        continue;
      }

      switch (event.type) {
        case 'content_block_start': {
          const idx = event.index as number;
          const block = event.content_block as Record<string, unknown>;
          if (block.type === 'text') {
            blocks.set(idx, { type: 'text', index: idx, text: '' });
          } else if (block.type === 'tool_use') {
            blocks.set(idx, {
              type: 'tool_use',
              index: idx,
              id: block.id as string,
              name: block.name as string,
              inputJson: '',
            });
          }
          break;
        }

        case 'content_block_delta': {
          const idx = event.index as number;
          const delta = event.delta as Record<string, unknown>;
          const block = blocks.get(idx);
          if (!block) break;

          if (block.type === 'text' && delta.type === 'text_delta' && delta.text) {
            block.text += delta.text as string;
            dispatch(appendAssistantChunk({ id: assistantMsgId, chunk: delta.text as string }));
          } else if (block.type === 'tool_use' && delta.type === 'input_json_delta' && delta.partial_json) {
            block.inputJson += delta.partial_json as string;
          }
          break;
        }

        case 'message_delta': {
          const delta = event.delta as Record<string, unknown>;
          stopReason = (delta.stop_reason as string) ?? null;
          break;
        }
      }
    }
  }

  if (stopReason === 'tool_use') {
    // Gather all completed blocks for the assistant turn content
    const assistantContent: ApiContentBlock[] = [];
    const toolResults: ApiToolResultBlock[] = [];

    for (const block of blocks.values()) {
      if (block.type === 'text' && block.text) {
        assistantContent.push({ type: 'text', text: block.text });
      } else if (block.type === 'tool_use') {
        let toolInput: unknown = {};
        try {
          toolInput = JSON.parse(block.inputJson);
        } catch {
          /* leave as {} */
        }
        assistantContent.push({ type: 'tool_use', id: block.id, name: block.name, input: toolInput });

        // Execute the tool
        const result = executeNuvaTool(block.name, toolInput, getState);
        toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: result });
      }
    }

    // Continue the conversation
    const nextMessages: ApiMessage[] = [
      ...apiMessages,
      { role: 'assistant', content: assistantContent },
      { role: 'user', content: toolResults },
    ];

    await streamTurn(nextMessages, systemPrompt, assistantMsgId, apiKey, model, getState, dispatch, signal, depth + 1);
  } else {
    // Normal end_turn — we're done
    dispatch(finalizeAssistantMessage({ id: assistantMsgId }));
    dispatch(setNuvaStreaming(false));
  }
}

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------

export async function sendNuvaMessage(
  text: string,
  history: NuvaMessage[],
  apiKey: string,
  model: string,
  dispatch: Dispatch,
  getState: () => RootState,
) {
  abortNuvaStream();
  abortController = new AbortController();

  const userMsgId = `user-${Date.now()}`;
  const assistantMsgId = `asst-${Date.now()}`;

  dispatch(addUserMessage({ id: userMsgId, text }));
  dispatch(setNuvaStreaming(true));
  dispatch(startAssistantMessage({ id: assistantMsgId }));

  // Inject live inventory context on each turn
  const inventoryContext = buildInventoryContext(getState());
  const systemPrompt = inventoryContext
    ? `${BASE_SYSTEM_PROMPT}\n\n${inventoryContext}`
    : BASE_SYSTEM_PROMPT;

  const apiMessages: ApiMessage[] = [
    ...buildApiMessages(history),
    { role: 'user', content: text },
  ];

  try {
    await streamTurn(
      apiMessages,
      systemPrompt,
      assistantMsgId,
      apiKey,
      model,
      getState,
      dispatch,
      abortController.signal,
      0,
    );
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      dispatch(finalizeAssistantMessage({ id: assistantMsgId }));
      dispatch(setNuvaStreaming(false));
      return;
    }
    const message = err instanceof Error ? err.message : 'Unknown error';
    dispatch(setNuvaError(message));
    dispatch(finalizeAssistantMessage({ id: assistantMsgId }));
    dispatch(setNuvaStreaming(false));
  }
}
