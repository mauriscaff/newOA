import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface PageStateProps {
  title: string;
  description: string;
  loading?: boolean;
  className?: string;
  action?: React.ReactNode;
}

export function PageState({ title, description, loading = false, className, action }: PageStateProps) {
  return (
    <div className={cn("panel flex min-h-52 items-center justify-center p-6", className)}>
      <div className="max-w-xl text-center">
        {loading ? (
          <Loader2 className="mx-auto mb-3 h-5 w-5 animate-spin text-primary" aria-hidden />
        ) : null}
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        {action ? <div className="mt-4">{action}</div> : null}
      </div>
    </div>
  );
}
