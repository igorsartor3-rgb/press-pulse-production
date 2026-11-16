import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const TODOS = "__todos__";

interface FiltroBaseProps {
  value?: string | undefined;
  options: string[];
  allLabel: string;
  ariaLabel: string;
  onChange: (v: string | undefined) => void;
  format?: ((v: string) => string) | undefined;
  className?: string | undefined;
}

/** Select for short option lists (prensa, turno, liga). */
export function FiltroSelect({ value, options, allLabel, ariaLabel, onChange, format, className }: FiltroBaseProps) {
  return (
    <Select value={value ?? TODOS} onValueChange={(v) => onChange(v === TODOS ? undefined : v)}>
      <SelectTrigger className={cn("h-9 w-32", className)} aria-label={ariaLabel}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={TODOS}>{allLabel}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o} value={o}>
            {format ? format(o) : o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Searchable picker for long option lists (ferramenta base). */
export function FiltroCombobox({ value, options, allLabel, ariaLabel, onChange, className }: FiltroBaseProps) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={ariaLabel}
          className={cn("h-9 w-44 justify-between px-3 font-normal", className)}
        >
          <span className={cn("truncate", !value && "text-muted-foreground")}>{value ?? allLabel}</span>
          <ChevronsUpDown className="size-3.5 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-60 p-0" align="start">
        <Command>
          <CommandInput placeholder="Buscar…" />
          <CommandList>
            <CommandEmpty>Nenhuma opção.</CommandEmpty>
            <CommandGroup>
              <CommandItem
                value={allLabel}
                onSelect={() => {
                  onChange(undefined);
                  setOpen(false);
                }}
              >
                <Check className={cn("size-3.5", value ? "opacity-0" : "opacity-100")} />
                {allLabel}
              </CommandItem>
              {options.map((o) => (
                <CommandItem
                  key={o}
                  value={o}
                  onSelect={() => {
                    onChange(o);
                    setOpen(false);
                  }}
                  className="font-mono text-xs"
                >
                  <Check className={cn("size-3.5", value === o ? "opacity-100" : "opacity-0")} />
                  {o}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
