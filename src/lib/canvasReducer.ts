import type { CanvasObject } from '@/types/wellnest';

export interface CanvasHistoryState {
  past: CanvasObject[][];
  present: CanvasObject[];
  future: CanvasObject[][];
}

export type CanvasAction =
  | { type: 'RESET'; objects: CanvasObject[] }
  | { type: 'COMMIT'; objects: CanvasObject[] }
  | { type: 'ADD'; object: CanvasObject }
  | { type: 'UPDATE'; id: string; patch: Partial<CanvasObject> }
  | { type: 'DELETE'; id: string }
  | { type: 'DUPLICATE'; id: string; newId: string }
  | { type: 'BRING_FORWARD'; id: string }
  | { type: 'SEND_BACKWARD'; id: string }
  | { type: 'UNDO' }
  | { type: 'REDO' };

function pushHistory(state: CanvasHistoryState, nextPresent: CanvasObject[]): CanvasHistoryState {
  return {
    past: [...state.past.slice(-29), state.present],
    present: nextPresent.map((obj, idx) => ({ ...obj, z_index: idx })),
    future: [],
  };
}

export function canvasHistoryReducer(
  state: CanvasHistoryState,
  action: CanvasAction
): CanvasHistoryState {
  switch (action.type) {
    case 'RESET':
      return {
        past: [],
        present: action.objects.map((obj, idx) => ({ ...obj, z_index: idx })),
        future: [],
      };
    case 'COMMIT':
      return pushHistory(state, action.objects);
    case 'ADD':
      return pushHistory(state, [...state.present, action.object]);
    case 'UPDATE':
      return pushHistory(
        state,
        state.present.map((obj) => (obj.id === action.id ? { ...obj, ...action.patch } : obj))
      );
    case 'DELETE':
      return pushHistory(
        state,
        state.present.filter((obj) => obj.id !== action.id)
      );
    case 'DUPLICATE': {
      const target = state.present.find((obj) => obj.id === action.id);
      if (!target) return state;
      const copy: CanvasObject = {
        ...target,
        id: action.newId,
        name: `${target.name || target.object_type} Copy`,
        x: target.x + 24,
        y: target.y + 24,
        props: { ...target.props },
      };
      return pushHistory(state, [...state.present, copy]);
    }
    case 'BRING_FORWARD': {
      const idx = state.present.findIndex((o) => o.id === action.id);
      if (idx === -1 || idx === state.present.length - 1) return state;
      const copy = [...state.present];
      [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
      return pushHistory(state, copy);
    }
    case 'SEND_BACKWARD': {
      const idx = state.present.findIndex((o) => o.id === action.id);
      if (idx <= 0) return state;
      const copy = [...state.present];
      [copy[idx], copy[idx - 1]] = [copy[idx - 1], copy[idx]];
      return pushHistory(state, copy);
    }
    case 'UNDO': {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return {
        past: state.past.slice(0, -1),
        present: previous,
        future: [state.present, ...state.future],
      };
    }
    case 'REDO': {
      if (state.future.length === 0) return state;
      const [next, ...rest] = state.future;
      return {
        past: [...state.past, state.present],
        present: next,
        future: rest,
      };
    }
    default:
      return state;
  }
}
