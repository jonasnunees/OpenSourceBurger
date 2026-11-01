/**
 * Agrupa os controles para diminuir e aumentar uma quantidade dentro dos limites definidos.
 */
import { useId } from 'react';
import { Button } from './Button';
export type QuantityControlProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
};
export function QuantityControl({
  label,
  value,
  onChange,
  min = 1,
  max = 99,
  disabled = false,
}: QuantityControlProps) {
  const id = useId();
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          disabled={disabled || value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          aria-label={`Diminuir ${label}`}
        >
          −
        </Button>
        <input
          id={id}
          type="number"
          min={min}
          max={max}
          step={1}
          value={value}
          disabled={disabled}
          onChange={(event) => {
            const next = event.currentTarget.valueAsNumber;
            if (Number.isInteger(next) && next >= min && next <= max) onChange(next);
          }}
          className="ui-field w-20 text-center"
        />
        <Button
          variant="secondary"
          disabled={disabled || value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          aria-label={`Aumentar ${label}`}
        >
          +
        </Button>
      </div>
    </div>
  );
}
