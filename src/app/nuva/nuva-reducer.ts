import { ActionType, Reducer, getType } from 'typesafe-actions';
import * as actions from './nuva-actions';

export interface NuvaMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  streaming?: boolean;
}

export interface NuvaState {
  readonly isOpen: boolean;
  readonly messages: NuvaMessage[];
  readonly isStreaming: boolean;
  readonly error: string | null;
}

export type NuvaAction = ActionType<typeof actions>;

const initialState: NuvaState = {
  isOpen: false,
  messages: [],
  isStreaming: false,
  error: null,
};

export const nuva: Reducer<NuvaState, NuvaAction> = (
  state: NuvaState = initialState,
  action: NuvaAction,
): NuvaState => {
  switch (action.type) {
    case getType(actions.openNuva):
      return { ...state, isOpen: true };

    case getType(actions.closeNuva):
      return { ...state, isOpen: false };

    case getType(actions.clearNuvaConversation):
      return { ...state, messages: [], error: null };

    case getType(actions.addUserMessage):
      return {
        ...state,
        error: null,
        messages: [
          ...state.messages,
          {
            id: action.payload.id,
            role: 'user',
            text: action.payload.text,
            timestamp: Date.now(),
          },
        ],
      };

    case getType(actions.startAssistantMessage):
      return {
        ...state,
        messages: [
          ...state.messages,
          {
            id: action.payload.id,
            role: 'assistant',
            text: '',
            timestamp: Date.now(),
            streaming: true,
          },
        ],
      };

    case getType(actions.appendAssistantChunk): {
      return {
        ...state,
        messages: state.messages.map((m) =>
          m.id === action.payload.id ? { ...m, text: m.text + action.payload.chunk } : m,
        ),
      };
    }

    case getType(actions.finalizeAssistantMessage):
      return {
        ...state,
        messages: state.messages.map((m) =>
          m.id === action.payload.id ? { ...m, streaming: false } : m,
        ),
      };

    case getType(actions.setNuvaStreaming):
      return { ...state, isStreaming: action.payload };

    case getType(actions.setNuvaError):
      return { ...state, error: action.payload, isStreaming: false };

    default:
      return state;
  }
};
