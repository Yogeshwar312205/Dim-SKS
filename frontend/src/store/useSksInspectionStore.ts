import { create } from 'zustand';
import { SksWorkspaceSection } from '../types/sksInspection';

interface SksInspectionState {
  activeSection: SksWorkspaceSection;
  activeSessionId: string | null;
  setActiveSection: (section: SksWorkspaceSection) => void;
  setActiveSessionId: (sessionId: string | null) => void;
}

export const useSksInspectionStore = create<SksInspectionState>((set) => ({
  activeSection: 'engineering-analysis',
  activeSessionId: null,
  setActiveSection: (activeSection) => set({ activeSection }),
  setActiveSessionId: (activeSessionId) => set({ activeSessionId })
}));
