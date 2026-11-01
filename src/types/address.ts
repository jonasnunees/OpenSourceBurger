/**
 * Descreve os campos de um endereço, como destinatário, CEP, rua e cidade.
 * Tipos são contratos verificados durante o desenvolvimento; não executam operações por si mesmos.
 */
export interface Address {
  id: string;
  recipient: string;
  postalCode: string;
  street: string;
  number: string;
  complement?: string;
  neighborhood: string;
  city: string;
  state: string;
  reference?: string;
}
