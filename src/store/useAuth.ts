import { create } from 'zustand';
import { auth } from '../firebase';
import { onAuthStateChanged, User, signOut as firebaseSignOut } from 'firebase/auth';
import { useStore } from './useStore';

interface AuthState {
  user: User | null;
  isAuthReady: boolean;
  signOut: () => Promise<void>;
}

export const useAuth = create<AuthState>((set) => {
  onAuthStateChanged(auth, (user) => {
    set({ user, isAuthReady: true });
  });

  return {
    user: null,
    isAuthReady: false,
    signOut: async () => {
      await firebaseSignOut(auth);
      useStore.getState().reset();
    },
  };
});
