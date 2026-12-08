import { useState, useEffect } from 'react';
import { Plus, Search, Filter, Edit, Trash2, Download, X, Save, ArrowLeftRight, AlertTriangle } from 'lucide-react';
import { transactionsApi, participantsApi, categoriesApi, creditCardsApi, debitCardsApi, savingsCardsApi, transfersApi } from '../services/api';
import { getCurrentMonth, formatLocalDate, currencySymbol } from '../utils/formatters';

export default function Transactions() {
  const [transactions, setTransactions] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [categories, setCategories] = useState([]);
  const [creditCards, setCreditCards] = useState([]);
  const [debitCards, setDebitCards] = useState([]);
  const [savingsCards, setSavingsCards] = useState([]);
  const [filters, setFilters] = useState({
    search: '',
    type: 'all',
    category: 'all',
    participant: 'all',
    dateFrom: '',
    dateTo: '',
    paymentMethod: 'all',
    cardId: 'all',
  });
  const [showFilters, setShowFilters] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transfers, setTransfers] = useState([]);
  const [transferForm, setTransferForm] = useState({
    date: new Date().toISOString().split('T')[0],
    amount: '',
    currency: 'PEN',
    from_type: 'cash',
    to_type: 'debit',
    from_debit_card_id: '',
    from_savings_card_id: '',
    to_debit_card_id: '',
    to_savings_card_id: '',
    description: ''
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [categoryStep, setCategoryStep] = useState(1);
  const [selectedParentCategory, setSelectedParentCategory] = useState(null);
  const [transactionForm, setTransactionForm] = useState({
    date: new Date().toISOString().split('T')[0],
    amount: '',
    currency: 'PEN',
    category_id: '',
    participant_id: '',
    payment_method: 'cash',
    card_id: '',
    debit_card_id: '',
    installments: 1,
    description: ''
  });

  useEffect(() => {
    fetchFormData();
    fetchTransfers();
  }, []);

  useEffect(() => {
    fetchTransactions(filters.dateFrom, filters.dateTo);
    fetchTransfers(filters.dateFrom, filters.dateTo);
  }, [filters.dateFrom, filters.dateTo]);

  const fetchFormData = async () => {
    try {
      const [participantsData, categoriesData, creditCardsData, debitCardsData, savingsCardsData] = await Promise.all([
        participantsApi.getAll(),
        categoriesApi.getAll(),
        creditCardsApi.getAll(),
        debitCardsApi.getAll(),
        savingsCardsApi.getAll()
      ]);
      setParticipants(participantsData);
      setCategories(categoriesData);
      setCreditCards(creditCardsData);
      setDebitCards(debitCardsData);
      setSavingsCards(savingsCardsData);
    } catch (err) {
      console.error('Error fetching form data:', err);
    }
  };

  const debitTransferOptions = debitCards.map(card => ({
    id: card.id,
    type: 'debit',
    label: `${card.name}${card.participant ? ` (${card.participant.name})` : ''} - ${currencySymbol(card.currency)}${parseFloat(card.current_balance || 0).toLocaleString()}`
  }));

  const savingsTransferOptions = savingsCards.map(card => ({
    id: card.id,
    type: 'savings',
    label: `${card.name}${card.participant ? ` (${card.participant.name})` : ''} - Cuenta de ahorro`
  }));

  const sourceAccountOptions = transferForm.from_type === 'debit'
    ? debitTransferOptions
    : transferForm.from_type === 'savings'
      ? savingsTransferOptions
      : [];

  const destinationAccountOptions = transferForm.to_type === 'debit'
    ? debitTransferOptions
    : savingsTransferOptions;

  const fetchTransfers = async (dateFrom = '', dateTo = '') => {
    try {
      let data;
      if (dateFrom || dateTo) {
        const params = {};
        if (dateFrom) params.start_date = dateFrom;
        if (dateTo) params.end_date = dateTo;
        data = await transfersApi.getAll(params);
      } else {
        data = await transfersApi.getByMonth(getCurrentMonth());
      }
      setTransfers(data);
    } catch (err) {
      console.error('Error fetching transfers:', err);
      setTransfers([]);
    }
  };

  const fetchTransactions = async (dateFrom = '', dateTo = '') => {
    try {
      setLoading(true);
      setError(null);
      let data;
      if (dateFrom || dateTo) {
        const params = { limit: 1000 };
        if (dateFrom) params.start_date = dateFrom;
        if (dateTo) params.end_date = dateTo;
        data = await transactionsApi.getAll(params);
      } else {
        data = await transactionsApi.getByMonth(getCurrentMonth());
      }
      setTransactions(data.map(t => ({
        id: t.id,
        date: t.date,
        description: t.description,
        category: t.category?.name || 'Desconocido',
        category_id: t.category_id,
        type: t.category?.type || t.type,
        amount: parseFloat(t.amount),
        participant: t.participant?.name || 'Desconocido',
        participant_id: t.participant_id,
        payment_method: t.payment_method,
        currency: t.currency || 'PEN',
        card_id: t.card_id || '',
        debit_card_id: t.debit_card_id || '',
        installment_count: t.installment_count || 1
      })));
    } catch (err) {
      console.error('Error fetching transactions:', err);
      setError(err.message);
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAddTransaction = () => {
    setTransactionForm({
      date: new Date().toISOString().split('T')[0],
      amount: '',
      currency: 'PEN',
      category_id: '',
      participant_id: participants[0]?.id || '',
      payment_method: 'cash',
      card_id: '',
      debit_card_id: '',
      installments: 1,
      description: ''
    });
    setEditingTransaction(null);
    setCategoryStep(1);
    setSelectedParentCategory(null);
    setShowModal(true);
  };

  const handleEditTransaction = (transaction) => {
    const category = categories.find(c => c.id === transaction.category_id);
    const parentCategory = category?.parent_id
      ? categories.find(c => c.id === category.parent_id)
      : category;
    setTransactionForm({
      date: transaction.date,
      amount: transaction.amount,
      currency: transaction.currency || 'PEN',
      category_id: transaction.category_id || '',
      participant_id: transaction.participant_id || '',
      payment_method: transaction.payment_method || 'cash',
      card_id: transaction.card_id || '',
      debit_card_id: transaction.debit_card_id || '',
      installments: transaction.installment_count || 1,
      description: transaction.description || ''
    });
    setSelectedParentCategory(parentCategory || null);
    setCategoryStep(parentCategory ? 2 : 1);
    setEditingTransaction(transaction);
    setShowModal(true);
  };

  const handleSaveTransaction = async () => {
    try {
      const payload = {
        date: transactionForm.date,
        amount: parseFloat(transactionForm.amount),
        currency: transactionForm.currency,
        category_id: transactionForm.category_id,
        participant_id: transactionForm.participant_id,
        payment_method: transactionForm.payment_method,
        description: transactionForm.description
      };
      if (transactionForm.payment_method === 'debit' && transactionForm.debit_card_id) {
        payload.debit_card_id = transactionForm.debit_card_id;
      }
      if (transactionForm.payment_method === 'credit') {
        payload.card_id = transactionForm.card_id;
        payload.installment_count = parseInt(transactionForm.installments);
      }
      if (editingTransaction) {
        await transactionsApi.update(editingTransaction.id, payload);
      } else {
        await transactionsApi.create(payload);
      }
      setShowModal(false);
      setEditingTransaction(null);
      setCategoryStep(1);
      setSelectedParentCategory(null);
      await Promise.all([
        fetchTransactions(filters.dateFrom, filters.dateTo),
        fetchTransfers(filters.dateFrom, filters.dateTo),
        debitCardsApi.getAll().then(setDebitCards)
      ]);
    } catch (err) {
      alert('Error al guardar la transacción: ' + err.message);
    }
  };

  const handleDeleteTransaction = async (transaction) => {
    if (window.confirm('¿Seguro que quieres eliminar esta transacción?')) {
      try {
        await transactionsApi.delete(transaction.id);
        await fetchTransactions(filters.dateFrom, filters.dateTo);
      } catch (err) {
        alert('Error al eliminar la transacción: ' + err.message);
      }
    }
  };

  const handleOpenTransferModal = () => {
    setTransferForm({
      date: new Date().toISOString().split('T')[0],
      amount: '',
      currency: 'PEN',
      from_type: 'cash',
      to_type: 'debit',
      from_debit_card_id: '',
      from_savings_card_id: '',
      to_debit_card_id: '',
      to_savings_card_id: '',
      description: ''
    });
    setShowTransferModal(true);
  };

  const handleSaveTransfer = async () => {
    try {
      const payload = {
        date: transferForm.date,
        amount: parseFloat(transferForm.amount),
        currency: transferForm.currency,
        from_type: transferForm.from_type,
        to_type: transferForm.to_type,
        description: transferForm.description || null
      };
      if (transferForm.from_type === 'debit') payload.from_debit_card_id = transferForm.from_debit_card_id;
      else if (transferForm.from_type === 'savings') payload.from_savings_card_id = transferForm.from_savings_card_id;
      if (transferForm.to_type === 'debit') payload.to_debit_card_id = transferForm.to_debit_card_id;
      else payload.to_savings_card_id = transferForm.to_savings_card_id;
      await transfersApi.create(payload);
      setShowTransferModal(false);
      await Promise.all([
        fetchTransfers(filters.dateFrom, filters.dateTo),
        debitCardsApi.getAll().then(setDebitCards),
        savingsCardsApi.getAll().then(setSavingsCards)
      ]);
    } catch (err) {
      alert('Error al guardar la transferencia: ' + err.message);
    }
  };

  const handleDeleteTransfer = async (transfer) => {
    if (window.confirm('¿Seguro que quieres eliminar esta transferencia?')) {
      try {
        await transfersApi.delete(transfer.id);
        await Promise.all([
          fetchTransfers(filters.dateFrom, filters.dateTo),
          debitCardsApi.getAll().then(setDebitCards),
          savingsCardsApi.getAll().then(setSavingsCards)
        ]);
      } catch (err) {
        alert('Error al eliminar la transferencia: ' + err.message);
      }
    }
  };

  const handleExport = () => {
    const paymentMethodLabel = m => ({ cash: 'Efectivo', debit: 'Débito', credit: 'Crédito' }[m] || m || '');
    const getCardName = t => {
      if (t.payment_method === 'credit' && t.card_id) return creditCards.find(c => c.id === t.card_id)?.name || '';
      if (t.payment_method === 'debit' && t.debit_card_id) return debitCards.find(c => c.id === t.debit_card_id)?.name || '';
      return '';
    };
    const escape = val => {
      const str = String(val ?? '');
      return str.includes(',') || str.includes('"') || str.includes('\n') ? `"${str.replace(/"/g, '""')}"` : str;
    };
    const headers = ['Fecha', 'Descripción', 'Categoría', 'Tipo', 'Participante', 'Monto', 'Moneda', 'Método de pago', 'Tarjeta', 'Cuotas'];
    const rows = filteredTransactions.map(t => [
      t.date, t.description || '', t.category || '',
      t.type === 'income' ? 'Ingreso' : 'Gasto',
      t.participant || '', t.amount, t.currency || 'PEN',
      paymentMethodLabel(t.payment_method), getCardName(t), t.installment_count || 1
    ]);
    const csv = [headers, ...rows].map(r => r.map(escape).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transacciones_${getCurrentMonth()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeFilterCount = [
    filters.type !== 'all',
    filters.participant !== 'all',
    !!filters.dateFrom,
    !!filters.dateTo,
    filters.paymentMethod !== 'all',
    filters.cardId !== 'all',
  ].filter(Boolean).length;

  const clearFilters = () => setFilters({ search: '', type: 'all', category: 'all', participant: 'all', dateFrom: '', dateTo: '', paymentMethod: 'all', cardId: 'all' });

  const filteredTransactions = transactions.filter(t => {
    if (filters.search && !t.description?.toLowerCase().includes(filters.search.toLowerCase())) return false;
    if (filters.type !== 'all' && t.type !== filters.type) return false;
    if (filters.participant !== 'all' && t.participant !== filters.participant) return false;
    if (filters.dateFrom && t.date < filters.dateFrom) return false;
    if (filters.dateTo && t.date > filters.dateTo) return false;
    if (filters.paymentMethod !== 'all' && t.payment_method !== filters.paymentMethod) return false;
    if (filters.cardId !== 'all') {
      if (filters.paymentMethod === 'credit' && String(t.card_id) !== filters.cardId) return false;
      if (filters.paymentMethod === 'debit' && String(t.debit_card_id) !== filters.cardId) return false;
    }
    return true;
  });

  const totalIncome = filteredTransactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpenses = filteredTransactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const neto = totalIncome - totalExpenses;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-text-secondary">Cargando transacciones...</p>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto pb-24 md:pb-6">

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold font-heading text-text">Transacciones</h1>
          <p className="text-text-secondary text-sm mt-0.5">Todos los ingresos y gastos</p>
          {error && (
            <div className="flex items-center gap-2 mt-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-md text-sm text-warning">
              <AlertTriangle size={14} />
              Usando datos de ejemplo
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-secondary" onClick={handleOpenTransferModal}>
            <ArrowLeftRight size={16} />
            Transferencia
          </button>
          <button className="btn btn-primary" onClick={handleAddTransaction}>
            <Plus size={16} />
            Nueva transacción
          </button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-surface rounded-xl border border-border border-l-4 border-l-income p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-muted mb-1">Ingresos</p>
          <p className="text-2xl font-bold text-income tabular-nums">S/ {totalIncome.toLocaleString()}</p>
        </div>
        <div className="bg-surface rounded-xl border border-border border-l-4 border-l-expense p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-muted mb-1">Gastos</p>
          <p className="text-2xl font-bold text-expense tabular-nums">S/ {totalExpenses.toLocaleString()}</p>
        </div>
        <div className={`bg-surface rounded-xl border border-border border-l-4 p-4 shadow-sm ${neto >= 0 ? 'border-l-income' : 'border-l-expense'}`}>
          <p className="text-xs font-semibold uppercase tracking-wide text-text-muted mb-1">Neto</p>
          <p className={`text-2xl font-bold tabular-nums ${neto >= 0 ? 'text-income' : 'text-expense'}`}>
            S/ {neto.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Search + filter toggle — unified bar */}
      <div className="flex bg-surface rounded-xl border border-border shadow-sm mb-3 overflow-hidden">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
          <input
            type="text"
            className="w-full pl-9 pr-4 py-3 text-sm bg-transparent border-none outline-none focus:outline-none placeholder:text-text-muted text-text"
            placeholder="Buscar descripción..."
            value={filters.search}
            onChange={e => setFilters({ ...filters, search: e.target.value })}
          />
        </div>
        <div className="flex-shrink-0 border-l border-border p-1.5 flex items-center">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`inline-flex items-center gap-2 px-4 h-full rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              activeFilterCount > 0 || showFilters
                ? 'bg-primary text-white'
                : 'text-text hover:bg-surface-raised'
            }`}
          >
            <Filter size={15} />
            Filtros
            {activeFilterCount > 0 && (
              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-white text-primary text-[10px] font-bold">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Active filter chips */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap gap-2 mb-3">
          {filters.type !== 'all' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-primary-subtle text-primary rounded-full text-xs font-medium">
              {filters.type === 'income' ? 'Ingreso' : 'Gasto'}
              <button onClick={() => setFilters({ ...filters, type: 'all' })}><X size={12} /></button>
            </span>
          )}
          {filters.participant !== 'all' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-primary-subtle text-primary rounded-full text-xs font-medium">
              {filters.participant}
              <button onClick={() => setFilters({ ...filters, participant: 'all' })}><X size={12} /></button>
            </span>
          )}
          {filters.dateFrom && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-primary-subtle text-primary rounded-full text-xs font-medium">
              Desde {filters.dateFrom}
              <button onClick={() => setFilters({ ...filters, dateFrom: '' })}><X size={12} /></button>
            </span>
          )}
          {filters.dateTo && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-primary-subtle text-primary rounded-full text-xs font-medium">
              Hasta {filters.dateTo}
              <button onClick={() => setFilters({ ...filters, dateTo: '' })}><X size={12} /></button>
            </span>
          )}
          {filters.paymentMethod !== 'all' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-primary-subtle text-primary rounded-full text-xs font-medium">
              {filters.paymentMethod === 'cash' ? 'Efectivo' : filters.paymentMethod === 'debit' ? 'T. Débito' : 'T. Crédito'}
              <button onClick={() => setFilters({ ...filters, paymentMethod: 'all', cardId: 'all' })}><X size={12} /></button>
            </span>
          )}
          {filters.cardId !== 'all' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-primary-subtle text-primary rounded-full text-xs font-medium">
              {filters.paymentMethod === 'credit'
                ? creditCards.find(c => String(c.id) === filters.cardId)?.name
                : debitCards.find(c => String(c.id) === filters.cardId)?.name}
              <button onClick={() => setFilters({ ...filters, cardId: 'all' })}><X size={12} /></button>
            </span>
          )}
          <button
            onClick={clearFilters}
            className="inline-flex items-center gap-1 px-2.5 py-1 bg-surface-raised text-text-muted rounded-full text-xs font-medium hover:text-text transition-colors"
          >
            Limpiar todo
          </button>
        </div>
      )}

      {/* Expandable filter panel */}
      {showFilters && (
        <div className="bg-surface rounded-xl border border-border shadow-sm p-4 mb-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-semibold text-text-secondary uppercase tracking-wide mb-2">Tipo</p>
            <div className="flex gap-2 flex-wrap">
              {[['all', 'Todos'], ['income', 'Ingreso'], ['expense', 'Gasto']].map(([val, label]) => (
                <button
                  key={val}
                  onClick={() => setFilters({ ...filters, type: val })}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                    filters.type === val ? 'bg-primary text-white' : 'bg-surface-raised text-text-secondary hover:bg-border'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-text-secondary uppercase tracking-wide mb-2">Participante</p>
            <div className="flex gap-2 flex-wrap">
              {[{ id: 'all', name: 'Todos' }, ...participants].map(p => (
                <button
                  key={p.id}
                  onClick={() => setFilters({ ...filters, participant: p.id === 'all' ? 'all' : p.name })}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                    (p.id === 'all' ? filters.participant === 'all' : filters.participant === p.name)
                      ? 'bg-primary text-white'
                      : 'bg-surface-raised text-text-secondary hover:bg-border'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-text-secondary uppercase tracking-wide mb-2">Fecha desde</p>
            <input type="date" className="input" value={filters.dateFrom} onChange={e => setFilters({ ...filters, dateFrom: e.target.value })} />
          </div>
          <div>
            <p className="text-xs font-semibold text-text-secondary uppercase tracking-wide mb-2">Fecha hasta</p>
            <input type="date" className="input" value={filters.dateTo} onChange={e => setFilters({ ...filters, dateTo: e.target.value })} />
          </div>
          <div>
            <p className="text-xs font-semibold text-text-secondary uppercase tracking-wide mb-2">Método de pago</p>
            <div className="flex gap-2 flex-wrap">
              {[['all', 'Todos'], ['cash', 'Efectivo'], ['debit', 'T. Débito'], ['credit', 'T. Crédito']].map(([val, label]) => (
                <button
                  key={val}
                  onClick={() => setFilters({ ...filters, paymentMethod: val, cardId: 'all' })}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                    filters.paymentMethod === val ? 'bg-primary text-white' : 'bg-surface-raised text-text-secondary hover:bg-border'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div>
            {(filters.paymentMethod === 'debit' || filters.paymentMethod === 'credit') ? (
              <>
                <p className="text-xs font-semibold text-text-secondary uppercase tracking-wide mb-2">
                  Tarjeta {filters.paymentMethod === 'debit' ? 'de débito' : 'de crédito'}
                </p>
                <div className="flex gap-2 flex-wrap">
                  <button
                    onClick={() => setFilters({ ...filters, cardId: 'all' })}
                    className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                      filters.cardId === 'all' ? 'bg-primary text-white' : 'bg-surface-raised text-text-secondary hover:bg-border'
                    }`}
                  >
                    Todas
                  </button>
                  {(filters.paymentMethod === 'debit' ? debitCards : creditCards).map(card => (
                    <button
                      key={card.id}
                      onClick={() => setFilters({ ...filters, cardId: String(card.id) })}
                      className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                        filters.cardId === String(card.id) ? 'bg-primary text-white' : 'bg-surface-raised text-text-secondary hover:bg-border'
                      }`}
                    >
                      {card.name}
                    </button>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Transactions table */}
      <div className="bg-surface rounded-xl border border-border shadow-sm mb-4">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h3 className="text-base font-semibold text-text">Transacciones recientes</h3>
          <button className="btn-icon" title="Exportar CSV" onClick={handleExport}>
            <Download size={18} />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <Th>Fecha</Th>
                <Th>Descripción</Th>
                <Th>Categoría</Th>
                <Th>Tipo</Th>
                <Th>Participante</Th>
                <Th right>Monto</Th>
                <Th center>Acciones</Th>
              </tr>
            </thead>
            <tbody>
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-text-muted text-sm">
                    No hay transacciones para mostrar
                  </td>
                </tr>
              ) : filteredTransactions.map(t => (
                <tr key={t.id} className="border-b border-border last:border-0 hover:bg-surface-raised transition-colors">
                  <Td>{formatLocalDate(t.date)}</Td>
                  <Td><span className="font-medium">{t.description}</span></Td>
                  <Td>{t.category}</Td>
                  <Td>
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                      t.type === 'income'
                        ? 'bg-primary-subtle text-primary'
                        : 'bg-expense-subtle text-expense'
                    }`}>
                      {t.type === 'income' ? 'Ingreso' : 'Gasto'}
                    </span>
                  </Td>
                  <Td>{t.participant}</Td>
                  <td className={`px-4 py-3 text-right text-sm font-semibold tabular-nums ${
                    t.type === 'income' ? 'text-income' : 'text-expense'
                  }`}>
                    {t.type === 'income' ? '+' : '-'}{t.currency === 'USD' ? '$' : 'S/'} {t.amount.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-center whitespace-nowrap">
                    <button className="btn-icon" title="Editar" onClick={() => handleEditTransaction(t)}>
                      <Edit size={16} />
                    </button>
                    <button className="btn-icon" title="Eliminar" onClick={() => handleDeleteTransaction(t)}>
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Transfers table */}
      {transfers.length > 0 && (
        <div className="bg-surface rounded-xl border border-border shadow-sm mb-4">
          <div className="flex items-center gap-2 p-4 border-b border-border">
            <ArrowLeftRight size={16} className="text-text-secondary" />
            <h3 className="text-base font-semibold text-text">Transferencias entre cuentas</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <Th>Fecha</Th>
                  <Th>Desde</Th>
                  <Th>Hacia</Th>
                  <Th>Descripción</Th>
                  <Th right>Monto</Th>
                  <Th center>Acciones</Th>
                </tr>
              </thead>
              <tbody>
                {transfers.map(t => (
                  <tr key={t.id} className="border-b border-border last:border-0 hover:bg-surface-raised transition-colors">
                    <Td>{formatLocalDate(t.date)}</Td>
                    <Td>{t.from_type === 'cash' ? 'Efectivo' : (t.from_account_name || 'Cuenta origen')}</Td>
                    <Td>{t.to_account_name || '—'}</Td>
                    <Td><span className="text-text-secondary">{t.description || '—'}</span></Td>
                    <td className="px-4 py-3 text-right text-sm font-semibold tabular-nums text-text">
                      {currencySymbol(t.currency)} {parseFloat(t.amount).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button className="btn-icon" title="Eliminar" onClick={() => handleDeleteTransfer(t)}>
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Transfer modal */}
      {showTransferModal && (
        <Modal title="Nueva transferencia" onClose={() => setShowTransferModal(false)}>
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Fecha *">
                <input type="date" className="input" value={transferForm.date}
                  onChange={e => setTransferForm({ ...transferForm, date: e.target.value })} />
              </Field>
              <Field label="Monto *">
                <input type="number" step="0.01" className="input" placeholder="0.00" value={transferForm.amount}
                  onChange={e => setTransferForm({ ...transferForm, amount: e.target.value })} />
              </Field>
            </div>
            <Field label="Moneda *">
              <select className="input" value={transferForm.currency}
                onChange={e => setTransferForm({ ...transferForm, currency: e.target.value })}>
                <option value="PEN">S/ Soles (PEN)</option>
                <option value="USD">$ Dólares (USD)</option>
              </select>
            </Field>
            <Field label="Origen *">
              <select className="input" value={transferForm.from_type}
                onChange={e => setTransferForm({ ...transferForm, from_type: e.target.value, from_debit_card_id: '', from_savings_card_id: '' })}>
                <option value="cash">Efectivo</option>
                <option value="debit">Tarjeta de débito</option>
                <option value="savings">Cuenta de ahorro</option>
              </select>
            </Field>
            {transferForm.from_type !== 'cash' && (
              <Field label="Cuenta origen *">
                <select className="input"
                  value={transferForm.from_type === 'debit' ? transferForm.from_debit_card_id : transferForm.from_savings_card_id}
                  onChange={e => setTransferForm({
                    ...transferForm,
                    from_debit_card_id: transferForm.from_type === 'debit' ? e.target.value : '',
                    from_savings_card_id: transferForm.from_type === 'savings' ? e.target.value : ''
                  })}>
                  <option value="">Seleccionar cuenta</option>
                  {sourceAccountOptions
                    .filter(o => !(o.type === transferForm.to_type && o.id === (transferForm.to_type === 'debit' ? transferForm.to_debit_card_id : transferForm.to_savings_card_id)))
                    .map(o => <option key={`${o.type}-${o.id}`} value={o.id}>{o.label}</option>)}
                </select>
              </Field>
            )}
            <Field label="Tipo de destino *">
              <select className="input" value={transferForm.to_type}
                onChange={e => setTransferForm({ ...transferForm, to_type: e.target.value, to_debit_card_id: '', to_savings_card_id: '' })}>
                <option value="debit">Tarjeta de débito</option>
                <option value="savings">Cuenta de ahorro</option>
              </select>
            </Field>
            <Field label="Cuenta destino *">
              <select className="input"
                value={transferForm.to_type === 'debit' ? transferForm.to_debit_card_id : transferForm.to_savings_card_id}
                onChange={e => setTransferForm({
                  ...transferForm,
                  to_debit_card_id: transferForm.to_type === 'debit' ? e.target.value : '',
                  to_savings_card_id: transferForm.to_type === 'savings' ? e.target.value : ''
                })}>
                <option value="">Seleccionar cuenta</option>
                {destinationAccountOptions
                  .filter(o => {
                    if (transferForm.from_type === 'cash') return true;
                    const src = transferForm.from_type === 'debit' ? transferForm.from_debit_card_id : transferForm.from_savings_card_id;
                    return !(o.type === transferForm.from_type && o.id === src);
                  })
                  .map(o => <option key={`${o.type}-${o.id}`} value={o.id}>{o.label}</option>)}
              </select>
            </Field>
            <Field label="Descripción">
              <input type="text" className="input" placeholder="Notas opcionales" value={transferForm.description}
                onChange={e => setTransferForm({ ...transferForm, description: e.target.value })} />
            </Field>
            <div className="flex gap-3 pt-2">
              <button className="btn btn-primary flex-1" onClick={handleSaveTransfer}>
                <Save size={16} /> Guardar
              </button>
              <button className="btn btn-secondary flex-1" onClick={() => setShowTransferModal(false)}>
                <X size={16} /> Cancelar
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Transaction modal */}
      {showModal && (
        <Modal
          title={editingTransaction ? 'Editar transacción' : 'Nueva transacción'}
          onClose={() => setShowModal(false)}
          wide
        >
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <Field label="Fecha *">
                <input type="date" className="input" value={transactionForm.date}
                  onChange={e => setTransactionForm({ ...transactionForm, date: e.target.value })} />
              </Field>
              <Field label="Monto *">
                <input type="number" step="0.01" className="input" placeholder="0.00" value={transactionForm.amount}
                  onChange={e => setTransactionForm({ ...transactionForm, amount: e.target.value })} />
              </Field>
              <div className="col-span-2 sm:col-span-1">
                <Field label="Moneda *">
                  <select className="input" value={transactionForm.currency}
                    onChange={e => setTransactionForm({ ...transactionForm, currency: e.target.value })}>
                    <option value="PEN">S/ Soles</option>
                    <option value="USD">$ Dólares</option>
                  </select>
                </Field>
              </div>
            </div>

            {/* Category — Step 1: parent pills */}
            {categoryStep === 1 && (
              <Field label="Categoría *">
                <div className="flex flex-wrap gap-2">
                  {categories.filter(c => c.parent_id === null).map(parent => (
                    <button
                      key={parent.id}
                      type="button"
                      onClick={() => {
                        const hasSubs = categories.some(c => c.parent_id === parent.id);
                        setSelectedParentCategory(parent);
                        if (!hasSubs) setTransactionForm({ ...transactionForm, category_id: parent.id });
                        setCategoryStep(2);
                      }}
                      className="inline-flex flex-col items-start px-3 py-2 border rounded-lg text-sm font-medium transition-colors min-h-[44px] border-border bg-surface text-text hover:border-primary hover:text-primary hover:bg-primary-subtle"
                    >
                      {parent.name}
                      <span className="text-[11px] font-normal text-text-muted">
                        {parent.type === 'income' ? 'Ingreso' : 'Gasto'}
                      </span>
                    </button>
                  ))}
                </div>
              </Field>
            )}

            {/* Category — Step 2: subcategory pills */}
            {categoryStep === 2 && selectedParentCategory && (
              <Field label="Categoría *">
                <button
                  type="button"
                  onClick={() => { setCategoryStep(1); setSelectedParentCategory(null); setTransactionForm({ ...transactionForm, category_id: '' }); }}
                  className="inline-flex items-center gap-1 mb-3 text-sm text-text-secondary hover:text-text transition-colors"
                >
                  ← {selectedParentCategory.name}
                </button>
                {(() => {
                  const subcats = categories.filter(c => c.parent_id === selectedParentCategory.id);
                  if (subcats.length === 0) return (
                    <div className="px-3 py-2 border-2 border-primary rounded-lg bg-primary-subtle text-primary font-semibold text-sm">
                      ✓ {selectedParentCategory.name}
                    </div>
                  );
                  return (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setTransactionForm({ ...transactionForm, category_id: selectedParentCategory.id })}
                        className={`px-3 py-2 rounded-lg border text-sm font-medium transition-colors min-h-[40px] ${
                          transactionForm.category_id === selectedParentCategory.id
                            ? 'bg-primary text-white border-primary'
                            : 'bg-surface border-border text-text-secondary hover:border-primary hover:text-primary'
                        }`}
                      >
                        {selectedParentCategory.name} (general)
                      </button>
                      {subcats.map(s => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setTransactionForm({ ...transactionForm, category_id: s.id })}
                          className={`px-3 py-2 rounded-lg border text-sm font-medium transition-colors min-h-[40px] ${
                            transactionForm.category_id === s.id
                              ? 'bg-primary text-white border-primary'
                              : 'bg-surface border-border text-text hover:border-primary hover:text-primary'
                          }`}
                        >
                          {s.name}
                        </button>
                      ))}
                    </div>
                  );
                })()}
              </Field>
            )}

            <Field label="Participante *">
              <select className="input" value={transactionForm.participant_id}
                onChange={e => setTransactionForm({ ...transactionForm, participant_id: e.target.value, card_id: '', debit_card_id: '' })}>
                <option value="">Seleccionar participante</option>
                {participants.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>

            <Field label="Método de pago *">
              <div className="flex gap-2">
                {[['cash', 'Efectivo'], ['debit', 'Débito'], ['credit', 'Crédito']].map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setTransactionForm({ ...transactionForm, payment_method: val, card_id: '', debit_card_id: '' })}
                    className={`flex-1 py-2 rounded-lg border text-sm font-medium transition-colors min-h-[44px] ${
                      transactionForm.payment_method === val
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface border-border text-text hover:border-primary hover:text-primary'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </Field>

            {transactionForm.payment_method === 'debit' && (
              <Field label="Tarjeta de débito">
                <select className="input" value={transactionForm.debit_card_id}
                  onChange={e => {
                    const card = debitCards.find(c => c.id === e.target.value);
                    setTransactionForm({ ...transactionForm, debit_card_id: e.target.value, currency: card?.currency || transactionForm.currency });
                  }}>
                  <option value="">Seleccionar tarjeta (opcional)</option>
                  {debitCards.filter(c => c.participant_id === transactionForm.participant_id).map(c => (
                    <option key={c.id} value={c.id}>{c.name} - {currencySymbol(c.currency)}{parseFloat(c.current_balance || 0).toLocaleString()}</option>
                  ))}
                </select>
                {debitCards.filter(c => c.participant_id === transactionForm.participant_id).length === 0 && (
                  <p className="text-xs text-expense mt-1">⚠️ No hay tarjetas de débito para este participante</p>
                )}
              </Field>
            )}

            {transactionForm.payment_method === 'credit' && (
              <>
                <Field label="Tarjeta de crédito *">
                  <select className="input" value={transactionForm.card_id}
                    onChange={e => {
                      const card = creditCards.find(c => c.id === e.target.value);
                      setTransactionForm({ ...transactionForm, card_id: e.target.value, currency: card?.currency || transactionForm.currency });
                    }}>
                    <option value="">Seleccionar tarjeta</option>
                    {creditCards.filter(c => c.participant_id === transactionForm.participant_id).map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                  {creditCards.filter(c => c.participant_id === transactionForm.participant_id).length === 0 && (
                    <p className="text-xs text-expense mt-1">⚠️ No hay tarjetas de crédito para este participante</p>
                  )}
                </Field>
                <Field label="Cuotas *">
                  <input type="number" min="1" max="36" className="input" value={transactionForm.installments}
                    onChange={e => setTransactionForm({ ...transactionForm, installments: e.target.value })} />
                  <p className="text-xs text-text-muted mt-1">Número de pagos mensuales (1–36)</p>
                </Field>
              </>
            )}

            <Field label="Descripción">
              <textarea className="input resize-y" rows={3} placeholder="Notas opcionales"
                value={transactionForm.description}
                onChange={e => setTransactionForm({ ...transactionForm, description: e.target.value })} />
            </Field>

            <div className="flex gap-3 pt-2">
              <button className="btn btn-primary flex-1" onClick={handleSaveTransaction}>
                <Save size={16} /> Guardar
              </button>
              <button className="btn btn-secondary flex-1" onClick={() => setShowModal(false)}>
                <X size={16} /> Cancelar
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ── Helpers ── */

function Th({ children, right, center }) {
  return (
    <th className={`px-4 py-3 text-xs font-semibold text-text-secondary uppercase tracking-wide whitespace-nowrap ${right ? 'text-right' : center ? 'text-center' : 'text-left'}`}>
      {children}
    </th>
  );
}

function Td({ children }) {
  return <td className="px-4 py-3 text-sm text-text">{children}</td>;
}

function Field({ label, children }) {
  return (
    <div>
      <label className="block text-sm font-medium text-text-secondary mb-1.5">{label}</label>
      {children}
    </div>
  );
}

function Modal({ title, onClose, children, wide }) {
  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className={`bg-surface rounded-xl border border-border shadow-xl w-full max-h-[90vh] overflow-y-auto ${wide ? 'max-w-2xl' : 'max-w-lg'}`}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-border">
          <h2 className="text-lg font-semibold font-heading text-text">{title}</h2>
          <button className="btn-icon" onClick={onClose}><X size={20} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
