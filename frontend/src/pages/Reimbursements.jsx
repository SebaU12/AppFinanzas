import { useState, useEffect } from 'react';
import { Users, Calculator, CheckCircle, XCircle, ArrowRight } from 'lucide-react';
import { reimbursementsApi } from '../services/api';
import { getCurrentMonth } from '../utils/formatters';

const fmt = (n) =>
  n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const MONTHS = [
  { value: '01', label: 'Enero' }, { value: '02', label: 'Febrero' },
  { value: '03', label: 'Marzo' }, { value: '04', label: 'Abril' },
  { value: '05', label: 'Mayo' }, { value: '06', label: 'Junio' },
  { value: '07', label: 'Julio' }, { value: '08', label: 'Agosto' },
  { value: '09', label: 'Septiembre' }, { value: '10', label: 'Octubre' },
  { value: '11', label: 'Noviembre' }, { value: '12', label: 'Diciembre' },
];
const YEARS = Array.from({ length: 5 }, (_, i) => String(new Date().getFullYear() - 1 + i));

export default function Reimbursements() {
  const [reimbursements, setReimbursements] = useState([]);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const curM = getCurrentMonth();
  const [tempMonthPart, setTempMonthPart] = useState(curM.slice(5, 7));
  const [tempYearPart, setTempYearPart] = useState(curM.slice(0, 4));
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => { fetchReimbursements(); }, [selectedMonth]);

  const fetchReimbursements = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await reimbursementsApi.getByMonth(selectedMonth);
      if (data) {
        const participantDetails = data.details?.map(detail => ({
          participantId: detail.participant_id,
          participantName: detail.participant?.name || 'Desconocido',
          amountPaid: parseFloat(detail.amount_paid || 0),
          amountReceived: parseFloat(detail.amount_received || 0),
          expectedShare: parseFloat(detail.expected_share || 0),
          balance: parseFloat(detail.balance || 0),
          percentage: parseFloat(detail.percentage || 0)
        })) || [];

        setSummary({
          totalSharedExpenses: parseFloat(data.total_shared_expenses || 0),
          totalSharedIncome: parseFloat(data.total_shared_income || 0),
          participants: participantDetails,
          status: data.finalized ? 'completed' : 'pending',
        });
        setReimbursements(participantDetails);
      } else {
        setSummary(null);
        setReimbursements([]);
      }
    } catch (err) {
      if (err.message?.includes('not found')) {
        setSummary(null);
        setReimbursements([]);
      } else {
        setError(err.message);
        setSummary(null);
        setReimbursements([]);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCalculate = async () => {
    try {
      setLoading(true);
      await reimbursementsApi.calculate(selectedMonth);
      await fetchReimbursements();
    } catch (err) {
      alert('Error al calcular reembolsos: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkPaid = async () => {
    try {
      if (!summary) return;
      await reimbursementsApi.finalize(selectedMonth);
      await fetchReimbursements();
    } catch (err) {
      alert('Error al finalizar el reembolso: ' + err.message);
    }
  };

  const debtor        = summary?.participants.find(p => p.balance < 0);
  const creditor      = summary?.participants.find(p => p.balance > 0);
  const transferAmt   = Math.abs(debtor?.balance || 0);
  const netShared     = summary
    ? summary.totalSharedExpenses - summary.totalSharedIncome
    : 0;

  if (loading) {
    return (
      <div className="p-4 md:p-6 max-w-7xl mx-auto pb-24 md:pb-6 flex items-center justify-center py-20">
        <p className="text-text-secondary">Cargando reembolsos...</p>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto pb-24 md:pb-6">

      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
        <div>
          <h1 className="font-heading font-bold text-2xl text-text">Reembolsos</h1>
          <p className="text-text-secondary text-sm mt-0.5">Liquidación de gastos compartidos</p>
          {error && (
            <div className="mt-2 px-3 py-2 bg-yellow-50 border border-warning rounded-lg text-sm text-warning">
              ⚠️ {error}
            </div>
          )}
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          <div className="flex bg-surface rounded-xl border border-border shadow-sm overflow-hidden">
            <select
              value={tempMonthPart}
              onChange={e => setTempMonthPart(e.target.value)}
              className="px-3 py-2.5 text-sm bg-transparent border-none outline-none text-text"
            >
              {MONTHS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
            <select
              value={tempYearPart}
              onChange={e => setTempYearPart(e.target.value)}
              className="px-2 py-2.5 text-sm bg-transparent border-none outline-none text-text border-l border-border"
            >
              {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
            <button
              className="px-4 py-2.5 bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors border-l border-primary-hover"
              onClick={() => setSelectedMonth(`${tempYearPart}-${tempMonthPart}`)}
            >
              Aplicar
            </button>
          </div>
          <button
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors shadow-sm"
            onClick={handleCalculate}
          >
            <Calculator size={16} />
            Calcular
          </button>
        </div>
      </div>

      {/* ── Empty state ── */}
      {!summary && (
        <div className="bg-surface rounded-xl border border-border shadow-sm flex flex-col items-center justify-center py-20 px-4 text-center">
          <div className="w-14 h-14 rounded-full bg-surface-raised flex items-center justify-center mb-4">
            <Calculator size={28} className="text-text-muted" />
          </div>
          <p className="font-semibold text-text mb-1">Sin reembolsos calculados</p>
          <p className="text-sm text-text-secondary">
            Haz clic en "Calcular" para generar los reembolsos de {selectedMonth}
          </p>
        </div>
      )}

      {/* ── Settlement card — single unified view ── */}
      {summary && (
        <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden">

          {/* Card header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary-subtle flex items-center justify-center flex-shrink-0">
                <Users size={18} className="text-primary" />
              </div>
              <h2 className="font-heading font-semibold text-base text-text">Liquidación mensual</h2>
            </div>
            <div className="flex items-center gap-3">
              <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${
                summary.status === 'completed'
                  ? 'bg-primary-subtle text-primary'
                  : 'bg-amber-50 text-warning border border-amber-200'
              }`}>
                {summary.status === 'completed'
                  ? <><CheckCircle size={11} /> Finalizado</>
                  : 'Pendiente'}
              </span>
              {summary.status === 'pending' && (
                <button
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-medium hover:bg-primary-hover transition-colors"
                  onClick={handleMarkPaid}
                >
                  <CheckCircle size={13} />
                  Finalizar
                </button>
              )}
            </div>
          </div>

          {/* Transfer directive — hero */}
          {debtor && creditor && transferAmt > 0 && (
            <div className="px-5 py-5 bg-primary-subtle border-b border-primary/10">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary/60 mb-2">
                Transferencia pendiente
              </p>
              <div className="flex items-center gap-3 flex-wrap">
                <span className="font-heading font-bold text-xl text-text">{debtor.participantName}</span>
                <ArrowRight size={20} className="text-primary flex-shrink-0" />
                <span className="font-heading font-bold text-3xl tabular-nums text-primary">
                  S/ {fmt(transferAmt)}
                </span>
                <ArrowRight size={20} className="text-primary flex-shrink-0" />
                <span className="font-heading font-bold text-xl text-text">{creditor.participantName}</span>
              </div>
            </div>
          )}
          {summary.status === 'completed' && (
            <div className="px-5 py-4 bg-primary-subtle border-b border-primary/10">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary/60 mb-1">Liquidación completada</p>
              <p className="text-sm text-primary font-medium">Los reembolsos de este mes han sido finalizados.</p>
            </div>
          )}

          {/* Shared totals — compact info strip */}
          <div className="px-5 py-3 bg-surface-raised border-b border-border flex flex-wrap gap-6 items-center">
            <div className="flex items-center gap-2">
              <span className="text-xs text-text-muted">Gastos brutos</span>
              <span className="text-sm font-semibold tabular-nums text-expense">
                S/ {fmt(summary.totalSharedExpenses)}
              </span>
            </div>
            {summary.totalSharedIncome > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-text-muted">− Ingresos compartidos</span>
                <span className="text-sm font-semibold tabular-nums text-income">
                  S/ {fmt(summary.totalSharedIncome)}
                </span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <span className="text-xs text-text-muted">Neto compartido</span>
              <span className="text-sm font-bold tabular-nums text-text">
                S/ {fmt(Math.abs(netShared))}
              </span>
            </div>
          </div>

          {/* Participant table */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 pl-5 pr-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Participante</th>
                  <th className="text-right py-3 px-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Cuota</th>
                  <th className="text-right py-3 px-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Pagó</th>
                  <th className="text-right py-3 px-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Recibió</th>
                  <th className="text-right py-3 px-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Neto</th>
                  <th className="text-right py-3 px-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Saldo</th>
                  <th className="text-center py-3 px-5 text-xs font-semibold text-text-secondary uppercase tracking-wide">Estado</th>
                </tr>
              </thead>
              <tbody>
                {summary.participants.map(p => (
                  <tr key={p.participantId} className="border-b border-border last:border-0 hover:bg-surface-raised transition-colors">
                    <td className="py-4 pl-5 pr-4">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-text">{p.participantName}</span>
                        <span className="text-xs font-medium text-text-secondary bg-surface-raised px-1.5 py-0.5 rounded border border-border">
                          {p.percentage}%
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-4 text-right tabular-nums text-sm text-text-secondary">
                      S/ {fmt(p.expectedShare)}
                    </td>
                    <td className="py-4 px-4 text-right tabular-nums text-sm font-medium text-text">
                      S/ {fmt(p.amountPaid)}
                    </td>
                    <td className={`py-4 px-4 text-right tabular-nums text-sm ${p.amountReceived > 0 ? 'font-medium text-income' : 'text-text-muted'}`}>
                      {p.amountReceived > 0 ? `S/ ${fmt(p.amountReceived)}` : '—'}
                    </td>
                    <td className="py-4 px-4 text-right tabular-nums text-sm text-text">
                      S/ {fmt(p.amountPaid - p.amountReceived)}
                    </td>
                    <td className={`py-4 px-4 text-right tabular-nums text-sm font-bold ${
                      p.balance > 0 ? 'text-income' : p.balance < 0 ? 'text-expense' : 'text-text-muted'
                    }`}>
                      {p.balance > 0 ? '+' : ''}S/ {fmt(p.balance)}
                    </td>
                    <td className="py-4 px-5 text-center">
                      {p.balance > 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-primary-subtle text-primary">
                          <CheckCircle size={11} /> Le deben
                        </span>
                      ) : p.balance < 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-expense-subtle text-expense">
                          <XCircle size={11} /> Debe
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-surface-raised text-text-muted">
                          <CheckCircle size={11} /> En cero
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

        </div>
      )}

    </div>
  );
}
