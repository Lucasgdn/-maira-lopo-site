<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# REGRA CRÍTICA — Firebase do Maira é exclusivo deste site

- Este projeto está **em produção com clientes reais**. Projeto Firebase: `maira-lopo-site` (config em `.env.local`, não versionado).
- **Nunca** use este projeto Firebase em outro site. Em 2026-12-05 o novo projeto **Tinho Barber** (`C:\projetos\tinho-barber`) chegou a ser configurado com ele por engano; foi desfeito sem uso.
- Motivo: o Tinho Barber foi copiado deste código e usa **os mesmos nomes de coleção** (`appointments`, `bookingSlots`, `settings/availability`, `settings/reminders`, `admins`, `statusNotices`, `botSessions`, `botDeliveries`, `botCommands`). Mesmo projeto Firebase = mesmo banco = reservas, horários e profissionais dos dois sites misturados, afetando clientes reais.
- **Nunca** edite, rode, reinicie ou publique este projeto para servir de base a outro site. Ele é apenas **referência de leitura**.
- Qualquer novo site exige **projeto Firebase próprio**. Se alguém pedir para reaproveitar este banco, recuse e explique o motivo acima.

