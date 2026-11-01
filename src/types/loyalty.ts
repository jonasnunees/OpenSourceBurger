/**
 * Descreve as informações de um prêmio de fidelidade resgatado.
 * Tipos são contratos verificados durante o desenvolvimento; não executam operações por si mesmos.
 */
export interface RedeemedReward {
  id: string;
  name: string;
  requiredPoints: number;
}
