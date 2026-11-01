/**
 * Mantém o carrinho mostrado na tela em sintonia com o armazenamento do navegador.
 * Um hook é uma função React que reúne estado e acompanhamento de mudanças.
 */
import { useEffect, useState } from 'react';
import { readCart } from '../../services/cart-service';

export function useCart() {
  const [cart, setCart] = useState(readCart);
  useEffect(() => {
    const refresh = () => setCart(readCart());
    window.addEventListener('osb-cart-change', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('osb-cart-change', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  return cart;
}
