import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";

interface Props {
  children: ReactNode;
  require?: "active" | "super_admin" | "firm_admin" | "full";
}

export const AuthGuard = ({ children, require = "active" }: Props) => {
  const { loading, session, profile, isSuperAdmin, isFirmAdmin, isTrial } = useAuth();
  const loc = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!session) return <Navigate to="/login" state={{ from: loc }} replace />;

  if (require === "super_admin") {
    if (!isSuperAdmin) return <Navigate to="/" replace />;
    return <>{children}</>;
  }

  // Trial users (active, no org) are allowed everywhere that requires "active"
  if (isTrial && profile?.status === "active") {
    if (require === "full" || require === "firm_admin") {
      // Block from full-plan-only pages; send to home where the locked dialog will explain
      return <Navigate to="/" replace />;
    }
    return <>{children}</>;
  }

  // Full members must have active profile + org
  if (!profile || profile.status !== "active" || !profile.org_id) {
    if (isSuperAdmin) return <>{children}</>;
    return <Navigate to="/pending" replace />;
  }

  if (require === "firm_admin" && !isFirmAdmin && !isSuperAdmin) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};
