import { type FormEvent, useState } from "react";
import { Link, Navigate } from "react-router";
import { errorMessage } from "../api/client";
import { inputClass } from "../components/AddMonitorForm";
import Logo from "../components/Logo";
import { useAuthMutation, useMe } from "../hooks/useAuth";

export default function AuthPage({ mode }: { mode: "login" | "register" }) {
  const { data: user } = useMe();
  const auth = useAuthMutation(mode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const isLogin = mode === "login";

  if (user) return <Navigate to="/" replace />;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    auth.mutate(isLogin ? { email, password } : { name, email, password });
  }

  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo className="text-xl" />
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div>
            <h1 className="text-lg font-semibold">{isLogin ? "Welcome back" : "Create your account"}</h1>
            <p className="text-sm text-slate-500">{isLogin ? "Log in to see your monitors." : "Start monitoring your sites in a minute."}</p>
          </div>
          {!isLogin ? (
            <label className="block text-sm">
              <span className="mb-1 block text-slate-600">Name or company</span>
              <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
          ) : null}
          <label className="block text-sm">
            <span className="mb-1 block text-slate-600">Email</span>
            <input className={inputClass} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-slate-600">Password</span>
            <input className={inputClass} type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={isLogin ? 1 : 8} required />
          </label>
          {auth.isError ? <p className="text-sm text-red-600">{errorMessage(auth.error)}</p> : null}
          <button
            type="submit"
            disabled={auth.isPending}
            className="w-full rounded-lg bg-emerald-600 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {auth.isPending ? "Please wait…" : isLogin ? "Log in" : "Create account"}
          </button>
          {isLogin ? (
            <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
              Demo account: <span className="font-mono">demo@pulseboard.dev</span> / <span className="font-mono">password123</span>
            </p>
          ) : null}
        </form>
        <p className="mt-4 text-center text-sm text-slate-500">
          {isLogin ? "New here? " : "Already have an account? "}
          <Link to={isLogin ? "/register" : "/login"} className="font-medium text-emerald-700 hover:underline">
            {isLogin ? "Create an account" : "Log in"}
          </Link>
        </p>
      </div>
    </div>
  );
}
