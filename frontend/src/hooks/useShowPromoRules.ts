import { useQuery } from '@tanstack/react-query';
import { getSettings } from '../api/settings';
import type { ShowPromoRules } from '../api/types';

// Show-pattern rules from the already-loaded settings; undefined until loaded (the server still judges).
export function useShowPromoRules(): ShowPromoRules | undefined {
  const { data } = useQuery({ queryKey: ['settings'], queryFn: getSettings });
  return data?.showPromoRules;
}
