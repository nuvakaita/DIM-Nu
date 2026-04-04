import { createAction } from 'typesafe-actions';

export const openNuva = createAction('nuva/OPEN')();
export const closeNuva = createAction('nuva/CLOSE')();
export const clearNuvaConversation = createAction('nuva/CLEAR')();

export const addUserMessage = createAction('nuva/ADD_USER_MESSAGE')<{
  id: string;
  text: string;
}>();

export const startAssistantMessage = createAction('nuva/START_ASSISTANT_MESSAGE')<{
  id: string;
}>();

export const appendAssistantChunk = createAction('nuva/APPEND_ASSISTANT_CHUNK')<{
  id: string;
  chunk: string;
}>();

export const finalizeAssistantMessage = createAction('nuva/FINALIZE_ASSISTANT_MESSAGE')<{
  id: string;
}>();

export const setNuvaStreaming = createAction('nuva/SET_STREAMING')<boolean>();

export const setNuvaError = createAction('nuva/SET_ERROR')<string | null>();
