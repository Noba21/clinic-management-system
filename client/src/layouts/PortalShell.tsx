import { Link, Outlet, useNavigate } from "react-router-dom";
import { Home, LogOut, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/authStore";
import { api } from "@/services/api";
import { toast } from "sonner";

export function PortalShell() {
  const clear = useAuthStore((s) => s.clear);
  const nav = useNavigate();
  async function logout() {
    try {
      await api.post("/auth/logout");
    } catch {
      /* ignore */
    }
    clear();
    nav("/login");
    toast.success("Signed out");
  }
  return (
    <div className="min-h-screen bg-background pb-20">
      <header className="sticky top-0 z-10 border-b bg-card/90 backdrop-blur">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3">
          <div className="font-display text-lg font-semibold">My care</div>
          <Button variant="ghost" size="sm" onClick={logout}>
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>
      <div className="mx-auto max-w-lg px-4 py-4">
        <Outlet />
      </div>
      <nav className="fixed bottom-0 left-0 right-0 border-t bg-card/95 backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-lg justify-around py-2">
          <Link to="/portal" className="flex flex-col items-center text-xs text-muted-foreground">
            <Home className="h-5 w-5" />
            Home
          </Link>
          <Link to="/portal/messages" className="flex flex-col items-center text-xs text-muted-foreground">
            <MessageCircle className="h-5 w-5" />
            Chat
          </Link>
        </div>
      </nav>
    </div>
  );
}
