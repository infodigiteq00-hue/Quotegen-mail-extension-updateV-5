import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Sparkles, Lock, Check } from "lucide-react";
import { useNavigate } from "react-router-dom";

type FeatureKey =
  | "records" | "catalog" | "team" | "branding"
  | "save" | "export-limit" | "quote-limit"
  | "guest-export" | "generic";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  feature: FeatureKey;
  /** When true (default), the primary CTA opens the request-access flow.
   *  When false (guest mode), it routes to /signup. */
  authenticated?: boolean;
  onRequestAccess?: () => void;
}

const SHARED_BENEFITS = [
  "Convert quotes into Proforma Invoice, Tax Invoice, Delivery Challan & PO in one click",
  "Track every client and close hot leads on time",
  "AI-powered price prediction tuned to your catalog",
  "Supervise your entire sales team from a single dashboard",
];

const COPY: Record<FeatureKey, { title: string; benefits: string[] }> = {
  records: {
    title: "Records Vault — your full quotation history",
    benefits: [
      "Every quotation auto-saved with a permanent number",
      ...SHARED_BENEFITS,
    ],
  },
  catalog: {
    title: "Smart Product Catalog",
    benefits: [
      "Build your firm's master product library, once",
      "AI-powered product matcher fills quotes in seconds",
      ...SHARED_BENEFITS.slice(0, 3),
    ],
  },
  team: {
    title: "Team & Roles",
    benefits: [
      "Invite teammates with role-based access",
      ...SHARED_BENEFITS,
    ],
  },
  branding: {
    title: "Full Branding Studio",
    benefits: [
      "Custom headers, footers, watermarks, table themes",
      "Logo, colours, bank details, signature blocks",
      ...SHARED_BENEFITS.slice(0, 2),
    ],
  },
  save: {
    title: "Save to Records",
    benefits: [
      "Get a permanent QTN-####-#### number",
      ...SHARED_BENEFITS,
    ],
  },
  "export-limit": {
    title: "You've used all 10 free exports",
    benefits: [
      "Unlimited PDF exports on the full plan",
      ...SHARED_BENEFITS,
    ],
  },
  "quote-limit": {
    title: "You've used all 25 free AI quote generations",
    benefits: [
      "Unlimited AI extractions from emails & documents",
      ...SHARED_BENEFITS,
    ],
  },
  "guest-export": {
    title: "Sign up to export your quotation",
    benefits: [
      "10 free PDF exports the moment you sign up",
      "25 free AI quote generations included",
      ...SHARED_BENEFITS.slice(0, 2),
    ],
  },
  generic: {
    title: "Hey there 👋",
    benefits: [
      "Hope you're enjoying QuoteGen!",
      ...SHARED_BENEFITS,
    ],
  },
};

export const LockedFeatureDialog = ({ open, onOpenChange, feature, authenticated = true, onRequestAccess }: Props) => {
  const c = COPY[feature];
  const nav = useNavigate();
  const isGuest = !authenticated;
  const ctaLabel = isGuest
    ? (feature === "guest-export" ? "Sign up — it's free" : "Sign up to get started")
    : "Request full access from admin";

  const handleCta = () => {
    if (isGuest) {
      nav("/signup");
    } else {
      onRequestAccess?.();
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="h-10 w-10 rounded-xl bg-gradient-primary grid place-items-center mb-2 shadow-glow">
            <Lock className="h-5 w-5 text-primary-foreground" />
          </div>
          <DialogTitle className="text-xl">{c.title}</DialogTitle>
          <DialogDescription>
            Hope you're having a great time in QuoteGen. Here's what you're missing out on:
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-2.5 py-2">
          {c.benefits.map((b) => (
            <li key={b} className="flex gap-2.5 text-sm">
              <Check className="h-4 w-4 mt-0.5 text-primary shrink-0" />
              <span>{b}</span>
            </li>
          ))}
        </ul>
        <DialogFooter className="gap-2">
          {isGuest && feature !== "guest-export" ? (
            <Button variant="outline" onClick={() => { nav("/login"); onOpenChange(false); }}>Sign in</Button>
          ) : (
            <Button variant="outline" onClick={() => onOpenChange(false)}>Maybe later</Button>
          )}
          <Button onClick={handleCta} className="bg-gradient-primary text-primary-foreground border-0 shadow-glow">
            <Sparkles className="h-4 w-4 mr-1.5" />
            {ctaLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export type { FeatureKey };
