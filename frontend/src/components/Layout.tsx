import { useCallback, useState } from "react";
import { Link, NavLink, Outlet } from "react-router";
import type { MonitorEvent, User } from "../api/types";
import { useLogout } from "../hooks/useAuth";
import { useLiveUpdates } from "../hooks/useLiveUpdates";
import Logo from "./Logo";

interface Toast {
  id: number;
  down: boolean;
  text: string;
}

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-1.5 text-sm font-medium transition ${isActive ? "bg-slate-100 text-slate-900" : "text-slate-500 hover:text-slate-900"}`;

export default function Layout({ user }: { user: User }) {
  const logout = useLogout();
  const [toasts, setToasts] = useState<Toast[]>([]);

  const onStatusChange = useCallback((event: MonitorEvent, name: string) => {
    const toast = { id: Date.now(), down: event.status === "DOWN", text: `${name} is ${event.status === "DOWN" ? "DOWN" : "back UP"}` };
    setToasts((current) => [...current, toast]);
    setTimeout(() => setToasts((current) => current.filter((t) => t.id !== toast.id)), 6000);
  }, []);

  const connected = useLiveUpdates(onStatusChange);

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-6">
            <Link to="/">
              <Logo />
            </Link>
            <nav className="hidden items-center gap-1 sm:flex">
              <NavLink to="/" end className={navClass}>Monitors</NavLink>
              <NavLink to="/settings" className={navClass}>Settings</NavLink>
              <a href={`/status/${user.statusSlug}`} target="_blank" rel="noreferrer" className={navClass({ isActive: false })}>
                Status page ↗
              </a>
            </nav>
          </div>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 text-xs text-slate-500" title="Real-time connection">
              <span className={`size-2 rounded-full ${connected ? "bg-emerald-500" : "bg-slate-300"}`} />
              {connected ? "Live" : "Offline"}
            </span>
            <span className="hidden text-sm text-slate-600 md:inline">{user.name}</span>
            <button
              onClick={() => logout.mutate()}
              className="rounded-md border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>

      <div className="fixed right-4 bottom-4 z-50 flex flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${toast.down ? "bg-red-600" : "bg-emerald-600"}`}
          >
            {toast.down ? "🔴" : "🟢"} {toast.text}
          </div>
        ))}
      </div>
    </div>
  );
}
