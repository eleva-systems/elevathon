import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { apiAuth } from "@/lib/api";
import type { Operador } from "@/types/api";

interface AuthContextValue {
  operador: Operador | null;
  carregandoSessao: boolean;
  isAutenticado: boolean;
  isTecnico: boolean;
  isAdmin: boolean;
  entrar: (email: string, senha: string) => Promise<Operador>;
  sair: () => Promise<void>;
  recarregarSessao: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [operador, setOperador] = useState<Operador | null>(null);
  const [carregandoSessao, setCarregandoSessao] = useState(true);

  const recarregarSessao = useCallback(async () => {
    try {
      await apiAuth.csrf();
      const me = await apiAuth.me();
      setOperador(me);
    } catch {
      setOperador(null);
    } finally {
      setCarregandoSessao(false);
    }
  }, []);

  useEffect(() => {
    void recarregarSessao();
  }, [recarregarSessao]);

  const entrar = useCallback(async (email: string, senha: string) => {
    const user = await apiAuth.login(email, senha);
    setOperador(user);
    return user;
  }, []);

  const sair = useCallback(async () => {
    try {
      await apiAuth.logout();
    } finally {
      setOperador(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const grupos = operador?.grupos ?? [];
    const isAdmin =
      operador !== null &&
      (grupos.includes("Administrador") || operador.perfil === "Administrador");
    const isTecnico =
      operador !== null &&
      (isAdmin || grupos.includes("Técnico") || operador.perfil === "Técnico");

    return {
      operador,
      carregandoSessao,
      isAutenticado: operador !== null,
      isTecnico,
      isAdmin,
      entrar,
      sair,
      recarregarSessao,
    };
  }, [operador, carregandoSessao, entrar, sair, recarregarSessao]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth deve ser utilizado dentro de AuthProvider.");
  }
  return ctx;
}
