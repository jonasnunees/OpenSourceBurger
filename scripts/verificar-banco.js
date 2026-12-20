/** @file Diagnóstico local de conexão sem expor a URL nem os detalhes do erro do provedor. */
import { verificarBanco } from "../server/banco.js";

// Este comando é administrativo e local. Não imprime senha nem URL de acesso.
try {
  const resultado = await verificarBanco();
  console.log(`Conexão confirmada: banco ${resultado.banco}, papel ${resultado.papel}, ${resultado.produtos} produtos.`);
} catch {
  console.error("Não foi possível verificar o banco. Confira a variável DATABASE_URL no ambiente local e o acesso ao Neon.");
  process.exitCode = 1;
}
