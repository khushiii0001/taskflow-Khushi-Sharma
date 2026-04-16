import { Navigate, Outlet } from "react-router-dom";
import { isAccessTokenExpired, useAuth } from "@/store/auth";

export function ProtectedRoute() {
  const { token, logout } = useAuth();
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  if (isAccessTokenExpired(token)) {
    logout();
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}
