# Configuracao do Firebase para o painel

O painel administrativo fica em `/admin`. Ele usa Firebase Authentication para e-mail e senha e Firestore para guardar os horarios. O site nao cria contas publicamente e nao guarda senhas.

## Criar o projeto

1. Acesse [Firebase Console](https://console.firebase.google.com/) com sua conta Google e crie um projeto.
2. No projeto, adicione um aplicativo Web e copie os valores de configuracao exibidos.
3. Em **Authentication > Sign-in method**, habilite **E-mail/senha**.
4. Em **Authentication > Users**, crie a conta da administradora. Use um e-mail seu e defina sua senha diretamente no Firebase; nao envie a senha pelo chat nem coloque no repositorio.
5. Em **Firestore Database**, crie o banco de dados.
6. Publique o conteudo de `firestore.rules` nas regras do Firestore.

## Configurar o site local

1. Copie `.env.example` para `.env.local`.
2. Preencha as seis variaveis `NEXT_PUBLIC_FIREBASE_*` com a configuracao do aplicativo Web.
3. Reinicie o servidor local.
4. Acesse `/admin` e copie o UID da conta criada em **Authentication > Users**.
5. No Firestore, crie a colecao `admins`. Crie um documento cujo ID seja exatamente esse UID e adicione o campo booleano `active` com valor `true`.
6. Entre em `/admin` com o e-mail e a senha que voce criou no Firebase.
7. Cadastre cada profissional, dias da semana, horario inicial/final e intervalos, depois salve.

As regras bloqueiam a criacao e alteracao da colecao `admins` pelo proprio site. O primeiro documento administrativo deve ser criado no Firebase Console, por uma pessoa com acesso de proprietaria ao projeto.

## Publicar

Configure as mesmas seis variaveis `NEXT_PUBLIC_FIREBASE_*` nas variaveis de ambiente da hospedagem e faca um novo deploy. Nunca adicione `.env.local` ao Git.

## Ajuda e navegacao

O menu do site tem o botao **Entrar**, alinhado a direita. Em telas estreitas, os links do menu podem rolar horizontalmente sem esconder o botao.

O site e o painel mostram a versao atual no rodape. No site, a secao recolhivel
**Ajuda e suporte** explica como agendar. No painel, o botao **?** no canto
superior direito mostra instrucoes para a tela atual, inclusive na tela de
login. A ajuda oferece um link para relatar problemas pelo WhatsApp com uma
mensagem contextualizada; a pessoa pode completa-la antes de enviar.

Depois do login, o painel abre no **Inicio**, com as reservas de hoje, pedidos
aguardando contato e estado do WhatsApp. O menu lateral separa **Agenda**,
**Reservas**, **Profissionais e horarios** e **WhatsApp**;
no celular, abra o menu pelo botao no topo. Os atendimentos de hoje incluem
reservas pendentes e confirmadas, mas nao incluem bloqueios manuais.

## Agenda e reservas

O painel salva disponibilidade semanal, excecoes de datas e eventos manuais em `settings/availability`. A agenda administrativa tem uma visao semanal inspirada no Outlook e uma visualizacao adaptada para celular. Fechamentos de data podem ser removidos pelo botao **Reabrir** no proprio evento.

No painel, os controles **Hoje**, **Semana anterior** e **Proxima semana** permitem navegar pela agenda. Em telas pequenas, o intervalo de datas fica compacto e os botoes de navegacao permanecem visiveis.

Na configuracao da rotina semanal, toque no nome da profissional para abrir
ou recolher suas configuracoes. Cada dia mostra um resumo; toque nele para
editar os horarios. Os atalhos semanais ficam recolhidos e o botao para salvar
acompanha a tela no celular. As alteracoes so entram em vigor depois de salvar.
Os campos ficam empilhados no celular e passam para duas colunas em telas maiores.

Os botoes **Agendar** dos cards abrem o calendario publico. Cada card informa a duracao do servico; o sistema oferece inicios em intervalos de 15 minutos e reserva o tempo exato do servico em blocos internos de 5 minutos. Os horarios respeitam expediente, intervalos, eventos, excecoes e reservas existentes. A gravacao usa uma transacao do Firestore para impedir que duas clientes ocupem simultaneamente o mesmo intervalo. Os campos de telefone formatam numeros brasileiros com DDD durante a digitacao, sem alterar o formato salvo no Firebase.

No agendamento e na configuracao de lembretes, a mascara aceita telefone fixo
ou celular com DDD e tambem o prefixo `+55`. Ao digitar alem de 11 digitos
nacionais, o digito adicional nao e inserido e o numero valido pode ser enviado.
Se for colado um numero longo, ele permanece visivel com aviso e precisa ser
corrigido antes de enviar.

Quando ha mais de uma profissional cadastrada, a cliente escolhe com quem deseja agendar antes de consultar as datas e horarios. A disponibilidade exibida e os bloqueios de reserva sao daquela profissional. O painel combina as reservas na agenda semanal, identifica o nome da profissional e permite filtrar a visualizacao por pessoa. Reservas simultaneas aparecem lado a lado na agenda semanal.

O pedido exige nome e celular/WhatsApp e aparece no painel como **Aguardando contato**. **Confirmar e avisar** atualiza o status e **Cancelar e avisar** tambem remove os bloqueios de horario. Por padrao, essas acoes preparam mensagens para envio manual. Na secao WhatsApp, uma unica opcao permite que o robo envie confirmacoes e cancelamentos automaticamente quando estiver conectado; se estiver indisponivel, o painel prepara o envio manual. Em reservas confirmadas, **Alterar data/horario** permite reagendar a cliente dentro da disponibilidade da profissional, sem conflito com outra reserva; ao salvar, abre uma mensagem pronta com a nova data e horario. **Enviar lembrete** continua disponivel para envio manual, independentemente dos lembretes automaticos.

`settings/availability` pode ser lido publicamente para exibir horarios, mas continua editavel apenas por administradoras. `appointments` guarda dados pessoais e pode ser lido apenas por administradoras ativas e pela conta restrita do robo. `bookingSlots` guarda apenas os intervalos ocupados, sem nome ou telefone, e e consultado para montar os horarios livres.

Na secao **WhatsApp**, a administradora pode guardar seu numero particular,
adicionar horarios de resumo para periodos escolhidos da agenda de hoje ou
amanha e configurar lembretes para clientes em horas ou dias de antecedencia.
Para dias, pode escolher intervalos de 24 horas ou um horario nos dias anteriores.
Cada tipo de envio pode ser ativado separadamente; todos comecam desligados.
Os dados ficam em `settings/reminders`, com acesso a administradoras ativas e
leitura pela conta restrita do robo. O salao usa o horario de Brasilia. Ao voltar
de uma interrupcao, o robo tenta mensagens atrasadas que ainda sejam relevantes,
mas nao envia lembretes de atendimentos ja iniciados.

O formulario informa que o salao pode enviar lembretes pelo WhatsApp, sem exigir
uma selecao da cliente. A administradora pode desativar os lembretes de uma
reserva no painel. Publique as regras atualizadas antes de ativar o robo.

Os envios usam registros em `botDeliveries` para evitar repeticoes. Quando o
resultado for incerto, o painel avisa e nao repete automaticamente. A
administradora deve conferir a conversa no WhatsApp antes de marcar como
conferido ou enviar outra mensagem. O envio pela integracao nao garante entrega.
Confirmacoes e cancelamentos automaticos ficam em `statusNotices`: uma mensagem
na fila ainda nao foi enviada. Se o robo parar, o painel permite preparar o
envio manual cancelando a fila primeiro; quando o resultado for incerto, confira
a conversa antes de enviar novamente. Uma reserva nao pode ser alterada enquanto
seu aviso estiver em processamento.

## Conexao do robo ao painel

O robo consulta a agenda e envia somente os tipos ativados no painel. Esta
versao precisa de validacao real pela proprietaria antes de ser usada em
producao. A conexao e nao oficial e pode sofrer bloqueios.

1. Publique as regras atualizadas de `firestore.rules` no Firebase Console.
2. Em **Authentication > Users**, crie uma conta de e-mail e senha exclusiva
   para o robo. Nao use a conta da administradora e nao envie a senha pelo chat.
3. No Firestore, crie `botOperators/{UID}`, usando o UID dessa conta, com o
   campo booleano `active` igual a `true`. Essa colecao so pode ser alterada
   pelo console; nao adicione essa conta a `admins`.
4. No computador ou servidor do robo, copie `robo-whatsapp/.env.example` para
   `robo-whatsapp/.env.local`. Preencha `BOT_FIREBASE_API_KEY`,
   `BOT_FIREBASE_PROJECT_ID` e `BOT_FIREBASE_AUTH_DOMAIN` com os valores
   correspondentes da configuracao Web do Firebase; preencha `BOT_EMAIL` e
   `BOT_PASSWORD` com a conta exclusiva do robo. Mantenha esse arquivo privado.
5. Com Node.js 22.12 ou superior, execute `npm ci --omit=dev` e depois
   `npm start` na pasta `robo-whatsapp`. Deixe o processo ligado e o relogio
   do computador correto.
6. Entre no painel como administradora. O QR aparece na secao **WhatsApp do
   robo**; escaneie em **Dispositivos conectados**. Nao compartilhe o QR.
   Apos conectar, **Desconectar** solicita ao robo a desvinculacao do aparelho.
7. Configure o numero particular, os textos e os horarios desejados. Marque
   apenas os tipos de envio que pretende usar e salve. O codigo novo do robo
   precisa ser instalado no servidor e o processo reiniciado; publicar apenas
   o site nao atualiza o processo separado.

Atualmente o robo fica no computador local. Ele so funciona com o processo
ligado, internet disponivel e o computador sem suspensao. Depois de reiniciar
o computador, execute `npm start` novamente na pasta `robo-whatsapp`.

Para a atualizacao de confirmacoes e cancelamentos, publique primeiro as regras,
depois o site e reinicie o robo com o codigo atualizado. A opcao comeca desligada;
ative-a somente depois de validar a nova versao. Um robo antigo nao e tratado
como capaz de enviar esses avisos e o painel mantem o envio manual.

Se o robo estiver desligado ou sem comunicacao, o painel informa que esta
offline e nao consegue executar a desvinculacao. Nesse caso, desconecte o
dispositivo pelo proprio WhatsApp. Parar o processo nao desvincula o aparelho;
a sessao local em `robo-whatsapp/.wppconnect` deve permanecer privada.
O QR fica em um documento Firestore restrito a administradoras e ao robo e e
apagado quando o estado muda. Se o processo cair inesperadamente, o ultimo QR
pode permanecer no documento, mas o painel deixa de exibi-lo apos expirar.

## Auditoria de dependencias

Em novembro de 2026, `npm audit --omit=dev` apontou alertas no `@grpc/grpc-js`,
dependencia transitiva do Firebase. Os avisos descrevem problemas ao executar
servidores gRPC: [validacao de certificados](https://github.com/advisories/GHSA-m9gg-hp2v-232j)
e [exposicao de erros](https://github.com/advisories/GHSA-f596-whhp-79r4).
O codigo do site usa o SDK Firebase como cliente e nao foi encontrado servidor
gRPC proprio. Isso nao elimina o alerta da auditoria; acompanhe atualizacoes
compativeis do Firebase e reavalie a exposicao ao mudar a arquitetura. Nao
force uma versao diferente do gRPC sem validar a compatibilidade.
