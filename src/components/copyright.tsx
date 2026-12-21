import { Say } from "@/components/say";
import { COPYRIGHT } from "@/lib/copyright";

export function Copyright() {
  return (
    <p className="text-xs text-muted-foreground">
      {COPYRIGHT} <Say k="app.rights" />
    </p>
  );
}
