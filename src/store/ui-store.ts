import { create } from "zustand";
export type PanelTab = "overview" | "logs" | "deployments" | "github";

let requestedTabTokenCounter = 0;

interface UiState {
  selectedApplicationId: string | null;
  selectApplication: (id: string | null) => void;

  /** A token-stamped request so the panel can react even if the same tab is requested twice in a row. */
  requestedTab: { tab: PanelTab; token: number } | null;
  requestTab: (tab: PanelTab) => void;
  clearRequestedTab: () => void;

  /** Diálogo de notificações (aberto pelo sino ou pelo aviso "ative as notificações"). */
  notificationsOpen: boolean;
  setNotificationsOpen: (open: boolean) => void;

  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;

}

export const useUiStore = create<UiState>((set) => ({
  selectedApplicationId: null,
  selectApplication: (id) => set({ selectedApplicationId: id }),

  requestedTab: null,
  requestTab: (tab) => set({ requestedTab: { tab, token: ++requestedTabTokenCounter } }),
  clearRequestedTab: () => set({ requestedTab: null }),

  notificationsOpen: false,
  setNotificationsOpen: (notificationsOpen) => set({ notificationsOpen }),

  commandPaletteOpen: false,
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),

}));
