import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError } from "@/api/client";
import { registerUser } from "@/api/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/store/auth";

/** Maps backend validation strings to readable copy (display only). */
function formatServerFieldMessage(raw: string): string {
  switch (raw) {
    case "required":
    case "is required":
      return "This field is required";
    case "invalid email":
      return "Enter a valid email";
    case "already in use":
      return "This email is already registered";
    case "must be at least 8 characters":
      return "Use at least 8 characters";
    default:
      return raw;
  }
}

export default function Register() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Name is required";
    const em = email.trim().toLowerCase();
    if (!em) next.email = "Email is required";
    else if (!em.includes("@")) next.email = "Enter a valid email";
    if (!password) next.password = "Password is required";
    else if (password.length < 8) next.password = "Use at least 8 characters";
    if (Object.keys(next).length) {
      setFieldErrors(next);
      return;
    }
    setLoading(true);
    try {
      const res = await registerUser(name.trim(), em, password);
      login(res.token, res.user);
      navigate("/projects", { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        const hasFields = Boolean(err.fields && Object.keys(err.fields).length > 0);
        if (err.status >= 500) {
          setError("We couldn't complete registration. Please try again.");
        } else if (err.message === "validation failed" && hasFields) {
          setError(null);
        } else if (err.message === "invalid json") {
          setError("Invalid request. Please refresh the page and try again.");
        } else {
          setError(err.message);
        }
        if (err.fields) setFieldErrors(err.fields);
      } else {
        setError("Network error. Check your connection and try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-1 items-center justify-center py-12">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Create account</CardTitle>
          <CardDescription>Start managing projects and tasks.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={onSubmit} noValidate>
            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                name="name"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={!!fieldErrors.name}
              />
              {fieldErrors.name ? (
                <p className="text-xs text-destructive">{formatServerFieldMessage(fieldErrors.name)}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={!!fieldErrors.email}
              />
              {fieldErrors.email ? (
                <p className="text-xs text-destructive">{formatServerFieldMessage(fieldErrors.email)}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={!!fieldErrors.password}
              />
              {fieldErrors.password ? (
                <p className="text-xs text-destructive">{formatServerFieldMessage(fieldErrors.password)}</p>
              ) : null}
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Creating account…" : "Register"}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link to="/login" className="text-primary underline-offset-4 hover:underline">
                Sign in
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
