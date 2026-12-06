"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  collection,
  deleteDoc,
  doc,
  getDocsFromServer,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { firestore } from "../lib/firebase";
import { formatCents, parsePriceToCents } from "../lib/money";

type CashEntry = {
  id: string;
  kind: "in" | "out";
  amount: number;
  date: string;
  description: string;
  appointmentId: string | null;
  status: "active" | "reversed";
};

type AppointmentForCash = {
  id: string;
  status: string;
  price: string;
  service: string;
  customerName: string;
  date: string;
  startTime: string;
};

const fieldClass =
  "mt-1 min-h-11 w-full min-w-0 rounded-lg border border-[#d9c9bc] bg-white px-3 text-[#3e3e3e]";
const buttonClass =
  "min-h-11 rounded-lg border border-[#9a6b55] px-4 py-2 text-sm font-semibold text-[#754a38] hover:bg-[#fff8f2]";
const dangerButtonClass =
  "min-h-11 rounded-lg border border-[#b3261e] px-4 py-2 text-sm font-semibold text-[#b3261e] hover:bg-[#fdf2f2]";

/** Data e hora atuais no fuso de Brasília, no formato AAAA-MM-DD e HH:MM. */
function nowInBrasilia(): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}`,
  };
}

function isCashEntry(value: unknown): value is Omit<CashEntry, "id"> {
  return (
    typeof value === "object" &&
    value !== null &&
    "kind" in value &&
    (value.kind === "in" || value.kind === "out") &&
    "amount" in value &&
    typeof value.amount === "number" &&
    Number.isInteger(value.amount) &&
    "date" in value &&
    typeof value.date === "string" &&
    "description" in value &&
    typeof value.description === "string" &&
    "status" in value &&
    (value.status === "active" || value.status === "reversed") &&
    (!("appointmentId" in value) ||
      value.appointmentId === null ||
      typeof value.appointmentId === "string")
  );
}

function isAppointmentForCash(value: unknown): value is Omit<AppointmentForCash, "id"> {
  return (
    typeof value === "object" &&
    value !== null &&
    "status" in value &&
    typeof value.status === "string" &&
    "price" in value &&
    typeof value.price === "string" &&
    "service" in value &&
    typeof value.service === "string" &&
    "customerName" in value &&
    typeof value.customerName === "string" &&
    "date" in value &&
    typeof value.date === "string" &&
    "startTime" in value &&
    typeof value.startTime === "string"
  );
}

function formatDateBr(value: string): string {
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
}

function monthLabel(value: string): string {
  const [year, month] = value.split("-");
  const names = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const name = names[Number(month) - 1] ?? "";
  return `${name} de ${year}`;
}

export default function FinancePanel() {
  const [entries, setEntries] = useState<CashEntry[]>([]);
  const [appointments, setAppointments] = useState<AppointmentForCash[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [now, setNow] = useState(() => nowInBrasilia());

  const [outDescription, setOutDescription] = useState("");
  const [outAmount, setOutAmount] = useState("");
  const [outDate, setOutDate] = useState(() => nowInBrasilia().date);
  const [warnDate, setWarnDate] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => setNow(nowInBrasilia()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!firestore) return;
    const db = firestore;
    const unsubscribeCash = onSnapshot(
      collection(db, "cashEntries"),
      (snapshot) => {
        const list: CashEntry[] = [];
        for (const item of snapshot.docs) {
          if (item.metadata.hasPendingWrites) continue;
          const value = item.data();
          if (!isCashEntry(value)) {
            setLoadError("Há um lançamento de caixa inválido. Consulte o suporte.");
            return;
          }
          list.push({ id: item.id, ...value });
        }
        setEntries(list);
        setLoading(false);
      },
      (error) => {
        if (error.code === "permission-denied") {
          setLoadError("Acesso negado ao caixa. Confirme se sua conta de administrador está ativa no Firebase.");
        } else {
          setLoadError("Não foi possível carregar o caixa.");
        }
        setLoading(false);
      },
    );
    const unsubscribeAppointments = onSnapshot(
      collection(db, "appointments"),
      (snapshot) => {
        const list: AppointmentForCash[] = [];
        for (const item of snapshot.docs) {
          if (item.metadata.hasPendingWrites) continue;
          const value = item.data();
          if (!isAppointmentForCash(value)) continue;
          list.push({ id: item.id, ...value });
        }
        setAppointments(list);
      },
      () => setLoadError("Não foi possível carregar as reservas."),
    );
    return () => {
      unsubscribeCash();
      unsubscribeAppointments();
    };
  }, []);

  /**
   * Entradas automaticas pendentes: reservas confirmadas cujo horario de inicio
   * ja passou e que ainda nao tem lancamento de caixa.
   */
  const pendingEntries = useMemo(() => {
    const existing = new Set(entries.map((entry) => entry.id));
    const result: { appointment: AppointmentForCash; cents: number }[] = [];
    for (const appointment of appointments) {
      if (appointment.status !== "confirmed") continue;
      const key = `in_${appointment.id}`;
      if (existing.has(key)) continue;
      const startsAt = `${appointment.date} ${appointment.startTime}`;
      if (startsAt >= `${now.date} ${now.time}`) continue;
      const cents = parsePriceToCents(appointment.price);
      if (!cents || cents <= 0) continue;
      result.push({ appointment, cents });
    }
    return result;
  }, [appointments, entries, now]);

  // Registra as entradas pendentes assim que o painel detecta.
  useEffect(() => {
    if (!firestore || pendingEntries.length === 0 || busy) return;
    const db = firestore;
    let cancelled = false;
    async function register() {
      setBusy(true);
      try {
        for (const { appointment, cents } of pendingEntries) {
          if (cancelled) break;
          await setDoc(doc(db, "cashEntries", `in_${appointment.id}`), {
            kind: "in",
            amount: cents,
            date: appointment.date,
            description: `${appointment.service} — ${appointment.customerName}`,
            appointmentId: appointment.id,
            status: "active",
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        if (!cancelled) setError("Não foi possível registrar uma entrada no caixa. Use o botão Atualizar.");
      } finally {
        if (!cancelled) setBusy(false);
      }
    }
    void register();
    return () => {
      cancelled = true;
    };
  }, [pendingEntries, busy]);

  /** Le do servidor, sem cache, e registra as entradas novas do momento. */
  async function handleRefresh() {
    if (!firestore) return;
    setError("");
    setMessage("");
    setSyncing(true);
    try {
      setNow(nowInBrasilia());
      const [cashSnapshot, appointmentSnapshot] = await Promise.all([
        getDocsFromServer(collection(firestore, "cashEntries")),
        getDocsFromServer(collection(firestore, "appointments")),
      ]);

      const cashList: CashEntry[] = [];
      for (const item of cashSnapshot.docs) {
        const value = item.data();
        if (!isCashEntry(value)) continue;
        cashList.push({ id: item.id, ...value });
      }
      setEntries(cashList);

      const existing = new Set(cashList.map((entry) => entry.id));
      const current = nowInBrasilia();
      let added = 0;
      for (const item of appointmentSnapshot.docs) {
        const value = item.data();
        if (!isAppointmentForCash(value)) continue;
        if (value.status !== "confirmed") continue;
        const key = `in_${item.id}`;
        if (existing.has(key)) continue;
        if (`${value.date} ${value.startTime}` >= `${current.date} ${current.time}`) continue;
        const cents = parsePriceToCents(value.price);
        if (!cents || cents <= 0) continue;
        await setDoc(doc(firestore, "cashEntries", key), {
          kind: "in",
          amount: cents,
          date: value.date,
          description: `${value.service} — ${value.customerName}`,
          appointmentId: item.id,
          status: "active",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        added += 1;
      }

      setMessage(added > 0 ? `Caixa atualizado. ${added} nova(s) entrada(s) registrada(s).` : "Caixa atualizado. Nenhuma entrada nova.");
    } catch (refreshError) {
      const code = typeof refreshError === "object" && refreshError !== null && "code" in refreshError ? String(refreshError.code) : "";
      setError(
        code === "permission-denied"
          ? "Acesso negado ao caixa. Confirme se sua conta de administrador está ativa no Firebase."
          : "Não foi possível atualizar o caixa agora.",
      );
    } finally {
      setSyncing(false);
    }
  }

  const active = entries.filter((entry) => entry.status === "active");

  const summary = useMemo(() => {
    const today = active.filter((entry) => entry.date === now.date);
    const month = active.filter((entry) => entry.date.slice(0, 7) === now.date.slice(0, 7));

    const sum = (list: CashEntry[], kind: "in" | "out") =>
      list.filter((entry) => entry.kind === kind).reduce((total, entry) => total + entry.amount, 0);

    const balance = (list: CashEntry[]) => sum(list, "in") - sum(list, "out");

    return {
      today: { in: sum(today, "in"), out: sum(today, "out"), balance: balance(today) },
      month: { in: sum(month, "in"), out: sum(month, "out"), balance: balance(month) },
      all: { in: sum(active, "in"), out: sum(active, "out"), balance: balance(active) },
    };
  }, [active, now]);

  const history = useMemo(
    () => [...entries].sort((a, b) => (a.date === b.date ? b.id.localeCompare(a.id) : b.date.localeCompare(a.date))),
    [entries],
  );

  async function handleAddOut(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!firestore) return;

    const description = outDescription.trim();
    if (description.length < 2) {
      setError("Descreva a saída com pelo menos 2 letras.");
      return;
    }
    const cents = parsePriceToCents(outAmount);
    if (!cents || cents <= 0) {
      setError("Informe um valor maior que zero.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(outDate)) {
      setError("Informe uma data válida.");
      return;
    }

    setBusy(true);
    try {
      const reference = `out_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      await setDoc(doc(firestore, "cashEntries", reference), {
        kind: "out",
        amount: cents,
        date: outDate,
        description: description.slice(0, 200),
        appointmentId: null,
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setOutDescription("");
      setOutAmount("");
      setOutDate(nowInBrasilia().date);
      setMessage("Saída registrada.");
    } catch {
      setError("Não foi possível registrar a saída.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReverse(entry: CashEntry) {
    if (!firestore) return;
    setError("");
    setMessage("");
    const label = entry.kind === "in" ? "estornar esta entrada do caixa" : "cancelar esta saída";
    if (!window.confirm(`Confirmar: ${label}? O lançamento fica no histórico, mas deixa de contar no saldo.`)) return;
    setBusy(true);
    try {
      await updateDoc(doc(firestore, "cashEntries", entry.id), {
        status: "reversed",
        updatedAt: serverTimestamp(),
      });
      setMessage("Lançamento estornado.");
    } catch {
      setError("Não foi possível estornar o lançamento.");
    } finally {
      setBusy(false);
    }
  }

  async function handleClear() {
    if (!firestore) return;
    const typed = window.prompt(
      'Isto apaga TODOS os lançamentos do caixa (entradas e saídas). Reservas, agenda e profissionais não são afetados.\n\nDigite ZERAR para confirmar:',
    );
    if (typed?.trim().toUpperCase() !== "ZERAR") {
      setMessage("Nada foi apagado.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      for (const entry of entries) {
        await deleteDoc(doc(firestore, "cashEntries", entry.id));
      }
      setMessage("Caixa zerado.");
    } catch {
      setError("Não foi possível apagar todos os lançamentos. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  if (loadError) {
    return (
      <div className="rounded-2xl border border-[#e8ddd4] bg-white p-6">
        <h1 className="text-2xl font-bold text-[#493a33]">Financeiro</h1>
        <p className="mt-3 text-sm text-[#b3261e]">{loadError}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#493a33]">Financeiro</h1>
          <p className="mt-1 text-sm text-[#6b625b]">
            Entradas automáticas das reservas confirmadas após o horário e saídas manuais.
          </p>
        </div>
        <button
          className={buttonClass}
          disabled={syncing}
          onClick={handleRefresh}
          title="Lê os dados mais recentes do servidor e registra as entradas que faltam."
          type="button"
        >
          {syncing ? "Atualizando…" : "↻ Atualizar"}
        </button>
      </div>

      {loading && <p className="text-sm text-[#6b625b]">Carregando o caixa…</p>}

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { title: "Hoje", data: summary.today },
          { title: monthLabel(now.date), data: summary.month },
          { title: "Total no período", data: summary.all },
        ].map((card) => (
          <div className="rounded-2xl border border-[#e8ddd4] bg-white p-4" key={card.title}>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#a29489]">{card.title}</p>
            <p className="mt-2 text-2xl font-bold text-[#493a33]">{formatCents(card.data.balance)}</p>
            <p className="mt-1 text-xs text-[#6b625b]">
              Entradas {formatCents(card.data.in)} · Saídas {formatCents(card.data.out)}
            </p>
          </div>
        ))}
      </div>

      {(message || error) && (
        <p className={`text-sm ${error ? "text-[#b3261e]" : "text-[#2f6b3f]"}`}>{error || message}</p>
      )}

      <form className="rounded-2xl border border-[#e8ddd4] bg-white p-4" onSubmit={handleAddOut}>
        <h2 className="text-lg font-semibold text-[#493a33]">Registrar saída</h2>
        <p className="mt-1 text-sm text-[#6b625b]">Ex.: compra de material, produto, repasse de despesa.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="text-sm font-medium text-[#493a33] sm:col-span-2">
            Descrição
            <input
              className={fieldClass}
              maxLength={200}
              onChange={(event) => setOutDescription(event.target.value)}
              placeholder="Ex.: Compra de lâminas"
              type="text"
              value={outDescription}
            />
          </label>
          <label className="text-sm font-medium text-[#493a33]">
            Valor (R$)
            <input
              className={fieldClass}
              inputMode="decimal"
              onChange={(event) => setOutAmount(event.target.value)}
              placeholder="50,00"
              type="text"
              value={outAmount}
            />
          </label>
          <label className="text-sm font-medium text-[#493a33]">
            Data
            <input
              className={fieldClass}
              onChange={(event) => {
                setOutDate(event.target.value);
                setWarnDate(
                  event.target.value > nowInBrasilia().date ? "A data está no futuro. Confirme se é isso mesmo." : "",
                );
              }}
              type="date"
              value={outDate}
            />
          </label>
        </div>
        {warnDate && <p className="mt-2 text-sm text-[#b26a00]">{warnDate}</p>}
        <button className={`mt-4 ${buttonClass}`} disabled={busy} type="submit">
          {busy ? "Salvando…" : "Registrar saída"}
        </button>
      </form>

      <div className="rounded-2xl border border-[#e8ddd4] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[#493a33]">Histórico</h2>
          <button
            className={dangerButtonClass}
            disabled={busy || entries.length === 0}
            onClick={handleClear}
            title="Disponível apenas na fase de testes. Remover antes de divulgar ao público."
            type="button"
          >
            Zerar caixa (teste)
          </button>
        </div>
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-[#6b625b]">Nenhum lançamento ainda.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#eee5dd] text-xs uppercase tracking-wider text-[#a29489]">
                  <th className="py-2 pr-3">Data</th>
                  <th className="py-2 pr-3">Descrição</th>
                  <th className="py-2 pr-3">Tipo</th>
                  <th className="py-2 pr-3 text-right">Valor</th>
                  <th className="py-2">Ação</th>
                </tr>
              </thead>
              <tbody>
                {history.map((entry) => {
                  const reversed = entry.status === "reversed";
                  return (
                    <tr className={`border-b border-[#f6f0ea] ${reversed ? "text-[#a29489] line-through" : ""}`} key={entry.id}>
                      <td className="py-2 pr-3 whitespace-nowrap">{formatDateBr(entry.date)}</td>
                      <td className="py-2 pr-3">{entry.description}</td>
                      <td className="py-2 pr-3">{entry.kind === "in" ? "Entrada" : "Saída"}</td>
                      <td
                        className={`py-2 pr-3 text-right font-semibold ${
                          entry.kind === "in" ? "text-[#2f6b3f]" : "text-[#b3261e]"
                        }`}
                      >
                        {entry.kind === "in" ? "+" : "-"}
                        {formatCents(entry.amount)}
                      </td>
                      <td className="py-2">
                        {!reversed && (
                          <button
                            className="text-xs font-semibold text-[#754a38] underline"
                            disabled={busy}
                            onClick={() => handleReverse(entry)}
                            type="button"
                          >
                            {entry.kind === "in" ? "Estornar" : "Cancelar"}
                          </button>
                        )}
                        {reversed && <span className="text-xs">estornado</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
