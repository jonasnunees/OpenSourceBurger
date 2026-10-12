import './legal.css';

export function PrivacyPage() {
  return (
    <article className="legal-article" aria-labelledby="legal-titulo">
      <header className="legal-header">
        <span className="legal-header__badge">LGPD — Lei nº 13.709/2018</span>
        <h1 tabIndex={-1} className="legal-header__title" id="legal-titulo">
          Política de Privacidade
        </h1>
        <p className="legal-header__meta">
          Última atualização: <time dateTime="2025-01-01">1º de janeiro de 2025</time>
        </p>
        <p className="legal-header__intro">
          O Open Source Burger valoriza a privacidade dos seus clientes e está comprometido com a
          proteção dos seus dados pessoais, em conformidade com a Lei Geral de Proteção de Dados
          (LGPD — Lei nº 13.709/2018). Esta política descreve quais dados coletamos, como os
          utilizamos e quais são os seus direitos.
        </p>
      </header>

      <div className="legal-body">
        <section className="legal-section" aria-labelledby="privacidade-1">
          <h2 className="legal-section__title" id="privacidade-1">
            <span className="legal-section__number" aria-hidden="true">
              1
            </span>{' '}
            Quais dados coletamos
          </h2>
          <p>Coletamos os seguintes dados ao realizar seu cadastro e pedidos:</p>
          <ul className="legal-list">
            <li>
              <strong>Dados de identificação:</strong> nome completo e data de nascimento
            </li>
            <li>
              <strong>Dados de contato:</strong> endereço de e-mail e telefone/WhatsApp
            </li>
            <li>
              <strong>Dados de endereço:</strong> CEP, logradouro, número, complemento, bairro,
              cidade e estado
            </li>
            <li>
              <strong>Dados de uso:</strong> histórico de pedidos, cupons utilizados e pontos de
              fidelidade acumulados
            </li>
          </ul>
          <p>
            Não coletamos dados de pagamento — transações financeiras são realizadas diretamente no
            ato da entrega ou retirada, sem armazenamento de dados bancários ou de cartão em nossos
            sistemas.
          </p>
        </section>

        <section className="legal-section" aria-labelledby="privacidade-2">
          <h2 className="legal-section__title" id="privacidade-2">
            <span className="legal-section__number" aria-hidden="true">
              2
            </span>{' '}
            Como utilizamos seus dados
          </h2>
          <p>Seus dados são utilizados exclusivamente para as seguintes finalidades:</p>
          <ul className="legal-list">
            <li>Processar e entregar seus pedidos</li>
            <li>Entrar em contato sobre o status do pedido ou problemas na entrega</li>
            <li>Gerenciar sua conta e o Programa de Fidelidade</li>
            <li>
              Enviar promoções e novidades, <strong>somente se você autorizar</strong> durante o
              cadastro
            </li>
            <li>Cumprir obrigações legais e regulatórias</li>
          </ul>
        </section>

        <section className="legal-section" aria-labelledby="privacidade-3">
          <h2 className="legal-section__title" id="privacidade-3">
            <span className="legal-section__number" aria-hidden="true">
              3
            </span>{' '}
            Base legal para o tratamento
          </h2>
          <p>
            O tratamento dos seus dados pessoais é realizado com base nas seguintes hipóteses legais
            previstas pela LGPD:
          </p>
          <ul className="legal-list">
            <li>
              <strong>Execução de contrato:</strong> para processar seus pedidos e gerenciar sua
              conta
            </li>
            <li>
              <strong>Consentimento:</strong> para envio de comunicações de marketing, revogável a
              qualquer momento
            </li>
            <li>
              <strong>Legítimo interesse:</strong> para melhorar nossos serviços e prevenir fraudes
            </li>
            <li>
              <strong>Cumprimento de obrigação legal:</strong> quando exigido pela legislação
              aplicável
            </li>
          </ul>
        </section>

        <section className="legal-section" aria-labelledby="privacidade-4">
          <h2 className="legal-section__title" id="privacidade-4">
            <span className="legal-section__number" aria-hidden="true">
              4
            </span>{' '}
            Compartilhamento de dados
          </h2>
          <p>
            Não vendemos, alugamos ou compartilhamos seus dados pessoais com terceiros para fins
            comerciais. Seus dados podem ser compartilhados apenas nas seguintes situações:
          </p>
          <ul className="legal-list">
            <li>Com entregadores próprios, estritamente para viabilizar a entrega do pedido</li>
            <li>
              Com prestadores de serviço de tecnologia que nos auxiliam na operação da plataforma,
              sob obrigação de confidencialidade
            </li>
            <li>Com autoridades públicas, quando exigido por lei ou ordem judicial</li>
          </ul>
        </section>

        <section className="legal-section" aria-labelledby="privacidade-5">
          <h2 className="legal-section__title" id="privacidade-5">
            <span className="legal-section__number" aria-hidden="true">
              5
            </span>{' '}
            Seus direitos como titular
          </h2>
          <p>
            Em conformidade com a LGPD, você tem os seguintes direitos em relação aos seus dados
            pessoais:
          </p>
          <ul className="legal-list">
            <li>
              <strong>Acesso:</strong> solicitar uma cópia dos dados que temos sobre você
            </li>
            <li>
              <strong>Correção:</strong> corrigir dados incompletos, inexatos ou desatualizados
            </li>
            <li>
              <strong>Exclusão:</strong> solicitar a exclusão dos seus dados, ressalvadas obrigações
              legais
            </li>
            <li>
              <strong>Portabilidade:</strong> solicitar a transferência dos seus dados a outro
              fornecedor
            </li>
            <li>
              <strong>Revogação do consentimento:</strong> cancelar a qualquer momento o opt-in de
              marketing
            </li>
            <li>
              <strong>Oposição:</strong> opor-se ao tratamento realizado com base em legítimo
              interesse
            </li>
          </ul>
          <p>
            Para exercer qualquer um desses direitos, entre em contato pelo WhatsApp disponível na
            plataforma ou acesse as configurações da sua conta.
          </p>
        </section>

        <section className="legal-section" aria-labelledby="privacidade-6">
          <h2 className="legal-section__title" id="privacidade-6">
            <span className="legal-section__number" aria-hidden="true">
              6
            </span>{' '}
            Retenção dos dados
          </h2>
          <p>
            Seus dados são mantidos pelo tempo necessário para a prestação dos serviços e
            cumprimento de obrigações legais. Ao solicitar a exclusão da conta, os dados serão
            removidos em até 30 dias, exceto aqueles cuja retenção seja exigida por lei.
          </p>
        </section>

        <section className="legal-section" aria-labelledby="privacidade-7">
          <h2 className="legal-section__title" id="privacidade-7">
            <span className="legal-section__number" aria-hidden="true">
              7
            </span>{' '}
            Segurança dos dados
          </h2>
          <p>
            Adotamos medidas técnicas e organizacionais adequadas para proteger seus dados contra
            acesso não autorizado, perda, alteração ou divulgação indevida. Isso inclui criptografia
            de senhas, controle de acesso e uso de infraestrutura segura.
          </p>
        </section>

        <section className="legal-section" aria-labelledby="privacidade-8">
          <h2 className="legal-section__title" id="privacidade-8">
            <span className="legal-section__number" aria-hidden="true">
              8
            </span>{' '}
            Alterações nesta Política
          </h2>
          <p>
            Esta Política de Privacidade pode ser atualizada periodicamente. Alterações relevantes
            serão comunicadas por e-mail ou notificação na plataforma. Recomendamos que você a
            revise periodicamente.
          </p>
        </section>

        <section className="legal-section" aria-labelledby="privacidade-9">
          <h2 className="legal-section__title" id="privacidade-9">
            <span className="legal-section__number" aria-hidden="true">
              9
            </span>{' '}
            Encarregado de Dados (DPO)
          </h2>
          <p>
            Para dúvidas, solicitações ou reclamações relacionadas ao tratamento dos seus dados
            pessoais, entre em contato conosco pelo WhatsApp disponível na plataforma ou visite-nos
            em São Pedro da Aldeia, RJ.
          </p>
        </section>
      </div>

      <footer className="legal-footer">
        <a href="#/cadastro" className="legal-footer__link">
          Voltar para o cadastro
        </a>
        <a href="#/termos-de-uso" className="legal-footer__link legal-footer__link--muted">
          Ver Termos de Uso
        </a>
      </footer>
    </article>
  );
}
