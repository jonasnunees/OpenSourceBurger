/**
 * Identifica no TypeScript os números que representam dinheiro em centavos.
 * Tipos são contratos verificados durante o desenvolvimento; não executam operações por si mesmos.
 */
export type Money = number & { readonly __money: unique symbol };
