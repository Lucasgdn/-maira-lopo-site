# Financeiro — caixa da barbearia (especificação)

**Status:** especificado em 2026-12-06, aprovado pela proprietária. Implementação: primeiro no Tinho Barber, depois no Maira.

## Escopo desta versão (piloto)

Uma aba **Financeiro** no painel administrativo que mostra o caixa da barbearia:

1. **Entrada automática** — quando uma reserva **confirmada** passa do horário do atendimento e **não foi cancelada**, o valor do serviço entra no caixa.
2. **Saída manual** — a proprietária lança gastos (ex.: compra de material) com descrição, valor e data.
3. **Resumo e histórico** — total de entradas, total de saídas, saldo, e a lista de lançamentos.
4. **Estorno** — reserva confirmada em que o cliente não compareceu precisa poder ter o lançamento cancelado, senão o caixa fica com dinheiro que não existe.
5. **Botão de zerar** — limpa os lançamentos do período de teste, com confirmação dupla (digitar `ZERAR`).
6. **Botão Atualizar** — lê direto do servidor (sem cache), sincroniza o relógio e registra na hora as entradas que já venceram. Serve para não depender de recarregar a página.

## Fora de escopo (decisão da proprietária)

- **Comissão e repasse de profissional: não implementar.** O profissional é o próprio dono; o valor é 100% dele. Se um dia precisar, é uma nova versão e deve ser pedida explicitamente.
- Meios de pagamento por lançamento (Pix/cartão/taxa de máquina) ficam para depois.
- Despesas fixas (aluguel, luz) ficam para depois.
- Fechamento de caixa por período, relatório fiscal e exportação: depois.

## Regras técnicas decididas

- **Sem Cloud Function.** O plano Firebase é Spark (gratuito) e não tem Functions. As entradas são **calculadas quando o painel abre** (ao carregar a lista de reservas). Se ninguém abrir por dias, entram de uma vez ao abrir — resultado idêntico, sem custo.
- **Reagendamento:** vale a data atual da reserva. Se mudou de terça para quinta, a entrada aparece na quinta.
- **Hora de corte:** a reserva entra quando `data + hora de início` já passou do horário atual (fuso de Brasília).
- **Só entra reserva com `status` confirmado** (`confirmed`). Reserva pendente, cancelada ou com estorno não conta.
- **Idempotência:** uma reserva nunca pode gerar entrada duas vezes, mesmo que o painel abra várias vezes. Usar o ID da reserva como chave.
- **Saída manual:** descrição obrigatória, valor maior que zero, data escolhida pela proprietária (padrão: hoje).
- **Zerar:** apaga apenas os lançamentos de caixa. Não apaga reservas, agenda, profissionais nem configurações. Exige digitar `ZERAR`.
- **Permissões:** apenas administradores ativos leem e escrevem. As regras do Firestore precisam cobrir a nova coleção.

## Modelo de dados proposto

Coleção `cashEntries`, um documento por lançamento:

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `kind` | string | `"in"` (entrada de reserva) ou `"out"` (saída manual) |
| `amount` | number | Valor em centavos (inteiro, evita erro de ponto flutuante) |
| `date` | string | `AAAA-MM-DD` — dia do lançamento |
| `description` | string | Ex.: `"Corte — João"` ou `"Compra de lâminas"` |
| `appointmentId` | string \| null | ID da reserva, quando `kind = "in"` |
| `status` | string | `"active"` ou `"reversed"` (estornado) |
| `createdAt` | timestamp | Criação |
| `updatedAt` | timestamp | Última alteração |

Chave da entrada automática: `in_{appointmentId}` — impede duplicidade por construção.

## Valores em centavos

O preço das reservas está salvo como texto (`"R$ 50,00"`). Na implementação, converter com uma função única e testada (`app/lib/money.ts`), usada pelo site e pelas regras. Nunca usar `parseFloat` espalhado pelo código.

## Plano de entrega

1. `app/lib/money.ts` + testes (conversão de texto para centavos e formatação).
2. Coleção `cashEntries` nas regras do Firestore.
3. Tela `app/admin/finance-panel.tsx` + entrada no menu (`admin-navigation.tsx`, `admin-help.tsx`).
4. Verificação: lint, build, tsc e testes.
5. Teste da proprietária no Tinho.
6. **Só depois**, portar a mesma implementação para o Maira.

## O que pode dar errado (e como tratamos)

- **Cliente confirma e não aparece** → botão **Estornar** no lançamento.
- **Reserva confirmada depois do horário** (confirmação tardia) → entra no caixa assim que o painel abrir, no dia da reserva.
- **Preço alterado depois** → o valor é lido da reserva no momento em que entra no caixa; alterações posteriores no preço do serviço não mudam lançamentos antigos.
- **Erro de digitação em saída manual** → permitir excluir/estornar a saída, com confirmação.

## Antes de divulgar ao público (lembrete obrigatório)

O botão **Zerar caixa (teste)** existe só para a fase piloto. Antes de divulgar o site, **remover o botão e a função `handleClear`** de `app/admin/finance-panel.tsx`. O botão é visível para qualquer administrador e apaga o histórico inteiro.

- [ ] Remover botão e função de zerar antes da divulgação.
- [ ] Publicar as regras atualizadas (`firebase deploy --only firestore:rules`) antes de usar o caixa em produção.

## Verificação executada

- `app/lib/money.test.mjs` — 5 testes de conversão de dinheiro, passando.
- `robo-whatsapp/cash-rules.test.mjs` — regras do caixa no emulador: administrador ativo grava, entrada exige reserva, valor inválido/negativo/fracionário bloqueado, data inválida bloqueada, campos extras bloqueados, estorno não altera valor, visitante e administrador inativo bloqueados.
- `robo-whatsapp/rules.test.mjs` — testes existentes do robô continuam passando.
- `npm run lint` (0 erros), `npx tsc --noEmit` e `npm run build` ok.
- Requisito novo no computador: **Java 21** (Temurin) para o emulador do Firebase. Instalado em 2026-12-06.
