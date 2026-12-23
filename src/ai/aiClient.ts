import {
  generateLocalBrainstorm,
  generateLocalNotes,
} from '../domain/aiEngine';
import type { AiSuggestion } from '../domain/types';

export interface BrainstormResult {
  mode: 'gemini' | 'local';
  suggestions: AiSuggestion[];
}

export interface NotesResult {
  mode: 'gemini' | 'local';
  notes: string;
}

export async function requestAiBrainstorm(params: {
  rootText: string;
  nodeText: string;
  path: string[];
  existingChildren: string[];
  apiKey?: string;
}): Promise<BrainstormResult> {
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (params.apiKey?.trim()) {
      headers['x-gemini-api-key'] = params.apiKey.trim();
    }

    const response = await fetch('/api/ai/brainstorm', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        rootText: params.rootText,
        nodeText: params.nodeText,
        path: params.path,
        existingChildren: params.existingChildren,
      }),
    });

    if (response.ok) {
      const data = (await response.json()) as {
        mode?: string;
        suggestions?: AiSuggestion[];
      };
      if (
        data.mode === 'gemini' &&
        Array.isArray(data.suggestions) &&
        data.suggestions.length > 0
      ) {
        return { mode: 'gemini', suggestions: data.suggestions };
      }
    }
  } catch {
    // Fall back to local structured engine seamlessly
  }

  return {
    mode: 'local',
    suggestions: generateLocalBrainstorm(params),
  };
}

export async function requestAiNotes(params: {
  rootText: string;
  nodeText: string;
  path: string[];
  existingChildren: string[];
  apiKey?: string;
}): Promise<NotesResult> {
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (params.apiKey?.trim()) {
      headers['x-gemini-api-key'] = params.apiKey.trim();
    }

    const response = await fetch('/api/ai/notes', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        rootText: params.rootText,
        nodeText: params.nodeText,
        path: params.path,
        existingChildren: params.existingChildren,
      }),
    });

    if (response.ok) {
      const data = (await response.json()) as {
        mode?: string;
        notes?: string;
      };
      if (data.mode === 'gemini' && typeof data.notes === 'string' && data.notes.trim()) {
        return { mode: 'gemini', notes: data.notes.trim() };
      }
    }
  } catch {
    // Fall back to local structured engine seamlessly
  }

  return {
    mode: 'local',
    notes: generateLocalNotes(params),
  };
}
