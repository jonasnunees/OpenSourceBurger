import './legal.css';

export function TermsPage() {
  return (
    <article className="legal-article" aria-labelledby="legal-titulo">
      <header className="legal-header">
        <span className="legal-header__badge">Documento legal</span>
        <h1 tabIndex={-1} className="legal-header__title" id="legal-titulo">
          Termos de Uso
        </h1>
        <p className="legal-header__meta">
          Última atualização: <time dateTime="2025-01-01">1º de janeiro de 2025</time>
        </p>
        <p className="legal-header__intro">
          Ao utilizar os serviços do Open Source Burger — seja pelo site, aplicativo ou qualquer
          outro canal digital — você concorda com os termos descritos abaixo. Leia com atenção antes
          de realizar seu cadastro ou pedido.
        </p>
      </header>

      <div className="legal-body">
        <section className="legal-section" aria-labelledby="termo-1">
          <h2 className="legal-section__title" id="termo-1">
            <span className="legal-section__number" aria-hidden="true">
              1
            </span>{' '}
            Sobre o serviço
          </h2>
          <p>
            O Open Source Burger é uma lanchonete localizada em São Pedro da Aldeia, RJ, que oferece
            serviços de pedido online para retirada no local e entrega em endereços dentro da nossa
            área de cobertura.
          </p>
          <p>
            Nosso sistema digital tem como objetivo facilitar a realização de pedidos, o
            acompanhamento do status de entrega e a participação no Programa de Fidelidade. O acesso
            a determinadas funcionalidades exige cadastro prévio.
          </p>
        </section>

        <section className="legal-section" aria-labelledby="termo-2">
          <h2 className="legal-section__title" id="termo-2">
            <span className="legal-section__number" aria-hidden="true">
              2
            </span>{' '}
            Cadastro e conta do usuário
          </h2>
          <p>
            Para acessar as funcionalidades completas da plataforma, você deve criar uma conta com
            informações verdadeiras, precisas e atualizadas. É sua responsabilidade manter a
            confidencialidade da sua senha e notificar-nos imediatamente em caso de uso não
            autorizado.
          </p>
          <p>
            Reservamo-nos o direito de suspender ou encerrar contas que violem estes Termos, que
            utilizem informações falsas ou que realizem condutas prejudiciais à operação ou a outros
            usuários.
          </p>
        </section>

        <section className="legal-section" aria-labelledby="termo-3">
          <h2 className="legal-section__title" id="termo-3">
            <span className="legal-section__number" aria-hidden="true">
              3
            </span>{' '}
            Realização de pedidos
          </h2>
          <p>
            Ao confirmar um pedido, você declara estar ciente do valor total, dos itens selecionados
            e da modalidade escolhida (entrega ou retirada). O pedido é considerado aceito após a
            confirmação no sistema e está sujeito à disponibilidade dos produtos no momento do
            preparo.
          </p>
          <p>
            Em casos de indisponibilidade de algum item após a confirmação, entraremos em contato
            pelo telefone ou WhatsApp cadastrado para oferecer uma alternativa ou realizar o
            cancelamento do item afetado.
          </p>
        </section>

        <section className="legal-section" aria-labelledby="termo-4">
          <h2 className="legal-section__title" id="termo-4">
            <span className="legal-section__number" aria-hidden="true">
              4
            </span>{' '}
            Entrega e prazos
          </h2>
          <p>
            Os prazos de entrega informados são estimativas baseadas em condições normais de
            operação. Fatores como volume de pedidos, condições climáticas ou dificuldades de acesso
            ao endereço podem influenciar o tempo real de entrega.
          </p>
          <p>
            A entrega será realizada apenas dentro da nossa área de cobertura. Pedidos com endereço
            fora da área de entrega poderão ser cancelados com aviso prévio ao cliente.
          </p>
        </section>

        <section className="legal-section" aria-labelledby="termo-5">
          <h2 className="legal-section__title" id="termo-5">
            <span className="legal-section__number" aria-hidden="true">
              5
            </span>{' '}
            Pagamentos
          </h2>
          <p>
            Os pagamentos podem ser realizados no ato da entrega ou retirada, nas formas aceitas
            pelo estabelecimento (dinheiro, cartão de débito, cartão de crédito e Pix). Informações
            sobre formas de pagamento disponíveis estão sujeitas a alterações sem aviso prévio.
          </p>
        </section>

        <section className="legal-section" aria-labelledby="termo-6">
          <h2 className="legal-section__title" id="termo-6">
            <span className="legal-section__number" aria-hidden="true">
              6
            </span>{' '}
            Programa de Fidelidade
          </h2>
          <p>
            O Programa de Fidelidade Open Source Burger permite o acúmulo de pontos a cada pedido
            realizado por usuários cadastrados. Os pontos podem ser trocados por descontos ou
            brindes conforme as regras vigentes no programa, disponíveis na página dedicada.
          </p>
          <p>
            Os pontos não são transferíveis, não têm valor monetário e podem ser alterados ou
            cancelados a critério do estabelecimento, com aviso prévio aos participantes.
          </p>
        </section>

        <section className="legal-section" aria-labelledby="termo-7">
          <h2 className="legal-section__title" id="termo-7">
            <span className="legal-section__number" aria-hidden="true">
              7
            </span>{' '}
            Cancelamentos e reembolsos
          </h2>
          <p>
            Cancelamentos podem ser solicitados até o início do preparo do pedido. Após essa etapa,
            não será possível cancelar. Para solicitar o cancelamento, entre em contato pelo
            WhatsApp informado na plataforma.
          </p>
          <p>
            Em caso de erro do estabelecimento — item errado, produto com defeito ou pedido
            incompleto — comprometemo-nos a solucionar o problema por meio de reenvio do item
            correto ou desconto em pedido futuro.
          </p>
        </section>

        <section className="legal-section" aria-labelledby="termo-8">
          <h2 className="legal-section__title" id="termo-8">
            <span className="legal-section__number" aria-hidden="true">
              8
            </span>{' '}
            Alterações nos Termos
          </h2>
          <p>
            Podemos atualizar estes Termos de Uso periodicamente. Alterações significativas serão
            comunicadas por e-mail ou notificação na plataforma. O uso continuado do serviço após a
            publicação das alterações implica concordância com os novos termos.
          </p>
        </section>

        <section className="legal-section" aria-labelledby="termo-9">
          <h2 className="legal-section__title" id="termo-9">
            <span className="legal-section__number" aria-hidden="true">
              9
            </span>{' '}
            Contato
          </h2>
          <p>
            Em caso de dúvidas sobre estes Termos de Uso, entre em contato conosco pelo WhatsApp
            disponível na plataforma ou visite-nos pessoalmente em São Pedro da Aldeia, RJ.
          </p>
        </section>
      </div>

      <footer className="legal-footer">
        <a href="#/cadastro" className="legal-footer__link">
          Voltar para o cadastro
        </a>
        <a
          href="#/politica-de-privacidade"
          className="legal-footer__link legal-footer__link--muted"
        >
          Ver Política de Privacidade
        </a>
      </footer>
    </article>
  );
}
