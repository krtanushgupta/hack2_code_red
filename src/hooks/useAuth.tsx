import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../services/firebase';
import {
  executeDemoWorkspaceActionApi,
  fetchDemoWorkspaceEligibilityApi,
  fetchDemoWorkspaceStateApi,
  fetchSystemConfigStatus,
  resetDemoWorkspaceApi,
  sendServerLoginOtpApi,
  setPhoneSessionToken,
  switchDemoWorkspaceRoleApi,
  verifyServerLoginOtpApi,
  type DemoWorkspaceStateDto,
} from '../services/apiClient';
import { fetchUserAccount, fetchUserPrivatePii } from '../services/firestoreService';
import {
  DEMO_PERSONAS,
  defaultPersonaForAccount,
  roleForPersona,
  type DemoPersonaProfile,
} from '../data/demoPersonas';
import type {
  AccountRole,
  DemoPersonaId,
  SystemConfigStatus,
  UserAccount,
  UserPrivatePii,
} from '../types';

const ADMIN_EMAIL = 'tejalight234@gmail.com';
export const DEMO_SWITCHER_ALLOWED_EMAIL = 'krtanushgupta@gmail.com';

export function normalizeAccountEmail(email: string | null | undefined): string {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

export interface PhoneSessionUser {
  uid: string;
  phoneE164: string;
  maskedPhone: string;
  authMode: 'twilio_demo_fixed_otp' | 'twilio_sms_otp';
  isAdmin: boolean;
}

interface PhoneOtpSendResult {
  maskedPhone: string;
  provider: string;
  message: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  phoneSessionUser: PhoneSessionUser | null;
  isAuthenticated: boolean;
  activeUid: string;
  isAdmin: boolean;
  account: UserAccount | null;
  privatePii: UserPrivatePii | null;
  authReady: boolean;
  loadingAccount: boolean;
  canSwitchDemoPersonas: boolean;
  isDemoPersonaOverride: boolean;
  activeRole: AccountRole;
  activeDemoPersona: DemoPersonaId;
  activeDemoPersonaProfile: DemoPersonaProfile;
  demoWorkspace: DemoWorkspaceStateDto | null;
  refreshDemoWorkspace: () => Promise<DemoWorkspaceStateDto | null>;
  runDemoAction: <TResult extends Record<string, unknown> = Record<string, unknown>>(
    action: string,
    payload?: Record<string, unknown>,
  ) => Promise<{ state: DemoWorkspaceStateDto; result?: TResult }>;
  resetDemoWorkspace: () => Promise<void>;
  setPreviewRole: (role: AccountRole) => void;
  setDemoPersona: (persona: DemoPersonaId) => void;
  resetToRealAccount: () => void;
  configStatus: SystemConfigStatus | null;
  signInWithGoogle: () => Promise<void>;
  sendPhoneLoginOtp: (phoneRaw: string) => Promise<PhoneOtpSendResult>;
  verifyPhoneLoginOtp: (code: string) => Promise<void>;
  resetPhoneLoginFlow: () => void;
  phoneOtpPending: boolean;
  phoneOtpMasked: string | null;
  logout: () => Promise<void>;
  refreshAccount: () => Promise<void>;
  authError: string | null;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [phoneSessionUser, setPhoneSessionUser] = useState<PhoneSessionUser | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [privatePii, setPrivatePii] = useState<UserPrivatePii | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingAccount, setLoadingAccount] = useState(false);
  const [serverDemoAllowed, setServerDemoAllowed] = useState(false);
  const [demoWorkspace, setDemoWorkspace] = useState<DemoWorkspaceStateDto | null>(null);
  const [configStatus, setConfigStatus] = useState<SystemConfigStatus | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // Ephemeral in-memory Twilio Phone OTP verification session (never persisted to localStorage)
  const pendingSessionIdRef = useRef<string | null>(null);
  const pendingPhoneE164Ref = useRef<string | null>(null);
  const [phoneOtpPending, setPhoneOtpPending] = useState(false);
  const [phoneOtpMasked, setPhoneOtpMasked] = useState<string | null>(null);

  const isAuthenticated = Boolean(firebaseUser || phoneSessionUser);
  const activeUid = firebaseUser?.uid || phoneSessionUser?.uid || '';

  const clientEmailEligible = Boolean(
    firebaseUser &&
      !phoneSessionUser &&
      firebaseUser.emailVerified &&
      normalizeAccountEmail(firebaseUser.email) === DEMO_SWITCHER_ALLOWED_EMAIL,
  );
  const canSwitchDemoPersonas = Boolean(
    isAuthenticated && clientEmailEligible && serverDemoAllowed && demoWorkspace,
  );

  const isDevLikeEnv =
    import.meta.env.DEV ||
    (configStatus !== null && configStatus.environment !== 'production');

  const isAdmin = Boolean(
    (firebaseUser?.emailVerified &&
      normalizeAccountEmail(firebaseUser.email) === ADMIN_EMAIL) ||
      phoneSessionUser?.isAdmin ||
      (isDevLikeEnv && isAuthenticated && phoneSessionUser?.authMode === 'twilio_demo_fixed_otp'),
  );

  const resetPhoneLoginFlow = useCallback(() => {
    pendingSessionIdRef.current = null;
    pendingPhoneE164Ref.current = null;
    setPhoneOtpPending(false);
    setPhoneOtpMasked(null);
    setAuthError(null);
  }, []);

  const refreshDemoWorkspace = useCallback(async (): Promise<DemoWorkspaceStateDto | null> => {
    if (!clientEmailEligible) {
      setServerDemoAllowed(false);
      setDemoWorkspace(null);
      return null;
    }
    try {
      const eligibility = await fetchDemoWorkspaceEligibilityApi();
      if (!eligibility.allowed) {
        setServerDemoAllowed(false);
        setDemoWorkspace(null);
        return null;
      }
      const stateRes = await fetchDemoWorkspaceStateApi();
      setServerDemoAllowed(true);
      setDemoWorkspace(stateRes.state);
      return stateRes.state;
    } catch {
      setServerDemoAllowed(false);
      setDemoWorkspace(null);
      return null;
    }
  }, [clientEmailEligible]);

  const loadAccountData = useCallback(async (user: User) => {
    setLoadingAccount(true);
    setServerDemoAllowed(false);
    setDemoWorkspace(null);
    try {
      const isCandidateAllowlisted =
        user.emailVerified &&
        normalizeAccountEmail(user.email) === DEMO_SWITCHER_ALLOWED_EMAIL;

      const [acct, pii, eligibility] = await Promise.all([
        fetchUserAccount(user.uid),
        fetchUserPrivatePii(user.uid),
        isCandidateAllowlisted
          ? fetchDemoWorkspaceEligibilityApi().catch(() => ({
              ok: true as const,
              allowed: false,
              activeRole: null,
            }))
          : Promise.resolve({ ok: true as const, allowed: false, activeRole: null }),
      ]);
      setAccount(acct);
      setPrivatePii(pii);

      if (isCandidateAllowlisted && eligibility.allowed) {
        const wsRes = await fetchDemoWorkspaceStateApi().catch(() => null);
        if (wsRes?.state) {
          setServerDemoAllowed(true);
          setDemoWorkspace(wsRes.state);
        }
      }
    } finally {
      setLoadingAccount(false);
    }
  }, []);

  useEffect(() => {
    fetchSystemConfigStatus()
      .then(setConfigStatus)
      .catch(() => setConfigStatus(null));
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        // Real Firebase login takes precedence over any phone OTP session
        setPhoneSessionUser(null);
        setPhoneSessionToken(null);
        await loadAccountData(user);
      } else {
        setServerDemoAllowed(false);
        setDemoWorkspace(null);
        setPhoneSessionUser((currentPhoneSession) => {
          if (!currentPhoneSession) {
            setAccount(null);
            setPrivatePii(null);
          }
          return currentPhoneSession;
        });
      }
    });
    return () => {
      unsubscribe();
    };
  }, [loadAccountData]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      setAuthError(msg);
    }
  }, []);

  const sendPhoneLoginOtp = useCallback(async (phoneRaw: string): Promise<PhoneOtpSendResult> => {
    setAuthError(null);
    try {
      const res = await sendServerLoginOtpApi(phoneRaw);
      pendingSessionIdRef.current = res.sessionId;
      pendingPhoneE164Ref.current = res.phoneE164;
      setPhoneOtpPending(true);
      setPhoneOtpMasked(res.maskedPhone);
      return {
        maskedPhone: res.maskedPhone,
        provider: res.provider,
        message: res.message,
      };
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to send Twilio SMS verification code right now.';
      setAuthError(message);
      throw new Error(message);
    }
  }, []);

  const verifyPhoneLoginOtp = useCallback(async (code: string): Promise<void> => {
    setAuthError(null);
    const cleanCode = code.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      const msg = 'Enter the 6-digit verification code sent via SMS to your phone.';
      setAuthError(msg);
      throw new Error(msg);
    }
    if (!pendingPhoneE164Ref.current || !pendingSessionIdRef.current) {
      const msg = 'No active SMS verification session. Request a fresh 6-digit code.';
      setAuthError(msg);
      throw new Error(msg);
    }

    try {
      const verified = await verifyServerLoginOtpApi({
        sessionId: pendingSessionIdRef.current,
        phone: pendingPhoneE164Ref.current,
        code: cleanCode,
      });

      // Store server-signed Bearer token strictly in module memory
      setPhoneSessionToken(verified.sessionToken);

      const sessionUser: PhoneSessionUser = {
        uid: verified.user.uid,
        phoneE164: verified.user.phoneNumber || verified.phoneE164,
        maskedPhone: verified.maskedPhone,
        authMode: verified.user.authMode,
        isAdmin: verified.user.authMode === 'twilio_demo_fixed_otp',
      };
      setPhoneSessionUser(sessionUser);
      setServerDemoAllowed(false);
      setDemoWorkspace(null);

      // Hydrate an authenticated account record immediately so the user enters the dashboard
      setAccount({
        id: sessionUser.uid,
        uid: sessionUser.uid,
        displayName:
          sessionUser.authMode === 'twilio_demo_fixed_otp'
            ? 'Rajeshwar Singhania (SMS Verified)'
            : verified.user.displayName || `Verified Member (${verified.maskedPhone})`,
        accountType: 'builder',
        organization: 'Apex Infra & Urban Projects',
        verificationStatus: 'Verified',
        createdAt: null,
        updatedAt: null,
      });
      setPrivatePii({
        uid: sessionUser.uid,
        email: '',
        phone: sessionUser.phoneE164,
        phoneVerified: true,
        phoneVerifiedAt: verified.verifiedAt,
        phoneVerificationAttestation: verified.verificationProof,
        updatedAt: null,
      });

      pendingSessionIdRef.current = null;
      pendingPhoneE164Ref.current = null;
      setPhoneOtpPending(false);
      setPhoneOtpMasked(null);
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Invalid or expired verification code.';
      setAuthError(message);
      throw new Error(message);
    }
  }, []);

  const logout = useCallback(async () => {
    resetPhoneLoginFlow();
    setPhoneSessionToken(null);
    setPhoneSessionUser(null);
    setServerDemoAllowed(false);
    setDemoWorkspace(null);
    if (auth.currentUser) {
      await signOut(auth);
    }
    setAccount(null);
    setPrivatePii(null);
  }, [resetPhoneLoginFlow]);

  const refreshAccount = useCallback(async () => {
    if (firebaseUser) {
      await loadAccountData(firebaseUser);
    }
  }, [firebaseUser, loadAccountData]);

  const runDemoAction = useCallback(
    async <TResult extends Record<string, unknown> = Record<string, unknown>>(
      action: string,
      payload: Record<string, unknown> = {},
    ): Promise<{ state: DemoWorkspaceStateDto; result?: TResult }> => {
      if (!canSwitchDemoPersonas) {
        throw new Error('Demo workspace access is restricted to the allowlisted verified account.');
      }
      const res = await executeDemoWorkspaceActionApi<TResult>(action, payload);
      setDemoWorkspace(res.state);
      return { state: res.state, result: res.result };
    },
    [canSwitchDemoPersonas],
  );

  const resetDemoWorkspace = useCallback(async () => {
    if (!canSwitchDemoPersonas) return;
    const res = await resetDemoWorkspaceApi();
    setDemoWorkspace(res.state);
  }, [canSwitchDemoPersonas]);

  const setPreviewRole = useCallback(
    (role: AccountRole) => {
      if (!canSwitchDemoPersonas) return;
      setDemoWorkspace((prev) => (prev ? { ...prev, activeRole: role } : prev));
      void switchDemoWorkspaceRoleApi(role)
        .then((res) => {
          setDemoWorkspace(res.state);
        })
        .catch(() => undefined);
    },
    [canSwitchDemoPersonas],
  );

  const setDemoPersona = useCallback(
    (persona: DemoPersonaId) => {
      if (!canSwitchDemoPersonas) return;
      const nextRole = roleForPersona(persona);
      const nextWorkerPersona =
        persona === 'dihadi_worker' ? 'dihadi_worker' : 'skilled_worker';
      setDemoWorkspace((prev) =>
        prev
          ? {
              ...prev,
              activeRole: nextRole,
              activeWorkerPersona:
                nextRole === 'worker' ? nextWorkerPersona : prev.activeWorkerPersona,
            }
          : prev,
      );
      void (async () => {
        try {
          if (persona === 'skilled_worker' || persona === 'dihadi_worker') {
            await executeDemoWorkspaceActionApi('setWorkerPersona', { persona });
          }
          const switched = await switchDemoWorkspaceRoleApi(nextRole);
          setDemoWorkspace(switched.state);
        } catch {
          // Preserve responsive role transition if background sync is interrupted
        }
      })();
    },
    [canSwitchDemoPersonas],
  );

  const resetToRealAccount = useCallback(() => {
    if (account?.accountType && canSwitchDemoPersonas) {
      setPreviewRole(account.accountType);
    }
  }, [account?.accountType, canSwitchDemoPersonas, setPreviewRole]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const defaultPersona = defaultPersonaForAccount(
    account?.accountType,
    account?.organization,
    account?.trade,
  );

  const activeRole: AccountRole =
    canSwitchDemoPersonas && demoWorkspace
      ? demoWorkspace.activeRole
      : account?.accountType || 'worker';

  const activeDemoPersona: DemoPersonaId =
    canSwitchDemoPersonas && demoWorkspace
      ? activeRole === 'builder'
        ? 'builder'
        : activeRole === 'contractor'
          ? 'contractor'
          : demoWorkspace.activeWorkerPersona
      : defaultPersona;

  const isDemoPersonaOverride = Boolean(
    canSwitchDemoPersonas && activeRole !== account?.accountType,
  );
  const activeDemoPersonaProfile = DEMO_PERSONAS[activeDemoPersona];

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        phoneSessionUser,
        isAuthenticated,
        activeUid,
        isAdmin,
        account,
        privatePii,
        authReady,
        loadingAccount,
        canSwitchDemoPersonas,
        isDemoPersonaOverride,
        activeRole,
        activeDemoPersona,
        activeDemoPersonaProfile,
        demoWorkspace,
        refreshDemoWorkspace,
        runDemoAction,
        resetDemoWorkspace,
        setPreviewRole,
        setDemoPersona,
        resetToRealAccount,
        configStatus,
        signInWithGoogle,
        sendPhoneLoginOtp,
        verifyPhoneLoginOtp,
        resetPhoneLoginFlow,
        phoneOtpPending,
        phoneOtpMasked,
        logout,
        refreshAccount,
        authError,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
