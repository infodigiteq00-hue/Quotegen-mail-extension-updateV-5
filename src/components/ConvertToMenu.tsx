import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { CONVERT_TARGETS, DocType } from "@/lib/documents";
import { ArrowRightLeft, ChevronDown } from "lucide-react";

export const ConvertToMenu = ({ onConvert, disabled }: { onConvert: (t: DocType) => void; disabled?: boolean }) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="outline" size="sm" disabled={disabled}>
        <ArrowRightLeft className="h-3.5 w-3.5 mr-1.5" /> Convert To <ChevronDown className="h-3 w-3 ml-1 opacity-70" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-52">
      {CONVERT_TARGETS.map((t) => (
        <DropdownMenuItem key={t.value} onClick={() => onConvert(t.value)}>
          {t.label}
        </DropdownMenuItem>
      ))}
    </DropdownMenuContent>
  </DropdownMenu>
);
