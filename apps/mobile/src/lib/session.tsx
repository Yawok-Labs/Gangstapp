import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { storage } from "./storage";

/**
 * Owner session for the hackathon (decision 1b): viewing needs no login;
 * actions that move money (pause, commission a job) need the OPERATOR KEY,
 * which the server checks. It is kept in SecureStore on the device and is
 * not a wallet login: HashPack sign-in is pending (PoC A) and the app says so.
 */
const WELCOMED = "gangstapp.welcomed";
const OPERATOR_KEY = "gangstapp.operatorKey";

interface Session {
  ready: boolean;
  welcomed: boolean;
  operatorKey: string | null;
  enter: () => Promise<void>;
  setOperatorKey: (key: string) => Promise<void>;
  forgetOperatorKey: () => Promise<void>;
  leave: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [welcomed, setWelcomed] = useState(false);
  const [operatorKey, setKey] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([storage.get(WELCOMED), storage.get(OPERATOR_KEY)]).then(([seen, key]) => {
      setWelcomed(seen === "1");
      setKey(key);
      setReady(true);
    });
  }, []);

  const enter = useCallback(async () => {
    await storage.set(WELCOMED, "1");
    setWelcomed(true);
  }, []);
  const setOperatorKey = useCallback(async (key: string) => {
    await storage.set(OPERATOR_KEY, key.trim());
    setKey(key.trim());
  }, []);
  const forgetOperatorKey = useCallback(async () => {
    await storage.remove(OPERATOR_KEY);
    setKey(null);
  }, []);
  const leave = useCallback(async () => {
    await Promise.all([storage.remove(WELCOMED), storage.remove(OPERATOR_KEY)]);
    setKey(null);
    setWelcomed(false);
  }, []);

  const value = useMemo(
    () => ({ ready, welcomed, operatorKey, enter, setOperatorKey, forgetOperatorKey, leave }),
    [ready, welcomed, operatorKey, enter, setOperatorKey, forgetOperatorKey, leave],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession must be used inside SessionProvider");
  return session;
}
