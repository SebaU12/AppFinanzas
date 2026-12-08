import { useState, useEffect } from 'react';
import { CreditCard as CreditCardIcon, Plus, Edit, Trash2, Calendar, DollarSign, X, Save, Check, Square, CheckSquare } from 'lucide-react';
import { creditCardsApi, installmentsApi, participantsApi } from '../services/api';
import { getCurrentMonth, formatLocalDate, formatDDMMYYYY, currencySymbol } from '../utils/formatters';

function Modal({ onClose, children }) {
  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-surface rounded-xl border border-border shadow-lg w-full max-w-lg max-h-[90vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

function Field({ label, hint, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-semibold text-text">{label}</label>
      {children}
      {hint && <p className="text-xs text-text-muted">{hint}</p>}
    </div>
  );
}

export default function CreditCards() {
  const [cards, setCards] = useState([]);
  const [selectedCard, setSelectedCard] = useState(null);
  const [installments, setInstallments] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [editingCard, setEditingCard] = useState(null);
  const [installmentFilter, setInstallmentFilter] = useState('active');
  const [participantFilter, setParticipantFilter] = useState('all');
  const [selectedInstallments, setSelectedInstallments] = useState(new Set());
  const [debitCards, setDebitCards] = useState([]);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentForm, setPaymentForm] = useState({ debit_card_id: '', paid_date: new Date().toISOString().split('T')[0] });
  const [pendingPayment, setPendingPayment] = useState(null);
  const [cardForm, setCardForm] = useState({
    name: '',
    participant_id: '',
    closing_day: 15,
    payment_day: 5,
    credit_limit: 5000,
    currency: 'PEN'
  });

  useEffect(() => {
    fetchCreditCards();
    fetchParticipants();
    fetchDebitCards();
  }, []);

  useEffect(() => {
    if (selectedCard) {
      fetchInstallments(selectedCard.id);
      setSelectedInstallments(new Set());
    }
  }, [selectedCard]);

  useEffect(() => {
    const filteredCards = cards.filter(card =>
      participantFilter === 'all' || card.owner === participantFilter
    );
    if (selectedCard && !filteredCards.find(c => c.id === selectedCard.id)) {
      setSelectedCard(filteredCards.length > 0 ? filteredCards[0] : null);
    } else if (!selectedCard && filteredCards.length > 0) {
      setSelectedCard(filteredCards[0]);
    }
  }, [participantFilter, cards]);

  const fetchCreditCards = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await creditCardsApi.getAll();
      const allInstallments = await installmentsApi.getAll().catch(() => []);
      const mappedCards = data.map(card => {
        const cardInstallments = allInstallments.filter(inst => inst.credit_card_id === card.id);
        const totalBalance = cardInstallments.reduce((sum, inst) => sum + parseFloat(inst.amount || 0), 0);
        const unpaidBalance = cardInstallments.filter(inst => !inst.paid).reduce((sum, inst) => sum + parseFloat(inst.amount || 0), 0);
        const paidBalance = cardInstallments.filter(inst => inst.paid).reduce((sum, inst) => sum + parseFloat(inst.amount || 0), 0);
        const creditLimit = card.credit_limit || 5000;
        const availableCredit = creditLimit - unpaidBalance;
        return {
          id: card.id,
          name: card.name,
          participant_id: card.participant_id,
          lastFourDigits: card.last_four_digits || '****',
          owner: card.participant?.name || 'Desconocido',
          closingDay: card.closing_day,
          paymentDay: card.payment_day,
          creditLimit,
          currentBalance: totalBalance,
          unpaidBalance,
          paidBalance,
          availableCredit,
          currency: card.currency || 'PEN'
        };
      });
      setCards(mappedCards);
      if (mappedCards.length > 0 && !selectedCard) setSelectedCard(mappedCards[0]);
    } catch (err) {
      console.error('Error fetching credit cards:', err);
      setError(err.message);
      setCards([{
        id: 1, name: 'Visa Banco Nacional', lastFourDigits: '4532', owner: 'Lu',
        closingDay: 15, paymentDay: 5, currentBalance: 1250.50, availableCredit: 3749.50, creditLimit: 5000
      }]);
    } finally {
      setLoading(false);
    }
  };

  const fetchInstallments = async (cardId) => {
    try {
      const allInstallments = await installmentsApi.getAll({ credit_card_id: cardId });
      const cardInstallments = allInstallments.map(inst => {
        const transaction = inst.transaction || {};
        const totalInstallments = transaction.installment_count || 1;
        const totalAmount = parseFloat(transaction.amount || 0);
        const monthlyAmount = parseFloat(inst.amount || 0);
        const installmentNumber = inst.installment_number || 1;
        const remainingInstallments = totalInstallments - installmentNumber;
        const remainingAmount = remainingInstallments * monthlyAmount;
        const [year, month] = inst.month.split('-');
        const paymentDay = selectedCard?.paymentDay || 1;
        const dueDate = new Date(parseInt(year), parseInt(month) - 1, paymentDay);
        return {
          id: inst.id,
          description: transaction.description || 'Desconocido',
          purchaseDate: transaction.date || null,
          totalAmount,
          installmentNumber,
          totalInstallments,
          monthlyAmount,
          remainingAmount,
          dueDate,
          paid: inst.paid || false,
          paidWithDebitCardId: inst.paid_with_debit_card_id || null,
          paidDate: inst.paid_date || null,
        };
      });
      setInstallments(cardInstallments);
    } catch (err) {
      console.error('Error fetching installments:', err);
      setInstallments([]);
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

  const fetchDebitCards = async () => {
    try {
      const { debitCardsApi } = await import('../services/api');
      const data = await debitCardsApi.getAll();
      setDebitCards(data);
    } catch (err) {
      console.error('Error fetching debit cards:', err);
    }
  };

  const handleAddCard = () => {
    setCardForm({ name: '', participant_id: participants[0]?.id || '', closing_day: 15, payment_day: 5, credit_limit: 5000, currency: 'PEN' });
    setEditingCard(null);
    setShowModal(true);
  };

  const handleEditCard = (card) => {
    setCardForm({ name: card.name, participant_id: card.participant_id || participants[0]?.id || '', closing_day: card.closingDay, payment_day: card.paymentDay, credit_limit: card.creditLimit || 5000, currency: card.currency || 'PEN' });
    setEditingCard(card);
    setShowModal(true);
  };

  const handleSaveCard = async () => {
    try {
      if (editingCard) {
        await creditCardsApi.update(editingCard.id, cardForm);
      } else {
        await creditCardsApi.create(cardForm);
      }
      setShowModal(false);
      setEditingCard(null);
      await fetchCreditCards();
    } catch (err) {
      alert('Error al guardar la tarjeta de crédito: ' + err.message);
    }
  };

  const handleDeleteCard = async (card) => {
    if (window.confirm(`¿Seguro que quieres eliminar ${card.name}? Esto puede afectar transacciones existentes.`)) {
      try {
        await creditCardsApi.delete(card.id);
        await fetchCreditCards();
      } catch (err) {
        alert('Error al eliminar la tarjeta de crédito: ' + err.message);
      }
    }
  };

  const handleToggleInstallmentPaid = async (installment) => {
    if (!installment.paid) {
      setPendingPayment({ type: 'single', installment });
      setPaymentForm({ debit_card_id: debitCards[0]?.id || '', paid_date: new Date().toISOString().split('T')[0] });
      setShowPaymentModal(true);
    } else {
      try {
        await installmentsApi.markPaid(installment.id, false);
        if (selectedCard) { await fetchInstallments(selectedCard.id); await fetchCreditCards(); }
      } catch (err) {
        alert('Error al actualizar la cuota: ' + err.message);
      }
    }
  };

  const handleConfirmPayment = async () => {
    try {
      const { debit_card_id, paid_date } = paymentForm;
      if (pendingPayment.type === 'single') {
        await installmentsApi.markPaid(pendingPayment.installment.id, true, debit_card_id || null, paid_date || null);
      } else {
        const ids = [...selectedInstallments];
        await installmentsApi.bulkMarkPaid(ids, true, debit_card_id || null, paid_date || null);
        setSelectedInstallments(new Set());
      }
      setShowPaymentModal(false);
      setPendingPayment(null);
      if (selectedCard) { await fetchInstallments(selectedCard.id); await fetchCreditCards(); }
    } catch (err) {
      alert('Error al registrar el pago: ' + err.message);
    }
  };

  const handleToggleSelectInstallment = (id) => {
    setSelectedInstallments(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleSelectAll = (visibleInstallments) => {
    const allIds = visibleInstallments.map(i => i.id);
    const allSelected = allIds.every(id => selectedInstallments.has(id));
    setSelectedInstallments(allSelected ? new Set() : new Set(allIds));
  };

  const handleBulkMarkPaid = () => {
    if (selectedInstallments.size === 0) return;
    setPendingPayment({ type: 'bulk' });
    setPaymentForm({ debit_card_id: debitCards[0]?.id || '', paid_date: new Date().toISOString().split('T')[0] });
    setShowPaymentModal(true);
  };

  const selectedInstallmentsTotal = installments
    .filter(inst => selectedInstallments.has(inst.id))
    .reduce((sum, inst) => sum + inst.monthlyAmount, 0);

  const paymentPreviewTotal = pendingPayment?.type === 'single'
    ? pendingPayment.installment?.monthlyAmount || 0
    : selectedInstallmentsTotal;

  const filteredCards = cards.filter(c => participantFilter === 'all' || c.owner === participantFilter);

  if (loading) {
    return (
      <div className="p-4 md:p-6 max-w-7xl mx-auto pb-24 md:pb-6">
        <div className="flex items-center justify-center py-20">
          <p className="text-text-secondary">Cargando tarjetas de crédito...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto pb-24 md:pb-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-6">
        <div>
          <h1 className="font-heading font-bold text-2xl text-text">Tarjetas de crédito</h1>
          <p className="text-text-secondary text-sm mt-0.5">Gestiona tarjetas de crédito y cuotas</p>
          {error && (
            <div className="mt-2 px-3 py-2 bg-yellow-50 border border-warning rounded-lg text-sm text-warning">
              ⚠️ Usando datos de ejemplo: {error}
            </div>
          )}
        </div>
        <button
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors"
          onClick={handleAddCard}
        >
          <Plus size={16} />
          Nueva tarjeta
        </button>
      </div>

      {/* Participant filter */}
      <div className="bg-surface rounded-xl border border-border shadow-sm p-5 mb-6">
        <label htmlFor="participant-filter" className="block text-sm font-semibold text-text mb-2">
          Filtrar por titular
        </label>
        <select
          id="participant-filter"
          className="input max-w-xs"
          value={participantFilter}
          onChange={(e) => setParticipantFilter(e.target.value)}
        >
          <option value="all">Todos los participantes</option>
          {participants.map(p => (
            <option key={p.id} value={p.name}>{p.name}</option>
          ))}
        </select>
      </div>

      {/* Cards grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
        {filteredCards.map(card => {
          const usagePercentage = card.creditLimit > 0 ? ((card.unpaidBalance / card.creditLimit) * 100) : 0;
          const isSelected = selectedCard?.id === card.id;

          return (
            <div
              key={card.id}
              onClick={() => setSelectedCard(card)}
              className={`relative bg-primary rounded-xl p-5 cursor-pointer transition-all ${
                isSelected ? 'ring-2 ring-offset-2 ring-primary shadow-lg' : 'hover:shadow-md'
              }`}
            >
              {/* Card header */}
              <div className="flex justify-between items-start mb-5">
                <div>
                  <p className="text-white/80 text-xs mb-1">{card.name}</p>
                  <p className="text-white font-mono font-bold text-lg tracking-widest">
                    •••• {card.lastFourDigits}
                  </p>
                </div>
                <CreditCardIcon size={28} className="text-white/70" />
              </div>

              {/* Balance */}
              <div className="mb-4">
                <p className="text-white/70 text-xs mb-0.5">Crédito disponible</p>
                <p className="text-white font-heading font-bold text-2xl tabular-nums">
                  {currencySymbol(card.currency)} {card.availableCredit.toLocaleString()}
                </p>
                <p className="text-white/70 text-xs mt-0.5">
                  de {currencySymbol(card.currency)} {card.creditLimit.toLocaleString()} · {(100 - usagePercentage).toFixed(1)}% disponible
                </p>
                <div className="mt-2 pt-2 border-t border-white/20">
                  <p className="text-white/80 text-xs">
                    Pendiente al banco: {currencySymbol(card.currency)} {card.unpaidBalance.toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Usage bar */}
              <div className="h-1.5 bg-white/20 rounded-full overflow-hidden mb-4">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${usagePercentage > 80 ? 'bg-yellow-300' : 'bg-white'}`}
                  style={{ width: `${Math.min(usagePercentage, 100)}%` }}
                />
              </div>

              {/* Footer */}
              <div className="flex justify-between text-white/80 text-xs mb-4">
                <span className="flex items-center gap-1">
                  <Calendar size={12} /> Cierre: día {card.closingDay}
                </span>
                <span className="flex items-center gap-1">
                  <DollarSign size={12} /> Pago: día {card.paymentDay}
                </span>
              </div>
              <p className="text-white/70 text-xs mb-4">Titular: {card.owner}</p>

              {/* Actions */}
              <div className="flex gap-2">
                <button
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white text-xs font-medium transition-colors"
                  onClick={e => { e.stopPropagation(); handleEditCard(card); }}
                >
                  <Edit size={13} /> Editar
                </button>
                <button
                  className="inline-flex items-center justify-center p-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors"
                  onClick={e => { e.stopPropagation(); handleDeleteCard(card); }}
                  title="Eliminar"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Installments section */}
      {selectedCard && (() => {
        const isHistorical = installmentFilter === 'historical';
        let visibleInstallments = installments.filter(inst => {
          if (installmentFilter === 'active') return !inst.paid;
          if (installmentFilter === 'historical') return inst.paid;
          return true;
        });

        if (isHistorical) {
          visibleInstallments = [...visibleInstallments].sort((a, b) => {
            if (!a.paidDate && !b.paidDate) return 0;
            if (!a.paidDate) return 1;
            if (!b.paidDate) return -1;
            return new Date(b.paidDate) - new Date(a.paidDate);
          });
        } else {
          visibleInstallments = [...visibleInstallments].sort((a, b) => {
            if (!a.purchaseDate && !b.purchaseDate) return 0;
            if (!a.purchaseDate) return 1;
            if (!b.purchaseDate) return -1;
            return new Date(b.purchaseDate) - new Date(a.purchaseDate);
          });
        }

        const allSelected = visibleInstallments.length > 0 && visibleInstallments.every(i => selectedInstallments.has(i.id));
        const someSelected = selectedInstallments.size > 0;

        return (
          <div className="bg-surface rounded-xl border border-border shadow-sm mb-6">
            {/* Section header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-5 border-b border-border">
              <h3 className="font-heading font-semibold text-base text-text">
                Cuotas — {selectedCard.name}
              </h3>
              <div className="flex gap-1.5">
                {['active', 'historical', 'all'].map(f => (
                  <button
                    key={f}
                    onClick={() => setInstallmentFilter(f)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      installmentFilter === f
                        ? 'bg-primary text-white'
                        : 'bg-surface-raised text-text-secondary hover:text-text'
                    }`}
                  >
                    {f === 'active' ? 'Activas' : f === 'historical' ? 'Históricas' : 'Todas'}
                  </button>
                ))}
              </div>
            </div>

            {/* Bulk selection bar */}
            {someSelected && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-primary-subtle border-b border-border">
                <div className="flex items-center gap-4 flex-wrap">
                  <span className="text-sm font-semibold text-primary">
                    {selectedInstallments.size} cuota(s) seleccionada(s)
                  </span>
                  <span className="text-sm font-bold text-primary tabular-nums">
                    Total: {currencySymbol(selectedCard?.currency)} {selectedInstallmentsTotal.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors"
                    onClick={handleBulkMarkPaid}
                  >
                    <Check size={14} /> Confirmar pago
                  </button>
                  <button
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-surface text-sm font-medium text-text hover:bg-surface-raised transition-colors"
                    onClick={() => setSelectedInstallments(new Set())}
                  >
                    <X size={14} /> Cancelar
                  </button>
                </div>
              </div>
            )}

            {visibleInstallments.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <p className="text-text-secondary text-sm">
                  No hay cuotas {installmentFilter === 'active' ? 'activas' : installmentFilter === 'historical' ? 'históricas' : ''} para esta tarjeta
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b-2 border-primary">
                      <th className="py-3 px-3 text-center w-10">
                        {!isHistorical && (
                          <button
                            onClick={() => handleSelectAll(visibleInstallments)}
                            className={`flex items-center justify-center ${allSelected ? 'text-primary' : 'text-text-muted'}`}
                            title={allSelected ? 'Deseleccionar todo' : 'Seleccionar todo'}
                          >
                            {allSelected ? <CheckSquare size={18} /> : <Square size={18} />}
                          </button>
                        )}
                      </th>
                      <th className="text-left py-3 px-3 text-xs font-semibold text-text-secondary uppercase tracking-wide">Descripción</th>
                      <th className="text-center py-3 px-3 text-xs font-semibold text-text-secondary uppercase tracking-wide">Fecha compra</th>
                      <th className="text-center py-3 px-3 text-xs font-semibold text-text-secondary uppercase tracking-wide">Progreso</th>
                      <th className="text-right py-3 px-3 text-xs font-semibold text-text-secondary uppercase tracking-wide">Mensual</th>
                      <th className="text-right py-3 px-3 text-xs font-semibold text-text-secondary uppercase tracking-wide">Total</th>
                      {!isHistorical && <th className="text-right py-3 px-3 text-xs font-semibold text-text-secondary uppercase tracking-wide">Restante</th>}
                      {!isHistorical && <th className="text-center py-3 px-3 text-xs font-semibold text-text-secondary uppercase tracking-wide">Vencimiento</th>}
                      {isHistorical && <th className="text-center py-3 px-3 text-xs font-semibold text-text-secondary uppercase tracking-wide">Pagado con</th>}
                      {isHistorical && <th className="text-center py-3 px-3 text-xs font-semibold text-text-secondary uppercase tracking-wide">Fecha pago</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleInstallments.map(inst => {
                      const progress = ((inst.installmentNumber / inst.totalInstallments) * 100).toFixed(0);
                      const isSelected = selectedInstallments.has(inst.id);

                      return (
                        <tr
                          key={inst.id}
                          className={`border-b border-border transition-colors ${
                            isSelected ? 'bg-primary-subtle' : inst.paid ? 'bg-surface-raised opacity-60' : 'hover:bg-surface-raised'
                          } ${!inst.paid ? 'cursor-pointer' : ''}`}
                          onClick={() => !inst.paid && handleToggleSelectInstallment(inst.id)}
                        >
                          <td className="py-3 px-3 text-center" onClick={e => e.stopPropagation()}>
                            {inst.paid ? (
                              <button
                                onClick={() => handleToggleInstallmentPaid(inst)}
                                className="flex items-center justify-center mx-auto text-primary"
                                title="Marcar como no pagada"
                              >
                                <CheckSquare size={18} />
                              </button>
                            ) : (
                              <button
                                onClick={() => handleToggleSelectInstallment(inst.id)}
                                className={`flex items-center justify-center ${isSelected ? 'text-primary' : 'text-text-muted'}`}
                              >
                                {isSelected ? <CheckSquare size={18} /> : <Square size={18} />}
                              </button>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <span className="text-sm font-semibold text-text">{inst.description}</span>
                            {inst.paid && (
                              <span className="ml-2 text-xs text-primary font-normal">(Pagada)</span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-center text-xs text-text-secondary">
                            {inst.purchaseDate
                              ? new Date(inst.purchaseDate + 'T00:00:00').toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' })
                              : '—'}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex flex-col items-center gap-1">
                              <span className="text-xs font-semibold text-text">
                                {inst.installmentNumber} / {inst.totalInstallments}
                              </span>
                              <div className="w-20 h-1.5 bg-border rounded-full overflow-hidden">
                                <div className="h-full bg-primary rounded-full" style={{ width: `${progress}%` }} />
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums text-sm font-semibold text-text">
                            {currencySymbol(selectedCard?.currency)} {inst.monthlyAmount.toLocaleString()}
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums text-sm text-text-secondary">
                            {currencySymbol(selectedCard?.currency)} {inst.totalAmount.toLocaleString()}
                          </td>
                          {!isHistorical && (
                            <td className="py-3 px-3 text-right tabular-nums text-sm font-semibold text-accent">
                              {currencySymbol(selectedCard?.currency)} {inst.remainingAmount.toLocaleString()}
                            </td>
                          )}
                          {!isHistorical && (
                            <td className="py-3 px-3 text-center text-xs text-text-secondary">
                              {formatDDMMYYYY(inst.dueDate)}
                            </td>
                          )}
                          {isHistorical && (
                            <td className="py-3 px-3 text-center text-xs text-text-secondary">
                              {inst.paidWithDebitCardId
                                ? (debitCards.find(dc => dc.id === inst.paidWithDebitCardId)?.name || '—')
                                : <span className="text-text-muted">—</span>}
                            </td>
                          )}
                          {isHistorical && (
                            <td className="py-3 px-3 text-center text-xs text-text-secondary">
                              {inst.paidDate
                                ? new Date(inst.paidDate + 'T00:00:00').toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' })
                                : <span className="text-text-muted">—</span>}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })()}

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Total de tarjetas', value: filteredCards.length, format: 'count', color: 'text-text' },
          { label: 'Saldo pendiente', value: filteredCards.reduce((s, c) => s + (c.unpaidBalance || 0), 0), format: 'currency', color: 'text-expense' },
          { label: 'Crédito disponible', value: filteredCards.reduce((s, c) => s + (c.availableCredit || 0), 0), format: 'currency', color: 'text-income' },
        ].map(({ label, value, format, color }) => (
          <div key={label} className="bg-surface rounded-xl border border-border shadow-sm p-4">
            <p className="text-xs text-text-muted mb-1">{label}</p>
            <p className={`font-heading font-bold text-xl tabular-nums ${color}`}>
              {format === 'count' ? value : `S/ ${value.toLocaleString()}`}
            </p>
          </div>
        ))}
      </div>

      {/* Add/Edit Card Modal */}
      {showModal && (
        <Modal onClose={() => setShowModal(false)}>
          <div className="flex items-center justify-between p-5 border-b border-border">
            <h2 className="font-heading font-semibold text-lg text-text">
              {editingCard ? 'Editar tarjeta de crédito' : 'Nueva tarjeta de crédito'}
            </h2>
            <button
              onClick={() => setShowModal(false)}
              className="p-2 rounded-lg text-text-muted hover:bg-surface-raised hover:text-text transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          <div className="p-5 flex flex-col gap-4">
            <Field label="Nombre de la tarjeta *">
              <input
                type="text"
                value={cardForm.name}
                onChange={e => setCardForm({ ...cardForm, name: e.target.value })}
                placeholder="Ej.: Visa Platinum"
                className="input"
              />
            </Field>

            <Field label="Titular (participante) *">
              <select
                value={cardForm.participant_id}
                onChange={e => setCardForm({ ...cardForm, participant_id: e.target.value })}
                className="input"
              >
                <option value="">Seleccionar participante</option>
                {participants.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </Field>

            <Field label="Moneda *">
              <select
                value={cardForm.currency}
                onChange={e => setCardForm({ ...cardForm, currency: e.target.value })}
                className="input"
              >
                <option value="PEN">PEN — Soles</option>
                <option value="USD">USD — Dólares</option>
              </select>
            </Field>

            <Field label="Límite de crédito *" hint="Crédito máximo disponible en esta tarjeta">
              <input
                type="number"
                min="0"
                step="100"
                value={cardForm.credit_limit}
                onChange={e => setCardForm({ ...cardForm, credit_limit: parseInt(e.target.value) })}
                className="input"
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Día de cierre *" hint="Día del mes (1–31)">
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={cardForm.closing_day}
                  onChange={e => setCardForm({ ...cardForm, closing_day: parseInt(e.target.value) })}
                  className="input"
                />
              </Field>
              <Field label="Día de pago *" hint="Día del mes (1–31)">
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={cardForm.payment_day}
                  onChange={e => setCardForm({ ...cardForm, payment_day: parseInt(e.target.value) })}
                  className="input"
                />
              </Field>
            </div>

            <div className="flex gap-3 mt-2">
              <button
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors"
                onClick={handleSaveCard}
              >
                <Save size={16} /> Guardar
              </button>
              <button
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-lg border border-border bg-surface text-sm font-medium text-text hover:bg-surface-raised transition-colors"
                onClick={() => setShowModal(false)}
              >
                <X size={16} /> Cancelar
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Payment modal */}
      {showPaymentModal && (
        <Modal onClose={() => setShowPaymentModal(false)}>
          <div className="flex items-center justify-between p-5 border-b border-border">
            <h3 className="font-heading font-semibold text-lg text-text">Registrar pago al banco</h3>
            <button
              onClick={() => setShowPaymentModal(false)}
              className="p-2 rounded-lg text-text-muted hover:bg-surface-raised hover:text-text transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          <div className="p-5 flex flex-col gap-4">
            <p className="text-sm text-text-secondary">
              Este pago es una <strong>transferencia</strong> de tu cuenta de débito a la tarjeta de crédito.
              No cuenta como gasto nuevo — el gasto ya fue registrado cuando hiciste la compra.
            </p>

            <div className="flex justify-between items-center px-4 py-3 bg-primary-subtle rounded-lg">
              <span className="text-sm font-semibold text-text">
                {pendingPayment?.type === 'single' ? 'Monto de la cuota' : 'Total a pagar'}
              </span>
              <span className="font-heading font-bold text-lg tabular-nums text-primary">
                {currencySymbol(selectedCard?.currency)} {paymentPreviewTotal.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>

            <Field label="Cuenta de débito origen" hint="Si seleccionas una cuenta, su saldo se reducirá por el monto de la(s) cuota(s).">
              <select
                className="input"
                value={paymentForm.debit_card_id}
                onChange={e => setPaymentForm({ ...paymentForm, debit_card_id: e.target.value })}
              >
                <option value="">Sin registrar (solo marcar pagada)</option>
                {debitCards.map(dc => (
                  <option key={dc.id} value={dc.id}>
                    {dc.name} {dc.participant?.name ? `(${dc.participant.name})` : ''} — Saldo: {currencySymbol(dc.currency)} {parseFloat(dc.current_balance || 0).toLocaleString()}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Fecha del pago">
              <input
                type="date"
                className="input"
                value={paymentForm.paid_date}
                onChange={e => setPaymentForm({ ...paymentForm, paid_date: e.target.value })}
              />
            </Field>

            <div className="flex gap-3 mt-2">
              <button
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors"
                onClick={handleConfirmPayment}
              >
                <Check size={16} /> Confirmar pago
              </button>
              <button
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-lg border border-border bg-surface text-sm font-medium text-text hover:bg-surface-raised transition-colors"
                onClick={() => setShowPaymentModal(false)}
              >
                <X size={16} /> Cancelar
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
