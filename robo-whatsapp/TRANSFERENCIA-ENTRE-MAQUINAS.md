# Transferir o robo do WhatsApp para outra maquina

Este runbook foi escrito para a IA que vai preparar a maquina de destino. Siga
as etapas na ordem e nao inicie o robo na maquina nova enquanto a instancia
antiga ainda estiver ativa. O robo verifica no Firestore se outra instancia
parece ativa, mas essa verificacao nao substitui a parada da instancia antiga.

## Limites que a IA deve respeitar

- Nao exiba, registre, envie pelo chat ou inclua no Git valores de
  `robo-whatsapp/.env.local`.
- Nao publique nem compartilhe `robo-whatsapp/.wppconnect`: ela contem o perfil
  autenticado do WhatsApp.
- Nao altere regras do Firebase, a conta do robo ou configuracoes de envio sem
  necessidade e autorizacao.
- Nao crie agendamentos de teste nem envie mensagens de teste. Ao conectar, o
  robo pode processar avisos pendentes conforme as automacoes habilitadas no
  painel.
- Nao mate processos pelo nome. Identifique o processo pelo caminho e comando
  deste robo e confirme que e a instancia que sera transferida.
- Se faltarem credenciais, acesso a maquina antiga ou leitura do QR, pare no
  ponto indicado e solicite somente a acao que a pessoa precisa fazer. Nunca
  peca para colar senhas no chat.

## 1. Preparar a maquina de destino

1. Use o repositorio atualizado `Lucasgdn/-maira-lopo-site`, ou obtenha uma
   copia privada e confiavel do projeto. Preserve qualquer alteracao local
   existente; nao descarte mudancas do usuario.
2. Verifique que Node.js e `npm` estao instalados. O robo requer Node.js
   `22.12.0` ou superior.
3. Na raiz do projeto, confira se `robo-whatsapp/.env.local` existe. Se nao
   existir, crie-o a partir de `robo-whatsapp/.env.example` e preencha os cinco
   valores abaixo usando uma transferencia privada ou um gerenciador de
   segredos:
   - `BOT_FIREBASE_API_KEY`
   - `BOT_FIREBASE_PROJECT_ID`
   - `BOT_FIREBASE_AUTH_DOMAIN`
   - `BOT_EMAIL`
   - `BOT_PASSWORD`
4. Use a conta Firebase exclusiva do robo, autorizada em
   `botOperators/{UID}`. Nao use a conta administradora nem conceda ao robo
   permissao de administrador. Se a conta ou os valores nao estiverem
   disponiveis localmente, pare e solicite que a pessoa os configure de forma
   privada.
5. Abra PowerShell na raiz do repositorio e instale as dependencias:

   ```powershell
   Set-Location .\robo-whatsapp
   npm ci --omit=dev
   npm run check
   ```

Nao copie `node_modules` da maquina antiga. O `npm ci` instala as dependencias
previstas pelo lockfile na maquina de destino.

## 2. Escolher como transferir a sessao do WhatsApp

### Opcao recomendada: parear novamente com QR

Nao copie `.wppconnect`. Depois que a instancia antiga estiver parada, inicie o
robo na maquina nova e a administradora escaneia o QR em **Dispositivos
conectados** no WhatsApp. Isso cria uma nova sessao vinculada. Depois de
confirmar que a nova instancia conectou, a pessoa pode remover o dispositivo
antigo na lista de dispositivos conectados do WhatsApp.

### Opcao alternativa: tentar preservar a sessao existente

Com o robo antigo completamente parado, copie `robo-whatsapp/.wppconnect` por
um meio privado e seguro para o mesmo caminho relativo na maquina nova. Copie a
pasta inteira, sem a abrir nem alterar os seus arquivos. Mantenha uma copia
segura na origem ate confirmar a conexao no destino. Nunca coloque essa pasta
no Git, em armazenamento publico ou em anexos de conversa.

O conteudo e o perfil local do navegador usado pelo WPPConnect; a copia pode
nao ser utilizavel em outra maquina ou sistema. Se nao autenticar, mantenha o
robo antigo parado e use o pareamento por QR. Nao rode os dois perfis ao mesmo
tempo.

## 3. Parar a instancia antiga

Antes de iniciar o destino, confirme que o robo antigo parou de atualizar o
estado no painel.

- Se o terminal que executa `npm start` estiver disponivel, prefira interromper
  por `Ctrl+C` e aguarde o encerramento.
- Se o painel administrativo estiver acessivel e o robo conectado, **Desconectar**
  desvincula a sessao do WhatsApp. Use essa opcao somente se a pessoa quiser
  parear novamente; parar o processo por si so nao desvincula o aparelho.
- Se nenhuma opcao de encerramento controlado estiver disponivel, localize
  primeiro o PID exato do robo no PowerShell:

  ```powershell
  Get-CimInstance Win32_Process |
    Where-Object {
      $_.Name -eq 'node.exe' -and
      $_.CommandLine -match '--env-file=\.env\.local index\.mjs'
    } |
    Select-Object ProcessId, CommandLine
  ```

  Nao encerre o processo se o comando/caminho nao identificar claramente este
  robo. Se for necessario interrompe-lo pelo PID, use `Stop-Process -Id <PID>`
  substituindo `<PID>` pelo numero confirmado; depois aguarde pelo menos 60
  segundos e confira o painel antes de iniciar a nova instancia. A interrupcao
  forcada pode deixar o ultimo estado ativo ate o heartbeat expirar.

Se a instancia antiga ainda estiver ativa, nao tente contornar o bloqueio do
Firestore nem inicie outra. Resolva o encerramento primeiro.

## 4. Iniciar e validar na maquina nova

1. Antes de iniciar, informe a administradora que automacoes habilitadas e
   avisos pendentes podem resultar em mensagens reais. Se ela nao autorizar
   esses envios, nao inicie o robo.
2. Na pasta `robo-whatsapp`, execute:

   ```powershell
   npm start
   ```

3. Mantenha o terminal e a maquina ligados, com internet e sem suspensao.
   `autoClose: 0` mantem o navegador aguardando e o QR e atualizado pelo
   WPPConnect ate o pareamento.
4. Se o painel mostrar o QR, solicite que a pessoa o escaneie em **WhatsApp >
   Dispositivos conectados**. A IA nao deve afirmar que esta conectado antes de
   ver o estado **Conectado** no painel ou a confirmacao equivalente nos logs.
5. Se o estado indicar que outro robo ainda esta ativo, nao tente iniciar
   repetidamente. Confira a instancia antiga; se ela foi parada de forma
   forcada, aguarde o prazo de heartbeat indicado acima e tente uma vez.
6. Depois de confirmar **Conectado**, informe a pessoa que a migracao terminou
   e que a instancia antiga deve permanecer desligada. Nao apague credenciais
   nem a sessao antiga sem autorizacao.

## 5. Inicio automatico apos reinicio do computador

Este projeto inicia o robo com `npm start`; nao instala por si so um servico do
Windows nem garante inicio automatico depois de reiniciar. Se a pessoa pedir
inicio automatico, trate isso como uma configuracao separada: explique o metodo
escolhido, nao armazene a senha do robo em um script e valide que apenas uma
instancia pode iniciar.

## Referencias do projeto

- [Configuracao do Firebase e do robo](../FIREBASE-SETUP.md)
- [Exemplo de variaveis do robo](./.env.example)
- O robo usa a pasta `.wppconnect` e o nome de sessao `esmalteria`.
