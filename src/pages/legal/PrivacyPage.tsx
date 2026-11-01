/**
 * Apresenta o texto da política de privacidade para consulta na aplicação.
 */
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
          Última atualização: <time dateTime="2026-11-01">1º de novembro de 2026</time>
        </p>
        <p className="legal-header__intro">
          Saiba quais dados são tratados no serviço do Open Source Burger, para quais finalidades,
          com quem podem ser compartilhados e como exercer seus direitos conforme a Lei Geral de
          Proteção de Dados Pessoais (LGPD).
        </p>
      </header>

      <div className="legal-body">
        <section className="legal-section" aria-labelledby="privacidade-1">
          <h2 className="legal-section__title" id="privacidade-1">
            <span className="legal-section__number" aria-hidden="true">
              1
            </span>{' '}
            Responsável e canal de privacidade
          </h2>
          <p>
            Esta política se aplica ao serviço de pedidos do Open Source Burger, estabelecimento em
            São Pedro da Aldeia – RJ, responsável pelas decisões sobre os dados dos clientes nesta
            operação. Para dúvidas ou exercício de direitos, contate o WhatsApp (22) 9-8110-4103 e
            informe que o assunto é privacidade. Endereço de referência: Estr. do Boqueirão, Baleia,
            São Pedro da Aldeia – RJ.
          </p>
          <p>
            A política abrange cadastro, pedidos com ou sem conta, atendimento e funcionalidades
            vinculadas ao perfil. Serviços externos têm suas próprias práticas de privacidade, sem
            afastar as responsabilidades do estabelecimento pelos tratamentos sob seu controle.
          </p>
        </section>
        <section className="legal-section" aria-labelledby="privacidade-2">
          <h2 className="legal-section__title" id="privacidade-2">
            <span className="legal-section__number" aria-hidden="true">
              2
            </span>{' '}
            Dados tratados
          </h2>
          <p>
            Cadastro e perfil: nome, e-mail, telefone/WhatsApp, data de nascimento, credenciais
            tratadas pelo serviço de autenticação, registro de aceite dos Termos e preferência de
            marketing. Pedidos sem conta utilizam nome e telefone para identificação e atendimento.
            Endereços incluem CEP, logradouro, número, complemento, bairro, cidade e estado, quando
            fornecidos.
          </p>
          <p>
            Pedidos e relacionamento: itens, personalizações, observações, valores, modalidade,
            endereço, andamento, histórico, cupons, pontos e resgates de fidelidade, além de notas e
            comentários de avaliações enviados por você.
          </p>
          <p>
            Pagamento: registramos a modalidade escolhida, a bandeira informada quando aplicável e o
            valor para troco. O formulário de pedido não solicita número completo de cartão, código
            de segurança ou senha bancária. Isso não significa ausência de dados relacionados ao
            pagamento.
          </p>
          <p>
            Dados técnicos: identificadores de sessão e requisição e informações de acesso
            necessárias à operação e segurança podem ser tratados pela infraestrutura. Evite inserir
            dados sensíveis ou de terceiros em campos livres. Se precisar informar uma restrição de
            saúde, procure o atendimento para limitar a informação ao necessário e esclarecer seu
            tratamento.
          </p>
        </section>
        <section className="legal-section" aria-labelledby="privacidade-3">
          <h2 className="legal-section__title" id="privacidade-3">
            <span className="legal-section__number" aria-hidden="true">
              3
            </span>{' '}
            Finalidades e bases legais
          </h2>
          <p>
            Execução de contrato e procedimentos preliminares solicitados por você (art. 7º, V, da
            LGPD): criar e manter a conta, autenticar acesso, processar pedidos, organizar entrega
            ou retirada, prestar atendimento e operar benefícios solicitados. Os dados necessários a
            essas funções são indicados nos formulários; sua ausência pode impedir a função
            correspondente.
          </p>
          <p>
            Obrigação legal ou regulatória (art. 7º, II) e exercício regular de direitos (art. 7º,
            VI): atender exigências fiscais, responder a autoridades e preservar registros
            necessários a reclamações e processos, dentro dos limites aplicáveis.
          </p>
          <p>
            Legítimo interesse (art. 7º, IX): proteção da operação e prevenção de fraudes, mediante
            necessidade, proporcionalidade e respeito aos direitos do titular. Essa base não
            autoriza uso indiscriminado nem tratamento de dados sensíveis.
          </p>
          <p>
            Consentimento (art. 7º, I): envio de promoções quando você marcar a opção específica. A
            recusa não impede o pedido. Você pode alterar a preferência no perfil ou solicitar a
            revogação pelo atendimento. Avisos operacionais sobre conta e pedidos não dependem da
            opção de marketing. O aceite dos Termos não substitui consentimento específico quando
            exigido.
          </p>
        </section>
        <section className="legal-section" aria-labelledby="privacidade-4">
          <h2 className="legal-section__title" id="privacidade-4">
            <span className="legal-section__number" aria-hidden="true">
              4
            </span>{' '}
            Armazenamento no aparelho e serviços externos
          </h2>
          <p>
            O site utiliza armazenamento local do navegador para manter o carrinho e armazenamento
            de sessão para dados temporários, como identificação de convidado, rascunho do pedido,
            endereço selecionado e identificadores de confirmação. O carrinho pode permanecer entre
            visitas até ser atualizado ou removido; dados de sessão permanecem enquanto a sessão do
            navegador os conservar. Cookies ou identificadores do serviço de autenticação podem ser
            necessários para manter o acesso à conta.
          </p>
          <p>
            Você pode remover esses dados nas configurações do navegador. Isso pode encerrar a
            sessão, apagar o carrinho ou interromper a continuidade do pedido no aparelho; não apaga
            automaticamente dados já enviados ao estabelecimento. Em aparelho compartilhado, encerre
            sua sessão e limpe os dados locais ao terminar.
          </p>
          <p>
            A consulta de CEP envia o CEP informado ao ViaCEP. A página de localização incorpora
            Google Maps: ao carregá-la, o navegador faz contato com o Google, que pode receber IP,
            dados técnicos e usar cookies conforme suas próprias regras. Links de rota e de WhatsApp
            abrem serviços externos. Consulte as políticas desses serviços antes de usá-los; não
            envie senhas ou dados bancários pelo atendimento.
          </p>
        </section>
        <section className="legal-section" aria-labelledby="privacidade-5">
          <h2 className="legal-section__title" id="privacidade-5">
            <span className="legal-section__number" aria-hidden="true">
              5
            </span>{' '}
            Compartilhamento e transferências internacionais
          </h2>
          <p>
            Os dados necessários podem ser acessados pela equipe do estabelecimento e por
            entregadores para preparo, atendimento e entrega. Prestadores de autenticação, banco de
            dados, hospedagem e suporte técnico podem tratar informações para operar o serviço, com
            acesso limitado às suas funções. Também poderá haver compartilhamento para cumprir
            obrigação legal, ordem válida de autoridade ou exercer direitos.
          </p>
          <p>
            Não vendemos os dados dos clientes. Integrações como ViaCEP, Google Maps e WhatsApp
            recebem os dados necessários às interações descritas nesta política e podem atuar como
            controladores independentes de seus próprios serviços.
          </p>
          <p>
            Serviços de infraestrutura e integrações podem envolver tratamento fora do Brasil.
            Quando houver transferência internacional sob responsabilidade do estabelecimento, ela
            deverá observar os arts. 33 a 36 da LGPD e a regulamentação da ANPD, com mecanismo
            válido e informações sobre destinatários, países e garantias aplicáveis. Você pode
            solicitar esclarecimentos pelo canal de privacidade; esta política não representa
            consentimento genérico para transferências.
          </p>
        </section>
        <section className="legal-section" aria-labelledby="privacidade-6">
          <h2 className="legal-section__title" id="privacidade-6">
            <span className="legal-section__number" aria-hidden="true">
              6
            </span>{' '}
            Direitos e como exercê-los
          </h2>
          <p>
            Você pode solicitar confirmação de tratamento e acesso; correção de dados incompletos,
            inexatos ou desatualizados; anonimização, bloqueio ou eliminação de dados
            desnecessários, excessivos ou tratados em desconformidade; e portabilidade nos termos da
            regulamentação, respeitados os segredos comercial e industrial.
          </p>
          <p>
            Também pode solicitar informações sobre entidades com as quais há compartilhamento;
            informações sobre a possibilidade de não consentir e suas consequências; revogação do
            consentimento e eliminação dos dados tratados com essa base, ressalvadas as hipóteses
            legais de conservação. Pode opor-se ao tratamento sem consentimento em caso de
            descumprimento da LGPD e pedir revisão de decisões tomadas unicamente por tratamento
            automatizado que afetem seus interesses, quando existentes.
          </p>
          <p>
            Envie o pedido gratuitamente ao WhatsApp (22) 9-8110-4103, identificando a solicitação.
            Poderemos pedir somente as informações necessárias para confirmar sua identidade e
            proteger os dados contra entrega a terceiros. Não envie sua senha. Confirmação e acesso
            serão fornecidos em formato simplificado imediatamente ou por declaração clara e
            completa em até 15 dias, conforme o art. 19 da LGPD, observadas as regras especiais
            legalmente aplicáveis.
          </p>
          <p>
            As demais solicitações serão tratadas nos prazos legais aplicáveis. Quando não for
            possível atendê-las, informaremos os motivos e eventuais limites de conservação. Você
            também pode apresentar reclamação à ANPD e aos órgãos de defesa do consumidor. O perfil
            permite editar os dados disponíveis e a preferência de marketing; outros pedidos devem
            ser encaminhados ao atendimento.
          </p>
        </section>
        <section className="legal-section" aria-labelledby="privacidade-7">
          <h2 className="legal-section__title" id="privacidade-7">
            <span className="legal-section__number" aria-hidden="true">
              7
            </span>{' '}
            Conservação e exclusão
          </h2>
          <p>
            Os dados da conta são conservados enquanto necessários ao relacionamento e às
            finalidades informadas. Dados de pedidos e registros de atendimento podem ser mantidos
            para obrigações legais e exercício regular de direitos pelo prazo aplicável a cada
            obrigação ou pretensão. Encerrada a necessidade e inexistindo fundamento legal para
            conservação, devem ser eliminados ou anonimizados.
          </p>
          <p>
            A exclusão da conta pode ser solicitada pelo canal de privacidade e não implica
            apagamento imediato de todos os registros. Informaremos quais dados precisam ser
            conservados, a finalidade e o critério de prazo, com restrição de uso. Cópias de
            segurança devem seguir seu ciclo de substituição e não justificar conservação
            indefinida. Revogar marketing interrompe o uso para essa finalidade, sem invalidar
            tratamentos anteriores lícitos.
          </p>
        </section>
        <section className="legal-section" aria-labelledby="privacidade-8">
          <h2 className="legal-section__title" id="privacidade-8">
            <span className="legal-section__number" aria-hidden="true">
              8
            </span>{' '}
            Segurança e incidentes
          </h2>
          <p>
            A proteção de dados envolve controle de acesso, autenticação e limitação de permissões.
            Nenhum serviço é inteiramente imune a incidentes. Use senha exclusiva, proteja seu
            aparelho e informe suspeitas de acesso indevido ao atendimento.
          </p>
          <p>
            Incidentes que possam acarretar risco ou dano relevante devem ser avaliados e
            comunicados à ANPD e aos titulares afetados nas condições e prazos regulamentares, com
            as informações e medidas cabíveis.
          </p>
        </section>
        <section className="legal-section" aria-labelledby="privacidade-9">
          <h2 className="legal-section__title" id="privacidade-9">
            <span className="legal-section__number" aria-hidden="true">
              9
            </span>{' '}
            Crianças, adolescentes e atualizações
          </h2>
          <p>
            O tratamento de dados de crianças e adolescentes exige atenção ao seu melhor interesse e
            às demais exigências do art. 14 da LGPD. O responsável legal pode procurar o canal de
            privacidade para esclarecer um cadastro, solicitar correção ou exclusão e exercer
            direitos. A simples aceitação destes Termos não comprova autorização parental nem
            dispensa as salvaguardas legalmente necessárias.
          </p>
          <p>
            Esta versão é de 1º de novembro de 2026. Mudanças relevantes nas finalidades,
            compartilhamentos ou condições do tratamento devem ser informadas com destaque na
            plataforma. Quando uma nova autorização for necessária, ela será solicitada
            separadamente; a continuidade do uso não supre consentimento exigido por lei.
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
