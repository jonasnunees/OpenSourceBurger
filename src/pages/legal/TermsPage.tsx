/**
 * Apresenta o texto dos termos de uso para consulta na aplicação.
 */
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
          Última atualização: <time dateTime="2026-11-01">1º de novembro de 2026</time>
        </p>
        <p className="legal-header__intro">
          Estes Termos descrevem as condições de uso do serviço de pedidos do Open Source Burger e
          os direitos e deveres de clientes e estabelecimento. Leia também a Política de Privacidade
          antes de concluir seu cadastro ou pedido.
        </p>
      </header>

      <div className="legal-body">
        <section className="legal-section" aria-labelledby="termo-1">
          <h2 className="legal-section__title" id="termo-1">
            <span className="legal-section__number" aria-hidden="true">
              1
            </span>{' '}
            Serviço e atendimento
          </h2>
          <p>
            O Open Source Burger oferece pedidos de alimentos e bebidas em São Pedro da Aldeia, RJ,
            para entrega, retirada ou consumo no local, conforme as opções disponíveis na
            plataforma. Cardápio, preços, horários, taxas e área de entrega são informados antes da
            conclusão do pedido.
          </p>
          <p>
            Atendimento sobre pedidos, cancelamentos e estes Termos: WhatsApp (22) 9-8110-4103.
            Endereço de referência: Estr. do Boqueirão, Baleia, São Pedro da Aldeia – RJ. Consulte a
            página de localização para orientações de acesso.
          </p>
        </section>
        <section className="legal-section" aria-labelledby="termo-2">
          <h2 className="legal-section__title" id="termo-2">
            <span className="legal-section__number" aria-hidden="true">
              2
            </span>{' '}
            Cadastro, conta e uso responsável
          </h2>
          <p>
            Informe dados verdadeiros e atualizados e proteja suas credenciais. Avise o atendimento
            ao perceber acesso indevido. Pedidos sem conta podem estar disponíveis; o cadastro
            permite acessar os recursos vinculados ao perfil, como histórico e fidelidade.
          </p>
          <p>
            Menores de idade devem utilizar o serviço com a assistência ou representação do
            responsável legal, conforme a legislação. É proibido usar o serviço para fraudes,
            acessar contas de terceiros ou comprometer sua segurança. Eventuais restrições de conta
            devem ser proporcionais, justificadas e passíveis de esclarecimento pelo atendimento,
            preservados os direitos relativos a pedidos e valores já pagos.
          </p>
          <h3>Uso gratuito da plataforma e propriedade intelectual</h3>
          <p>
            O uso das funcionalidades disponibilizadas oficialmente é autorizado gratuitamente, de
            forma não exclusiva e intransferível, exclusivamente pelo site, por meio do navegador,
            para realizar e acompanhar pedidos. Não é fornecida licença para instalação própria ou
            hospedagem independente. Essa gratuidade não abrange alimentos, bebidas, entrega ou
            outros serviços com preços informados antes da contratação. Não há assinatura paga
            automática; eventual serviço pago futuro dependerá de contratação específica, sem
            cobrança retroativa.
          </p>
          <p>
            O OpenSourceBurger é um software de código fechado. Os direitos sobre os elementos
            próprios do software pertencem a Jonas Nunes, conforme o aviso de titularidade do
            projeto, respeitados os direitos de terceiros. O nome do sistema não concede licença
            open source. O acesso à plataforma não concede acesso ao repositório nem autorização
            para copiar, modificar, redistribuir, sublicenciar ou comercializar seu código, ou
            oferecê-lo como serviço a terceiros, salvo autorização específica, licença anterior
            aplicável ou permissão legal. As exceções legais são preservadas. Os arquivos enviados
            ao navegador não concedem, por sua disponibilidade técnica, direitos de exploração do
            código. Dados e conteúdos do usuário não se tornam propriedade do titular do software.
          </p>
          <p>
            Direitos validamente concedidos em versões anteriores permanecem preservados.
            Componentes de terceiros conservam suas próprias licenças e avisos. Essas regras de
            propriedade intelectual não limitam direitos do consumidor, de proteção de dados ou
            outras garantias legais.
          </p>
        </section>
        <section className="legal-section" aria-labelledby="termo-3">
          <h2 className="legal-section__title" id="termo-3">
            <span className="legal-section__number" aria-hidden="true">
              3
            </span>{' '}
            Oferta e confirmação do pedido
          </h2>
          <p>
            Antes de enviar, confira itens, quantidades, personalizações, endereço, modalidade,
            taxa, descontos, valor total e forma de pagamento. Acompanhe a confirmação e o status
            exibidos pela plataforma. Em caso de dúvida sobre a conclusão, consulte o atendimento
            antes de repetir o pedido.
          </p>
          <p>
            A oferta e as condições confirmadas vinculam o estabelecimento. Se um item ficar
            indisponível, não faremos substituições nem cobranças adicionais sem sua concordância.
            Você poderá escolher uma alternativa ou o cancelamento com restituição dos valores
            correspondentes, preservadas as demais opções previstas no Código de Defesa do
            Consumidor.
          </p>
          <p>
            Consulte o atendimento antes de comprar se houver alergia, intolerância ou restrição
            alimentar. Observações no pedido não garantem ausência de alérgenos ou de contato
            cruzado no preparo; a equipe deve esclarecer as condições para uma escolha segura.
          </p>
        </section>
        <section className="legal-section" aria-labelledby="termo-4">
          <h2 className="legal-section__title" id="termo-4">
            <span className="legal-section__number" aria-hidden="true">
              4
            </span>{' '}
            Entrega e retirada
          </h2>
          <p>
            A entrega depende da área de cobertura e do endereço informado. Os prazos exibidos são
            estimativas, mas integram as informações da oferta e não afastam a responsabilidade do
            estabelecimento. Atrasos relevantes, impossibilidade de entrega ou retirada e alterações
            devem ser comunicados ao cliente para definição da solução adequada.
          </p>
          <p>
            Mantenha telefone e endereço corretos e informe dificuldades de acesso. Se houver falha
            na entrega, o atendimento analisará a situação e as responsabilidades, sem perda
            automática do valor pago. Em caso de descumprimento da oferta, permanecem as opções
            legais do consumidor, inclusive cancelamento e restituição quando cabíveis.
          </p>
        </section>
        <section className="legal-section" aria-labelledby="termo-5">
          <h2 className="legal-section__title" id="termo-5">
            <span className="legal-section__number" aria-hidden="true">
              5
            </span>{' '}
            Preços e pagamentos
          </h2>
          <p>
            O resumo do pedido deve informar o valor dos produtos, adicionais, descontos, entrega e
            total antes da confirmação. As formas disponíveis podem incluir dinheiro, Pix, cartão ou
            pagamento no estabelecimento. A disponibilidade e as condições válidas são as
            apresentadas para aquele pedido.
          </p>
          <p>
            Mudanças posteriores de preços, taxas ou meios de pagamento não alteram unilateralmente
            pedidos já confirmados. Não informe número completo de cartão, código de segurança ou
            senha em observações ou mensagens.
          </p>
        </section>
        <section className="legal-section" aria-labelledby="termo-6">
          <h2 className="legal-section__title" id="termo-6">
            <span className="legal-section__number" aria-hidden="true">
              6
            </span>{' '}
            Cupons e Programa de Fidelidade
          </h2>
          <p>
            Cupons e benefícios seguem as condições divulgadas na oferta ou na página do programa,
            incluindo elegibilidade, validade, limites e possibilidade de combinação. Consulte essas
            condições antes de concluir o pedido. O crédito de pontos depende dos critérios
            informados e do estado do pedido.
          </p>
          <p>
            Pontos não equivalem a dinheiro e seu uso e eventual transferência dependem das regras
            divulgadas. Mudanças no programa devem ser comunicadas previamente, com condições claras
            para os benefícios já adquiridos. Não haverá retirada arbitrária de pontos ou alteração
            retroativa prejudicial; ajustes por estorno, erro ou fraude deverão ser justificados.
          </p>
        </section>
        <section className="legal-section" aria-labelledby="termo-7">
          <h2 className="legal-section__title" id="termo-7">
            <span className="legal-section__number" aria-hidden="true">
              7
            </span>{' '}
            Cancelamentos, problemas e restituições
          </h2>
          <p>
            Solicite cancelamentos ou informe problemas pelo WhatsApp (22) 9-8110-4103, indicando o
            número do pedido e o ocorrido. O pedido de cancelamento deve ser analisado considerando
            o estágio do preparo e as circunstâncias, sem excluir os direitos previstos em lei. O
            início do preparo não elimina direitos relacionados a atraso, descumprimento da oferta,
            vício ou risco do produto.
          </p>
          <p>
            Nas contratações fora do estabelecimento, aplica-se o direito de arrependimento do art.
            49 do Código de Defesa do Consumidor quando cabível, conforme os requisitos legais e as
            circunstâncias da contratação. Estes Termos não estabelecem renúncia prévia a esse
            direito em razão de o produto ser alimento ou preparado sob encomenda.
          </p>
          <p>
            Se houver item errado, faltante, inadequado para consumo ou outro problema, você poderá
            exigir a solução legal cabível, inclusive substituição, abatimento proporcional ou
            restituição, conforme o caso. Crédito ou desconto em compra futura só será utilizado se
            você concordar. A restituição de valores devidos não exige nova compra; o atendimento
            informará o procedimento, o valor e o prazo aplicáveis, observadas as exigências legais.
          </p>
        </section>
        <section className="legal-section" aria-labelledby="termo-8">
          <h2 className="legal-section__title" id="termo-8">
            <span className="legal-section__number" aria-hidden="true">
              8
            </span>{' '}
            Privacidade e segurança
          </h2>
          <p>
            A Política de Privacidade explica os dados usados na conta, nos pedidos e nas
            integrações. A ciência dessa política e a aceitação destes Termos não autorizam
            genericamente qualquer tratamento de dados. A opção de receber marketing é separada,
            facultativa e revogável sem impedir compras.
          </p>
          <p>
            O serviço pode apresentar indisponibilidades. O atendimento permanece como canal para
            esclarecer pedidos em andamento. Nenhuma disposição destes Termos exclui
            responsabilidades legais do estabelecimento, inclusive por falhas de segurança ou de
            prestação do serviço.
          </p>
        </section>
        <section className="legal-section" aria-labelledby="termo-9">
          <h2 className="legal-section__title" id="termo-9">
            <span className="legal-section__number" aria-hidden="true">
              9
            </span>{' '}
            Atualizações e legislação aplicável
          </h2>
          <p>
            Estes Termos são regidos pela legislação brasileira, especialmente pelo Código de Defesa
            do Consumidor e pelas normas de comércio eletrônico. Alterações relevantes devem ser
            informadas com destaque na plataforma antes de sua aplicação. Novas condições não
            modificam retroativamente pedidos confirmados nem afastam direitos adquiridos.
          </p>
          <p>
            Quando for necessária uma nova manifestação de vontade, ela será solicitada de forma
            específica. O simples uso continuado não representa renúncia a direitos. O consumidor
            pode buscar o Procon, os demais órgãos competentes e o Poder Judiciário, assegurado o
            foro legalmente competente, inclusive o de seu domicílio quando previsto em lei.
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
