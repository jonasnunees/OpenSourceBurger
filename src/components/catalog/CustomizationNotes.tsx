/**
 * Reúne as observações digitadas e as sugestões rápidas de personalização do produto.
 */
import { useId } from 'react';
import type { Product } from '../../types/product';
import { Checkbox } from '../ui/Checkbox';

export function CustomizationNotes({
  options = [],
  value,
  onChange,
  onError,
}: {
  options?: Product['quickNotes'];
  value: string;
  onChange: (value: string) => void;
  onError: (message: string) => void;
}) {
  const id = useId();
  const parts = value.split('; ');
  const selected = options
    .filter((option) => parts.includes(option.name))
    .map((option) => option.name);
  const freeText = parts.filter((part) => !selected.includes(part)).join('; ');
  function update(quick: string[], text: string) {
    const next = [...quick, ...(text ? [text] : [])].join('; ');
    if (next.length > 300) onError('Observações devem ter até 300 caracteres no total');
    else {
      onChange(next);
      onError('');
    }
  }
  return (
    <div className="space-y-5">
      {options.length > 0 && (
        <fieldset>
          <legend>Observações rápidas · Opcional</legend>
          {options.map((option) => (
            <Checkbox
              key={option.id}
              label={option.name}
              checked={selected.includes(option.name)}
              onChange={(event) =>
                update(
                  event.target.checked
                    ? [...selected, option.name]
                    : selected.filter((name) => name !== option.name),
                  freeText,
                )
              }
            />
          ))}
        </fieldset>
      )}
      <label className="block space-y-2">
        Alguma observação? · Opcional
        <textarea
          className="ui-field block w-full"
          maxLength={300 - selected.join('; ').length - (selected.length ? 2 : 0)}
          rows={4}
          value={freeText}
          onChange={(event) => update(selected, event.target.value)}
          placeholder="Ex.: sem cebola, ponto da carne, embalagem separada…"
          aria-describedby={`${id}-counter`}
        />
        <span id={`${id}-counter`} className="block text-right text-sm text-muted">
          {value.length} / 300
        </span>
      </label>
    </div>
  );
}
