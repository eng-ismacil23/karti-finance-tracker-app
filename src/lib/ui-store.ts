import { create } from 'zustand';

interface UiState {
  balanceHidden: boolean;
  toggleBalanceHidden: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  balanceHidden: false,
  toggleBalanceHidden: () => set((s) => ({ balanceHidden: !s.balanceHidden })),
}));
