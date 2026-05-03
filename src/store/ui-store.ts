import { create } from 'zustand';

type UiState = {
  pendingEmail: string;
  activeRoomId: string | null;
  setPendingEmail: (email: string) => void;
  setActiveRoomId: (roomId: string | null) => void;
};

export const useUiStore = create<UiState>((set) => ({
  pendingEmail: '',
  activeRoomId: null,
  setPendingEmail: (email) => set({ pendingEmail: email }),
  setActiveRoomId: (roomId) => set({ activeRoomId: roomId }),
}));
