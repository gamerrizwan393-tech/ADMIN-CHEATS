import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, isAdminEmail, isFirebaseConfigured, testConnection } from '../firebase/config';
import { getFriendlyErrorMessage, handleFirestoreError, OperationType } from '../firebase/errors';
import type { UserProfile } from '../types';

export function generateSupportId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'AC-';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  authReady: boolean;
  isDemoMode: boolean;
  isAdmin: boolean;
  dbConnected: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<FirebaseUser>;
  register: (payload: { fullName: string; username: string; email: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  updateUserProfile: (patch: { fullName: string; username: string; avatarUrl?: string }) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dbConnected, setDbConnected] = useState(true);
  const isDemoMode = false;

  useEffect(() => {
    if (isFirebaseConfigured) {
      testConnection().then(setDbConnected).catch(() => setDbConnected(false));
    } else {
      setDbConnected(false);
    }
  }, []);

  const loadOrCreateProfile = async (user: FirebaseUser): Promise<UserProfile> => {
    const ref = doc(db, 'users', user.uid);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        return snap.data() as UserProfile;
      }
      const rawUsername = (user.email?.split('@')[0] || 'player').replace(/[^a-zA-Z0-9_.-]/g, '_').slice(0, 32);
      const safeUsername = rawUsername.length >= 2 ? rawUsername : `${rawUsername || 'p'}1`;
      const newProfile: UserProfile = {
        uid: user.uid,
        fullName: (user.displayName || user.email?.split('@')[0] || 'Player').slice(0, 80),
        username: safeUsername,
        email: (user.email || '').slice(0, 120),
        supportId: generateSupportId(),
        role: 'user',
        isSuspended: false,
        walletBalance: 0,
        diamondBalance: 0,
        lifetimeOrders: 0,
        totalSpent: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, newProfile);
      return { ...newProfile, createdAt: Date.now(), updatedAt: Date.now() };
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
    }
  };

  useEffect(() => {
    try {
      localStorage.removeItem('ac-demo-user');
    } catch {
      // ignore
    }

    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }
      setFirebaseUser(user);
      if (user) {
        try {
          const loaded = await loadOrCreateProfile(user);
          setProfile(loaded);
        } catch {
          const rawUsername = (user.email?.split('@')[0] || 'player').replace(/[^a-zA-Z0-9_.-]/g, '_').slice(0, 32);
          setProfile({
            uid: user.uid,
            fullName: user.displayName || user.email?.split('@')[0] || 'Player',
            username: rawUsername.length >= 2 ? rawUsername : `${rawUsername || 'p'}1`,
            email: user.email || '',
            supportId: generateSupportId(),
            role: 'user',
            isSuspended: false,
            walletBalance: 0,
            diamondBalance: 0,
            lifetimeOrders: 0,
            totalSpent: 0,
          });
        }
        // Single-document live listener so wallet balance & VIP discount update instantly
        unsubscribeProfile = onSnapshot(
          doc(db, 'users', user.uid),
          (snap) => {
            if (snap.exists()) {
              setProfile(snap.data() as UserProfile);
            }
          },
          () => {
            // Keep existing profile in memory on transient offline error
          }
        );
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });

    return () => {
      unsubscribe();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, []);

  const isAdmin = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      isAdminEmail(firebaseUser.email)
  );

  const login = async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      throw new Error(getFriendlyErrorMessage(err));
    }
  };

  const loginWithGoogle = async (): Promise<FirebaseUser> => {
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, provider);
      setFirebaseUser(cred.user);
      try {
        const loaded = await loadOrCreateProfile(cred.user);
        setProfile(loaded);
      } catch {
        // onAuthStateChanged will hydrate fallback profile
      }
      return cred.user;
    } catch (err) {
      throw new Error(getFriendlyErrorMessage(err));
    }
  };

  const register = async ({
    fullName,
    username,
    email,
    password,
  }: {
    fullName: string;
    username: string;
    email: string;
    password: string;
  }) => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: fullName.trim() });
      const cleanUsername = username.trim().replace(/[^a-zA-Z0-9_.-]/g, '_').slice(0, 40) || 'player';
      const newProfile: UserProfile = {
        uid: cred.user.uid,
        fullName: fullName.trim().slice(0, 80),
        username: cleanUsername,
        email: email.trim().slice(0, 120),
        supportId: generateSupportId(),
        role: 'user',
        isSuspended: false,
        walletBalance: 0,
        diamondBalance: 0,
        lifetimeOrders: 0,
        totalSpent: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'users', cred.user.uid), newProfile);
      setProfile({ ...newProfile, createdAt: Date.now(), updatedAt: Date.now() });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // non-blocking verification email send
      }
    } catch (err) {
      throw new Error(getFriendlyErrorMessage(err));
    }
  };

  const logout = async () => {
    await signOut(auth);
    setProfile(null);
  };

  const resetPassword = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      throw new Error(getFriendlyErrorMessage(err));
    }
  };

  const resendVerification = async () => {
    if (!auth.currentUser) throw new Error('Please sign in first.');
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (err) {
      throw new Error(getFriendlyErrorMessage(err));
    }
  };

  const updateUserProfile = async (patch: { fullName: string; username: string; avatarUrl?: string }) => {
    if (!profile) throw new Error('No active profile.');
    const safeName = patch.fullName.trim().slice(0, 80);
    const safeUser = patch.username.trim().replace(/[^a-zA-Z0-9_.-]/g, '_').slice(0, 40);
    const safeAvatar = patch.avatarUrl?.trim().slice(0, 500) || '';
    try {
      const updatePayload: Record<string, unknown> = {
        fullName: safeName,
        username: safeUser,
        updatedAt: serverTimestamp(),
      };
      if (safeAvatar) updatePayload.avatarUrl = safeAvatar;
      await updateDoc(doc(db, 'users', profile.uid), updatePayload);
      if (auth.currentUser) {
        await updateProfile(auth.currentUser, { displayName: safeName });
      }
      setProfile({ ...profile, fullName: safeName, username: safeUser, avatarUrl: safeAvatar || profile.avatarUrl });
    } catch (err) {
      throw new Error(getFriendlyErrorMessage(err));
    }
  };

  const refreshProfile = async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      setFirebaseUser(auth.currentUser);
      const loaded = await loadOrCreateProfile(auth.currentUser);
      setProfile({ ...loaded });
    }
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        authReady,
        isDemoMode,
        isAdmin,
        dbConnected,
        login,
        loginWithGoogle,
        register,
        logout,
        resetPassword,
        resendVerification,
        updateUserProfile,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
