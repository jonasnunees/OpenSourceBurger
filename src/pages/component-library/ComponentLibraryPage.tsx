import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import logo from '../../assets/images/logo.webp';

export function ComponentLibraryPage() {
  const [modalOpen, setModalOpen] = useState(false);
  return (
    <>
      <header className="border-b border-white/10 bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-5">
          <img src={logo} alt="Open Source Burger" width="160" height="56" />
          <span className="text-sm text-muted">Biblioteca de componentes</span>
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-8 px-5 py-12">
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
          </Card>
        </div>
        <Card className="space-y-2">
          <h2 className="font-display text-3xl font-bold">Identidade visual</h2>
          <p className="text-muted">
            Nunito para leitura, Barlow Condensed para títulos e o laranja da marca para ações.
          </p>
        </Card>
      </main>
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Tudo pronto para começar">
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
