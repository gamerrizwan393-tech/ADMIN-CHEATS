import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, BOOTSTRAP_ADMIN_EMAIL, db, isFirebaseConfigured, testConnection } from '../firebase/config';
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

const DEMO_USER_STORAGE = 'ac-demo-user';

const DEFAULT_DEMO_USER: UserProfile = {
  uid: 'demo-user-01',
  fullName: 'Rizwan Gamer',
  username: 'rizwan_ff',
  email: 'demo@admincheats.store',
  supportId: 'AC-DEMO92',
  role: 'admin',
  isSuspended: false,
  walletBalance: 12.5,
  diamondBalance: 79,
  lifetimeOrders: 2,
  totalSpent: 4.69,
  createdAt: Date.now() - 1000 * 60 * 60 * 24 * 10,
  updatedAt: Date.now(),
};

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  authReady: boolean;
  isDemoMode: boolean;
  isAdmin: boolean;
  dbConnected: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: { fullName: string; username: string; email: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  updateUserProfile: (patch: { fullName: string; username: string; avatarUrl?: string }) => Promise<void>;
  enterDemoMode: (asAdmin?: boolean) => void;
  exitDemoMode: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dbConnected, setDbConnected] = useState(true);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DEMO_USER_STORAGE) !== null;
    } catch {
      return false;
    }
  });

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
      const newProfile: UserProfile = {
        uid: user.uid,
        fullName: user.displayName || user.email?.split('@')[0] || 'Player',
        username: (user.email?.split('@')[0] || 'player').replace(/[^a-zA-Z0-9_.-]/g, '_').slice(0, 32),
        email: user.email || '',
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
    // Restore demo session if explicitly enabled
    try {
      const savedDemo = localStorage.getItem(DEMO_USER_STORAGE);
      if (savedDemo) {
        const parsed = JSON.parse(savedDemo) as UserProfile;
        setProfile(parsed);
        setIsDemoMode(true);
      }
    } catch {
      // ignore corrupted demo storage
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          localStorage.removeItem(DEMO_USER_STORAGE);
        } catch {
          // ignore
        }
        setIsDemoMode(false);
        try {
          const loaded = await loadOrCreateProfile(user);
          setProfile(loaded);
        } catch {
          setProfile({
            uid: user.uid,
            fullName: user.displayName || user.email?.split('@')[0] || 'Player',
            username: (user.email?.split('@')[0] || 'player').replace(/[^a-zA-Z0-9_.-]/g, '_').slice(0, 32),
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
      } else {
        try {
          const savedDemo = localStorage.getItem(DEMO_USER_STORAGE);
          if (!savedDemo) {
            setProfile(null);
            setIsDemoMode(false);
          }
        } catch {
          setProfile(null);
        }
      }
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  const isAdmin = Boolean(
    profile &&
      (isDemoMode
        ? profile.role === 'admin'
        : profile.role === 'admin' ||
          (firebaseUser?.emailVerified && firebaseUser.email === BOOTSTRAP_ADMIN_EMAIL))
  );

  const login = async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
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
    if (isDemoMode) {
      exitDemoMode();
      return;
    }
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
    if (isDemoMode) {
      const updated = { ...profile, fullName: safeName, username: safeUser, avatarUrl: safeAvatar, updatedAt: Date.now() };
      setProfile(updated);
      try {
        localStorage.setItem(DEMO_USER_STORAGE, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return;
    }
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
      handleFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}`);
    }
  };

  const enterDemoMode = (asAdmin = false) => {
    const demo: UserProfile = {
      ...DEFAULT_DEMO_USER,
      role: asAdmin ? 'admin' : 'user',
      fullName: asAdmin ? 'Rizwan (Demo Admin)' : 'Demo Player',
      email: asAdmin ? 'admin-demo@admincheats.store' : 'demo@admincheats.store',
    };
    setProfile(demo);
    setIsDemoMode(true);
    try {
      localStorage.setItem(DEMO_USER_STORAGE, JSON.stringify(demo));
    } catch {
      // ignore
    }
  };

  const exitDemoMode = () => {
    setIsDemoMode(false);
    setProfile(null);
    try {
      localStorage.removeItem(DEMO_USER_STORAGE);
    } catch {
      // ignore
    }
  };

  const refreshProfile = async () => {
    if (firebaseUser) {
      await firebaseUser.reload();
      const loaded = await loadOrCreateProfile(firebaseUser);
      setProfile(loaded);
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
        register,
        logout,
        resetPassword,
        resendVerification,
        updateUserProfile,
        enterDemoMode,
        exitDemoMode,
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
