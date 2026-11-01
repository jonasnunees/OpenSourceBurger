/**
 * Apresenta exemplos dos componentes visuais reutilizáveis para consulta durante o desenvolvimento.
 */
import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Checkbox } from '../../components/ui/Checkbox';
import { Select } from '../../components/ui/Select';
import { SearchInput } from '../../components/ui/SearchInput';
import { QuantityControl } from '../../components/ui/QuantityControl';
import { Feedback, LoadingState, EmptyState } from '../../components/ui/Feedback';

export function ComponentLibraryPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [quantity, setQuantity] = useState(1);
  const [extra, setExtra] = useState(false);
  const showProduct =
    category !== 'drinks' && 'burger clássico'.includes(search.toLocaleLowerCase('pt-BR').trim());
  return (
    <>
      <div className="space-y-8">
        <div className="max-w-2xl space-y-3">
          <p className="font-bold text-brand">Open Source Burger</p>
          <h1 tabIndex={-1} className="font-display text-5xl font-extrabold sm:text-6xl">
            Uma base para o próximo pedido.
          </h1>
          <p className="text-muted">
            Cores, tipografia e componentes compartilhados para a nova experiência.
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <Card className="space-y-5">
            <h2 className="font-display text-3xl font-bold">Botões</h2>
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => setModalOpen(true)}>Abrir modal</Button>
              <Button variant="secondary" onClick={() => setModalOpen(true)}>
                Ver detalhes
              </Button>
              <Button variant="ghost" onClick={() => setModalOpen(true)}>
                Saiba mais
              </Button>
              <Button disabled>Indisponível</Button>
              <Button loading>Carregando</Button>
              <Button variant="danger">Remover item</Button>
            </div>
          </Card>
          <Card className="space-y-5">
            <h2 className="font-display text-3xl font-bold">Campos</h2>
            <Input
              label="Nome"
              placeholder="Como podemos chamar você?"
              autoComplete="given-name"
              hint="Exemplo de campo com orientação."
            />
            <Input
              label="E-mail"
              type="email"
              defaultValue="email-incompleto"
              autoComplete="email"
              error="Exemplo de erro: informe um e-mail válido."
            />
            <Input label="Cupom" warning="Este cupom está perto de expirar." />
            <Input label="Campo desabilitado" disabled value="Indisponível" />
          </Card>
        </div>
        <Card className="space-y-5">
          <h2 className="font-display text-3xl font-bold">Estados de conteúdo</h2>
          <LoadingState label="Carregando o cardápio…" />
          <Feedback title="Confira o prazo de entrega">
            O prazo pode variar conforme o endereço.
          </Feedback>
          <Feedback
            tone="error"
            title="Não foi possível carregar os produtos"
            action={
              <Button variant="secondary" onClick={() => setModalOpen(true)}>
                Ver detalhes
              </Button>
            }
          >
            Tente novamente em alguns instantes.
          </Feedback>
          <Feedback tone="success" title="Item adicionado ao carrinho" />
          <EmptyState title="Seu carrinho está vazio">Escolha um produto para começar.</EmptyState>
        </Card>
        <Card className="space-y-5">
          <h2 className="font-display text-3xl font-bold">Composição para o cardápio</h2>
          <p className="text-muted">Exemplo local para experimentar busca, seleção e quantidade.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <SearchInput
              label="Buscar produto"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Digite burger"
            />
            <Select
              label="Categoria"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="all">Todas</option>
              <option value="burgers">Hambúrgueres</option>
              <option value="drinks">Bebidas</option>
            </Select>
          </div>
          {showProduct ? (
            <Card className="space-y-4">
              <h3 className="font-display text-3xl font-bold">Burger clássico</h3>
              <p className="text-muted">Pão, hambúrguer e queijo. Produto demonstrativo.</p>
              <Checkbox
                label="Adicionar queijo extra"
                checked={extra}
                onChange={(event) => setExtra(event.target.checked)}
              />
              <QuantityControl
                label="Quantidade de burgers"
                value={quantity}
                onChange={setQuantity}
                max={5}
              />
              <p>
                Total:{' '}
                {((25 + (extra ? 3 : 0)) * quantity).toLocaleString('pt-BR', {
                  style: 'currency',
                  currency: 'BRL',
                })}
              </p>
              <Button onClick={() => setModalOpen(true)}>Ver seleção</Button>
            </Card>
          ) : (
            <EmptyState
              title="Nenhum produto encontrado"
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch('');
                    setCategory('all');
                  }}
                >
                  Limpar filtros
                </Button>
              }
            >
              Experimente outra busca ou categoria.
            </EmptyState>
          )}
        </Card>
        <Card className="space-y-2">
          <h2 className="font-display text-3xl font-bold">Identidade visual</h2>
          <p className="text-muted">
            Nunito para leitura, Barlow Condensed para títulos e o laranja da marca para ações.
          </p>
        </Card>
      </div>
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Tudo pronto para começar"
        description="Demonstração da base compartilhada; nenhum pedido será enviado."
      >
        <p className="mb-6 text-muted">
          Este modal usa o diálogo nativo do navegador, com foco contido e fechamento pela tecla
          Escape.
        </p>
        <Button className="w-full" onClick={() => setModalOpen(false)}>
          Entendi
        </Button>
      </Modal>
    </>
  );
}
