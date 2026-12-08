import { useState, useEffect } from 'react';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { TrendingUp, TrendingDown, DollarSign, CreditCard, Wallet, AlertTriangle } from 'lucide-react';
import { transactionsApi, reimbursementsApi, participantsApi, cashFlowApi, debitCardsApi } from '../services/api';
import { getCurrentMonth, formatCurrency } from '../utils/formatters';
import { getChartColors } from '../utils/chartTheme';

const PIE_COLORS = ['#16A34A', '#0EA5E9', '#D97706', '#8B5CF6', '#EC4899'];
const MONTH_NAMES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export default function Dashboard() {
  const [stats, setStats] = useState({
    totalIncome: 0,
    totalExpenses: 0,
    balance: 0,
    pendingReimbursements: 0,
    availableCash: 0,
    pendingCreditPayments: 0
  });
  const [monthlyData, setMonthlyData] = useState([]);
  const [categoryData, setCategoryData] = useState([]);
  const [trendPeriod, setTrendPeriod] = useState('monthly');
  const [trendData, setTrendData] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [selectedParticipant, setSelectedParticipant] = useState('all');
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const _curM = getCurrentMonth();
  const [tempMonthPart, setTempMonthPart] = useState(_curM.slice(5, 7));
  const [tempYearPart, setTempYearPart] = useState(_curM.slice(0, 4));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => { fetchParticipants(); }, []);
  useEffect(() => { fetchDashboardData(); }, [selectedParticipant, selectedMonth]);
  useEffect(() => { fetchTrendData(); }, [selectedParticipant, selectedMonth, trendPeriod]);

  const fetchTrendData = async () => {
    const [year, month] = selectedMonth.split('-').map(Number);
    let months = [];
    if (trendPeriod === 'annual') {
      for (let m = 1; m <= 12; m++) months.push(`${year}-${String(m).padStart(2, '0')}`);
    } else if (trendPeriod === 'ytd') {
      for (let m = 1; m <= month; m++) months.push(`${year}-${String(m).padStart(2, '0')}`);
    } else {
      months = [selectedMonth];
    }
    try {
      const results = await Promise.all(months.map(m => transactionsApi.getByMonth(m).catch(() => [])));
      if (trendPeriod === 'monthly') {
        const txs = selectedParticipant === 'all'
          ? results[0]
          : results[0].filter(t => t.participant?.name === selectedParticipant);
        const weeks = [
          { label: 'Sem 1', min: 1, max: 7 },
          { label: 'Sem 2', min: 8, max: 14 },
          { label: 'Sem 3', min: 15, max: 21 },
          { label: 'Sem 4', min: 22, max: 31 },
        ];
        setTrendData(weeks.map(({ label, min, max }) => {
          const weekTxs = txs.filter(t => {
            const day = new Date(t.date + 'T00:00:00').getDate();
            return day >= min && day <= max;
          });
          const income = weekTxs.filter(t => t.category?.type === 'income').reduce((s, t) => s + parseFloat(t.amount), 0);
          const expenses = weekTxs.filter(t => t.category?.type === 'expense').reduce((s, t) => s + parseFloat(t.amount), 0);
          return { month: label, income, expenses };
        }));
      } else {
        setTrendData(months.map((m, i) => {
          const txs = selectedParticipant === 'all'
            ? results[i]
            : results[i].filter(t => t.participant?.name === selectedParticipant);
          const mo = parseInt(m.split('-')[1], 10);
          const income = txs.filter(t => t.category?.type === 'income').reduce((s, t) => s + parseFloat(t.amount), 0);
          const expenses = txs.filter(t => t.category?.type === 'expense').reduce((s, t) => s + parseFloat(t.amount), 0);
          return { month: MONTH_NAMES[mo - 1], income, expenses };
        }));
      }
    } catch (err) {
      console.error('Error fetching trend data:', err);
    }
  };

  const fetchParticipants = async () => {
    try {
      const data = await participantsApi.getAll();
      setParticipants(data);
    } catch (err) {
      console.error('Error fetching participants:', err);
    }
  };

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);
      const allTransactions = await transactionsApi.getByMonth(selectedMonth);
      const transactions = selectedParticipant === 'all'
        ? allTransactions
        : allTransactions.filter(t => t.participant?.name === selectedParticipant);

      const income = transactions.filter(t => t.category?.type === 'income').reduce((s, t) => s + parseFloat(t.amount), 0);
      const expenses = transactions.filter(t => t.category?.type === 'expense').reduce((s, t) => s + parseFloat(t.amount), 0);

      let pendingReimbursement = 0;
      try {
        const reimbursement = await reimbursementsApi.getByMonth(selectedMonth);
        if (selectedParticipant === 'all') {
          pendingReimbursement = reimbursement.details?.reduce((s, d) => s + Math.abs(parseFloat(d.balance || 0)), 0) / 2 || 0;
        } else {
          const detail = reimbursement.details?.find(d => d.participant?.name === selectedParticipant);
          pendingReimbursement = parseFloat(detail?.balance || 0);
        }
      } catch { /* no reimbursement data */ }

      let availableCash = 0;
      try {
        const debitCards = await debitCardsApi.getAll();
        availableCash = selectedParticipant === 'all'
          ? debitCards.reduce((s, c) => s + parseFloat(c.current_balance || 0), 0)
          : debitCards.filter(c => c.participant?.name === selectedParticipant).reduce((s, c) => s + parseFloat(c.current_balance || 0), 0);
      } catch { /* no debit data */ }

      let pendingCreditPayments = 0;
      try {
        const cashFlowData = await cashFlowApi.getSummary(selectedMonth);
        pendingCreditPayments = cashFlowData.pending_credit_payments || 0;
      } catch { /* no cash flow data */ }

      setStats({ totalIncome: income, totalExpenses: expenses, balance: income - expenses, pendingReimbursements: pendingReimbursement, availableCash, pendingCreditPayments });

      const categoryMap = {};
      transactions.filter(t => t.category?.type === 'expense').forEach(t => {
        const name = t.category?.name || 'Otros';
        categoryMap[name] = (categoryMap[name] || 0) + parseFloat(t.amount);
      });
      setCategoryData(Object.entries(categoryMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 5));
      setMonthlyData([{ month: 'Actual', income, expenses }]);
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      setError(err.message);
      setStats({ totalIncome: 5000, totalExpenses: 3200, balance: 1800, pendingReimbursements: 450, availableCash: 1200, pendingCreditPayments: 600 });
      setMonthlyData([{ month: 'Ene', income: 4500, expenses: 3200 }, { month: 'Feb', income: 4800, expenses: 3500 }, { month: 'Mar', income: 5000, expenses: 3200 }]);
      setCategoryData([{ name: 'Alimentación', value: 800 }, { name: 'Transporte', value: 400 }, { name: 'Vivienda', value: 1200 }]);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-text-secondary text-base">Cargando panel...</p>
      </div>
    );
  }

  const C = getChartColors();

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto pb-24 md:pb-6">

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold font-heading text-text">Dashboard</h1>
          <p className="text-text-secondary text-sm mt-0.5">Resumen financiero</p>
        </div>
        {error && (
          <div className="flex items-center gap-2 px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-md text-sm text-warning">
            <AlertTriangle size={16} />
            Usando datos de ejemplo
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="bg-surface rounded-xl border border-border p-4 mb-6 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="month-filter" className="block text-sm font-medium text-text-secondary mb-1.5">
              Mes
            </label>
            <div className="flex gap-2">
              <div className="flex flex-1 bg-surface rounded-xl border border-border shadow-sm overflow-hidden">
                <select
                  value={tempMonthPart}
                  onChange={e => setTempMonthPart(e.target.value)}
                  className="flex-1 px-3 py-2.5 text-sm bg-transparent border-none outline-none text-text"
                >
                  {[
                    { value: '01', label: 'Enero' }, { value: '02', label: 'Febrero' },
                    { value: '03', label: 'Marzo' }, { value: '04', label: 'Abril' },
                    { value: '05', label: 'Mayo' }, { value: '06', label: 'Junio' },
                    { value: '07', label: 'Julio' }, { value: '08', label: 'Agosto' },
                    { value: '09', label: 'Septiembre' }, { value: '10', label: 'Octubre' },
                    { value: '11', label: 'Noviembre' }, { value: '12', label: 'Diciembre' },
                  ].map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
                <select
                  value={tempYearPart}
                  onChange={e => setTempYearPart(e.target.value)}
                  className="px-2 py-2.5 text-sm bg-transparent border-none outline-none text-text border-l border-border"
                >
                  {Array.from({ length: 5 }, (_, i) => String(new Date().getFullYear() - 1 + i)).map(y =>
                    <option key={y} value={y}>{y}</option>
                  )}
                </select>
              </div>
              <button
                className="btn btn-primary"
                onClick={() => setSelectedMonth(`${tempYearPart}-${tempMonthPart}`)}
              >
                Aplicar
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="participant-filter" className="block text-sm font-medium text-text-secondary mb-1.5">
              Participante
            </label>
            <select
              id="participant-filter"
              className="input"
              value={selectedParticipant}
              onChange={e => setSelectedParticipant(e.target.value)}
            >
              <option value="all">Todos los participantes</option>
              {participants.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">

        <StatCard
          label="Ingresos del mes"
          value={`S/ ${stats.totalIncome.toLocaleString()}`}
          icon={<TrendingUp size={20} />}
          iconBg="bg-primary-subtle"
          iconColor="text-primary"
          valueColor="text-income"
        />

        <StatCard
          label="Gastos del mes"
          value={`S/ ${stats.totalExpenses.toLocaleString()}`}
          sub="Lo que consumiste"
          icon={<TrendingDown size={20} />}
          iconBg="bg-expense-subtle"
          iconColor="text-expense"
          valueColor="text-expense"
        />

        <StatCard
          label="Efectivo disponible"
          value={`S/ ${stats.availableCash.toLocaleString()}`}
          sub="Saldo en débito"
          icon={<Wallet size={20} />}
          iconBg="bg-sky-50"
          iconColor="text-accent"
        />

        <StatCard
          label="Saldo del mes"
          value={`S/ ${stats.balance.toLocaleString()}`}
          icon={<DollarSign size={20} />}
          iconBg={stats.balance >= 0 ? 'bg-primary-subtle' : 'bg-expense-subtle'}
          iconColor={stats.balance >= 0 ? 'text-primary' : 'text-expense'}
          valueColor={stats.balance >= 0 ? 'text-income' : 'text-expense'}
        />

        <StatCard
          label={
            selectedParticipant === 'all'
              ? 'Reembolsos pendientes'
              : stats.pendingReimbursements >= 0 ? 'Te deben' : 'Debes'
          }
          value={`${stats.pendingReimbursements >= 0 ? '+' : ''}S/ ${Math.abs(stats.pendingReimbursements).toLocaleString()}`}
          icon={<CreditCard size={20} />}
          iconBg="bg-primary-subtle"
          iconColor="text-primary"
          valueColor={stats.pendingReimbursements >= 0 ? 'text-income' : 'text-expense'}
        />

        <StatCard
          label="Pagos de crédito"
          value={`S/ ${stats.pendingCreditPayments.toLocaleString()}`}
          sub="Cuotas del mes"
          icon={<CreditCard size={20} />}
          iconBg="bg-amber-50"
          iconColor="text-warning"
        />

      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mb-4">
        <div className="bg-surface rounded-xl border border-border p-5 shadow-sm">
          <h3 className="text-base font-semibold text-text mb-4">Ingresos vs Gastos</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke={C.grid} />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: C.axisFill }} />
              <YAxis tick={{ fontSize: 12, fill: C.axisFill }} />
              <Tooltip formatter={v => `S/ ${v.toLocaleString()}`} contentStyle={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: '0.5rem', fontSize: '0.875rem' }} />
              <Legend />
              <Bar dataKey="income" name="Ingresos" fill={C.primary} radius={[4, 4, 0, 0]} />
              <Bar dataKey="expenses" name="Gastos" fill={C.expense} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-surface rounded-xl border border-border p-5 shadow-sm">
          <h3 className="text-base font-semibold text-text mb-4">Gastos por categoría</h3>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={categoryData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={90}
                dataKey="value"
              >
                {categoryData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={v => `S/ ${v.toLocaleString()}`} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Trend chart */}
      <div className="bg-surface rounded-xl border border-border p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-text">Tendencia de gasto</h3>
          <div className="flex gap-1.5">
            {[
              { key: 'monthly', label: 'Mensual' },
              { key: 'ytd',     label: 'YTD' },
              { key: 'annual',  label: 'Anual' },
            ].map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setTrendPeriod(key)}
                className={`px-3 py-1 text-sm font-medium rounded-md border transition-colors ${
                  trendPeriod === key
                    ? 'bg-primary text-white border-primary'
                    : 'bg-transparent text-text-secondary border-border hover:border-primary hover:text-primary'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={trendData}>
            <CartesianGrid strokeDasharray="3 3" stroke={C.grid} />
            <XAxis dataKey="month" tick={{ fontSize: 12, fill: C.axisFill }} />
            <YAxis tick={{ fontSize: 12, fill: C.axisFill }} />
            <Tooltip formatter={v => `S/ ${v.toLocaleString()}`} contentStyle={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: '0.5rem', fontSize: '0.875rem' }} />
            <Legend />
            <Line type="monotone" dataKey="income" name="Ingresos" stroke={C.primary} strokeWidth={2} dot={{ r: 4 }} />
            <Line type="monotone" dataKey="expenses" name="Gastos" stroke={C.expense} strokeWidth={2} dot={{ r: 4 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

    </div>
  );
}

function StatCard({ label, value, sub, icon, iconBg, iconColor, valueColor = 'text-text' }) {
  return (
    <div className="bg-surface rounded-xl border border-border p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-muted mb-1">{label}</p>
          <p className={`text-2xl font-bold tabular-nums ${valueColor}`}>{value}</p>
          {sub && <p className="text-xs text-text-muted mt-1">{sub}</p>}
        </div>
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${iconBg} ${iconColor}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}
