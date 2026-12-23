import { detailNameKey } from "./detail-help";
import { useText } from "./use-text";

// The name to show for a saved detail's label, in the user's language where it has one.
export function useDetailName() {
  const t = useText();
  return (label: string) => {
    const key = detailNameKey(label);
    return key ? t(key) : label;
  };
}
