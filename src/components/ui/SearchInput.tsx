/**
 * Adapta o campo de entrada para a busca no cardápio, com um rótulo padrão.
 */
import { Input } from './Input';
import type { InputProps } from './Input';
export function SearchInput({ label = 'Buscar no cardápio', ...props }: Omit<InputProps, 'type'>) {
  return <Input {...props} label={label} type="search" />;
}
