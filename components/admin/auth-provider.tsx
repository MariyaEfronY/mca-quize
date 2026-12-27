"use client";

import {
    createContext,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from "react";

import { useRouter } from "next/navigation";

import {
    getCurrentAdmin,
    logoutAdmin,
    type Admin,
} from "@/lib/api-client";

interface AuthContextType {
    admin: Admin | null;
    loading: boolean;
    logout: () => Promise<void>;
    refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({
    children,
}: {
    children: ReactNode;
}) {
    const router = useRouter();

    const [admin, setAdmin] = useState<Admin | null>(null);
    const [loading, setLoading] = useState(true);

    async function refreshSession() {
        try {
            const response = await getCurrentAdmin();

            if (response.success && response.admin) {
                setAdmin(response.admin);
            } else {
                setAdmin(null);
            }
        } catch {
            setAdmin(null);
        } finally {
            setLoading(false);
        }
    }

    async function logout() {
        try {
            await logoutAdmin();
        } finally {
            setAdmin(null);
            router.replace("/admin/login");
        }
    }

    useEffect(() => {
        let active = true;

        async function initialize() {
            try {
                const response = await getCurrentAdmin();

                if (active && response.success && response.admin) {
                    setAdmin(response.admin);
                }
            } catch {
                if (active) setAdmin(null);
            } finally {
                if (active) setLoading(false);
            }
        }

        initialize();

        return () => {
            active = false;
        };
    }, []);

    return (
        <AuthContext.Provider
            value={{
                admin,
                loading,
                logout,
                refreshSession,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error("useAuth must be used inside AuthProvider");
    }

    return context;
}