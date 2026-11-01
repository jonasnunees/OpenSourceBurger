/**
 * Acompanha o cupom da compra e revalida seu desconto quando o subtotal ou a sessão mudam.
 */
import { useEffect, useRef, useState } from 'react';
import type { ApiToken } from '../../services/api-client';
import { readCheckoutDraft } from '../../services/purchase-draft-service';
import { saveCoupon, validateCoupon } from '../../services/coupon-service';

export function useCoupon(subtotal: number, token?: ApiToken, revision = '') {
  const [applied, setApplied] = useState(() => readCheckoutDraft().applied);
  const [attempt, setAttempt] = useState(0);
  const [checked, setChecked] = useState('');
  const [error, setError] = useState('');
  const generation = useRef(0);
  const code = applied?.code ?? '';
  const signature = `${code}:${subtotal}:${revision}:${attempt}`;
  useEffect(() => {
    const refresh = () => {
      setApplied(readCheckoutDraft().applied);
      setAttempt((value) => value + 1);
    };
    window.addEventListener('osb-coupon-change', refresh);
    return () => window.removeEventListener('osb-coupon-change', refresh);
  }, []);
  useEffect(() => {
    const current = ++generation.current;
    if (!code || !token) return;
    void validateCoupon(code, subtotal, token)
      .then((result) => {
        if (current !== generation.current) return;
        saveCoupon(result, false);
        setApplied(result);
        setChecked(signature);
        setError('');
      })
      .catch((reason: unknown) => {
        if (current !== generation.current) return;
        setError(reason instanceof Error ? reason.message : 'Cupom inválido.');
        setChecked(signature);
      });
    return () => {
      generation.current++;
    };
  }, [code, subtotal, token, signature]);
  const valid = !!token && checked === signature && !error && applied?.subtotal === subtotal;
  return {
    applied,
    retry: () => setAttempt((value) => value + 1),
    discount: valid ? applied.discount : 0,
    code: valid ? code : undefined,
    checking: !!code && !!token && checked !== signature,
    error,
    remove: () => {
      generation.current++;
      saveCoupon(null);
      setError('');
    },
  };
}
