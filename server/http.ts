/**
 * Padroniza a leitura de solicitações e as respostas da API.
 * Traduz falhas internas em mensagens públicas e limita o tamanho dos dados recebidos.
 */
import { randomUUID } from 'node:crypto';
import { ApiError } from '../src/types/api.ts';

export async function handleRequest(
  request: Request,
  methods: readonly string[],
  operation: () => Promise<unknown>,
): Promise<Response> {
  // Cria um identificador para relacionar a resposta ao registro de erro sem expor os dados do cliente.
  const requestId = randomUUID();
  const headers = {
    'Cache-Control': 'no-store',
    'X-Request-Id': requestId,
    'X-Content-Type-Options': 'nosniff',
  };
  if (!methods.includes(request.method)) {
    return Response.json(
      { error: { code: 'METHOD_NOT_ALLOWED', message: 'Método não permitido.', requestId } },
      { status: 405, headers: { ...headers, Allow: methods.join(', ') } },
    );
  }
  try {
    return Response.json({ data: await operation() }, { headers });
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    const rewardMessage =
      code === '22023' &&
      /INSUFFICIENT_POINTS|REWARD_UNAVAILABLE/.exec(
        String((error as { message?: unknown })?.message ?? ''),
      )?.[0];
    // Converte códigos conhecidos do banco em erros compreensíveis; falhas não reconhecidas usam mensagem genérica.
    const failure =
      error instanceof ApiError
        ? error
        : rewardMessage
          ? new ApiError(
              'INVALID_INPUT',
              rewardMessage === 'INSUFFICIENT_POINTS'
                ? 'Seu saldo de pontos não é suficiente para este prêmio. Escolha outro prêmio ou remova o resgate.'
                : 'Este prêmio não está mais disponível. Remova o resgate ou escolha outro prêmio.',
              400,
            )
          : code === '22023' &&
              String((error as { message?: unknown }).message ?? '').includes(
                'PROMOTION_FULFILLMENT',
              )
            ? new ApiError(
                'INVALID_INPUT',
                'A modalidade escolhida não atende às promoções do carrinho. Confira as restrições nos cards e escolha outra modalidade ou remova os itens incompatíveis.',
                400,
              )
            : code === '22023' ||
                code === '22003' ||
                code === '22P02' ||
                code === '22007' ||
                code === '23514' ||
                code === '23502'
              ? new ApiError(
                  'INVALID_INPUT',
                  'Confira os dados. O produto, cupom ou modalidade pode estar indisponível.',
                  400,
                )
              : code === '23505'
                ? new ApiError('CONFLICT', 'Esta operação já foi registrada.', 409)
                : code === 'P0002'
                  ? new ApiError('NOT_FOUND', 'Registro não encontrado.', 404)
                  : code === '42501'
                    ? new ApiError('FORBIDDEN', 'Acesso restrito à equipe autorizada.', 403)
                    : code === '28000'
                      ? new ApiError('UNAUTHORIZED', 'Entre na sua conta para continuar.', 401)
                      : new ApiError(
                          'UNAVAILABLE',
                          'Não foi possível carregar os dados. Tente novamente.',
                          503,
                        );
    // Não registrar URLs, tokens, consultas, dados pessoais ou mensagens do driver.
    console.error(JSON.stringify({ requestId, code: failure.code, status: failure.status }));
    return Response.json(
      { error: { code: failure.code, message: failure.message, requestId } },
      { status: failure.status, headers },
    );
  }
}

export function handleGet(request: Request, operation: () => Promise<unknown>) {
  return handleRequest(request, ['GET'], operation);
}

// Aceita somente um objeto JSON e limita seu tamanho a 65.536 bytes, inclusive quando chega em partes.
export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const mediaType = request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
  if (mediaType !== 'application/json')
    throw new ApiError('INVALID_INPUT', 'Envie dados JSON.', 400);
  // Limita também corpo sem Content-Length, antes de fazer parse.
  const reader = request.body?.getReader();
  if (!reader) throw new ApiError('INVALID_INPUT', 'Dados ausentes.', 400);
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const part = await reader.read();
    if (part.done) break;
    length += part.value.length;
    if (length > 65536) {
      await reader.cancel();
      throw new ApiError('INVALID_INPUT', 'Dados muito grandes.', 413);
    }
    chunks.push(part.value);
  }
  try {
    const value: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!value || typeof value !== 'object' || Array.isArray(value))
      throw new Error('Invalid body');
    return value as Record<string, unknown>;
  } catch {
    throw new ApiError('INVALID_INPUT', 'Dados inválidos.', 400);
  }
}
