import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { AuthGuard } from "@/components/AuthGuard";
import Index from "./pages/Index.tsx";
import Catalog from "./pages/Catalog.tsx";
import NotFound from "./pages/NotFound.tsx";
import Login from "./pages/Login.tsx";
import Signup from "./pages/Signup.tsx";
import Pending from "./pages/Pending.tsx";
import AcceptInvite from "./pages/AcceptInvite.tsx";
import Admin from "./pages/Admin.tsx";
import Team from "./pages/Team.tsx";
import BrandingStudio from "./pages/BrandingStudio.tsx";
import Records from "./pages/Records.tsx";
import DocumentDetail from "./pages/DocumentDetail.tsx";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/pending" element={<Pending />} />
            <Route path="/accept-invite" element={<AcceptInvite />} />
            <Route path="/admin" element={<AuthGuard require="super_admin"><Admin /></AuthGuard>} />
            <Route path="/team" element={<AuthGuard require="firm_admin"><Team /></AuthGuard>} />
            <Route path="/" element={<Index />} />
            <Route path="/catalog" element={<AuthGuard><Catalog /></AuthGuard>} />
            <Route path="/branding" element={<AuthGuard><BrandingStudio /></AuthGuard>} />
            <Route path="/records" element={<AuthGuard><Records /></AuthGuard>} />
            <Route path="/records/:id" element={<AuthGuard><DocumentDetail /></AuthGuard>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
