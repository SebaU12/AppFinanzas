import { useState, useEffect } from 'react';
import { Wallet, Plus, Edit, Trash2, X, Save } from 'lucide-react';
import { debitCardsApi, participantsApi } from '../services/api';
import { currencySymbol } from '../utils/formatters';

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

export default function DebitCards() {
  const [cards, setCards] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [editingCard, setEditingCard] = useState(null);
  const [participantFilter, setParticipantFilter] = useState('all');
  const [cardForm, setCardForm] = useState({
    name: '',
    participant_id: '',
    initial_balance: 0,
    last_four_digits: '',
    active: true,
    currency: 'PEN'
  });

  useEffect(() => {
    fetchDebitCards();
    fetchParticipants();
  }, []);

  const fetchDebitCards = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await debitCardsApi.getAll();
      setCards(data);
    } catch (err) {
      console.error('Error fetching debit cards:', err);
      setError(err.message);
    } finally {
      setLoading(false);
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

  const handleAddCard = () => {
    setCardForm({ name: '', participant_id: participants[0]?.id || '', initial_balance: 0, last_four_digits: '', active: true, currency: 'PEN' });
    setEditingCard(null);
    setShowModal(true);
  };

  const handleEditCard = (card) => {
    setCardForm({ name: card.name, participant_id: card.participant_id, initial_balance: card.initial_balance, last_four_digits: card.last_four_digits || '', active: card.active, currency: card.currency || 'PEN' });
    setEditingCard(card);
    setShowModal(true);
  };

  const handleSaveCard = async () => {
    try {
      const payload = {
        name: cardForm.name,
        participant_id: cardForm.participant_id,
        initial_balance: parseFloat(cardForm.initial_balance) || 0,
        active: cardForm.active,
        currency: cardForm.currency
      };
      if (cardForm.last_four_digits && cardForm.last_four_digits.trim() !== '') {
        payload.last_four_digits = cardForm.last_four_digits.trim();
      }
      if (editingCard) {
        await debitCardsApi.update(editingCard.id, payload);
      } else {
        await debitCardsApi.create(payload);
      }
      setShowModal(false);
      setEditingCard(null);
      await fetchDebitCards();
    } catch (err) {
      console.error('Debit card error:', err);
      alert('Error al guardar la tarjeta/cuenta: ' + (err.message || JSON.stringify(err)));
    }
  };

  const handleDeleteCard = async (card) => {
    if (window.confirm(`¿Seguro que quieres eliminar ${card.name}?`)) {
      try {
        await debitCardsApi.delete(card.id);
        await fetchDebitCards();
      } catch (err) {
        alert('Error al eliminar la tarjeta/cuenta: ' + err.message);
      }
    }
  };

  if (loading) {
    return (
      <div className="p-4 md:p-6 max-w-7xl mx-auto pb-24 md:pb-6">
        <div className="flex items-center justify-center py-20">
          <p className="text-text-secondary">Cargando tarjetas de débito...</p>
        </div>
      </div>
    );
  }

  const filteredCards = cards.filter(card =>
    participantFilter === 'all' || card.participant?.name === participantFilter
  );
  const activeCards = filteredCards.filter(c => c.active);
  const totalBalance = filteredCards.reduce((sum, card) => sum + parseFloat(card.current_balance || 0), 0);

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto pb-24 md:pb-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-6">
        <div>
          <h1 className="font-heading font-bold text-2xl text-text">Tarjetas de débito y cuentas</h1>
          <p className="text-text-secondary text-sm mt-0.5">Controla tu dinero líquido y efectivo disponible</p>
          {error && (
            <div className="mt-2 px-3 py-2 bg-yellow-50 border border-warning rounded-lg text-sm text-warning">
              ⚠️ Error: {error}
            </div>
          )}
        </div>
        <button
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors"
          onClick={handleAddCard}
        >
          <Plus size={16} />
          Nueva cuenta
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
          onChange={e => setParticipantFilter(e.target.value)}
        >
          <option value="all">Todos los participantes</option>
          {participants.map(p => (
            <option key={p.id} value={p.name}>{p.name}</option>
          ))}
        </select>
      </div>

      {/* Cards grid */}
      {filteredCards.length === 0 ? (
        <div className="bg-surface rounded-xl border border-border shadow-sm flex flex-col items-center justify-center py-16 px-4 text-center mb-6">
          <Wallet size={40} className="text-text-muted opacity-40 mb-3" />
          <h3 className="font-heading font-semibold text-text mb-1">Aún no hay tarjetas de débito</h3>
          <p className="text-sm text-text-secondary mb-5">
            Crea tu primera cuenta bancaria o tarjeta de débito para controlar tu dinero líquido
          </p>
          <button
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors"
            onClick={handleAddCard}
          >
            <Plus size={16} /> Agregar cuenta
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
          {filteredCards.map(card => {
            const balance = parseFloat(card.current_balance || 0);
            const isNegative = balance < 0;

            return (
              <div
                key={card.id}
                className={`rounded-xl p-5 transition-all ${
                  card.active ? 'bg-primary' : 'bg-text-secondary opacity-70'
                }`}
              >
                {/* Card header */}
                <div className="flex justify-between items-start mb-5">
                  <div>
                    <p className="text-white/80 text-xs mb-1">{card.name}</p>
                    <p className="text-white font-mono font-semibold text-base tracking-widest">
                      {card.last_four_digits ? `•••• ${card.last_four_digits}` : 'Cuenta en efectivo'}
                    </p>
                  </div>
                  <Wallet size={28} className="text-white/70" />
                </div>

                {/* Balance */}
                <div className="mb-4">
                  <p className="text-white/70 text-xs mb-0.5">Saldo disponible</p>
                  <p className={`font-heading font-bold text-2xl tabular-nums ${isNegative ? 'text-red-200' : 'text-white'}`}>
                    {currencySymbol(card.currency)} {balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                </div>

                <p className="text-white/70 text-xs mb-4">
                  Titular: {card.participant?.name || 'Desconocido'}
                </p>

                {!card.active && (
                  <p className="text-white/60 text-xs text-center mb-3">Inactiva</p>
                )}

                {/* Actions */}
                <div className="flex gap-2">
                  <button
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white text-xs font-medium transition-colors"
                    onClick={() => handleEditCard(card)}
                  >
                    <Edit size={13} /> Editar
                  </button>
                  <button
                    className="inline-flex items-center justify-center p-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors"
                    onClick={() => handleDeleteCard(card)}
                    title="Eliminar"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Total de cuentas',      value: filteredCards.length,  format: 'count', color: 'text-text' },
          { label: 'Cuentas activas',       value: activeCards.length,    format: 'count', color: 'text-primary' },
          { label: 'Efectivo disponible',   value: totalBalance,          format: 'currency', color: totalBalance >= 0 ? 'text-income' : 'text-expense' },
        ].map(({ label, value, format, color }) => (
          <div key={label} className="bg-surface rounded-xl border border-border shadow-sm p-4">
            <p className="text-xs text-text-muted mb-1">{label}</p>
            <p className={`font-heading font-bold text-xl tabular-nums ${color}`}>
              {format === 'count' ? value : `S/ ${value.toLocaleString()}`}
            </p>
          </div>
        ))}
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <Modal onClose={() => setShowModal(false)}>
          <div className="flex items-center justify-between p-5 border-b border-border">
            <h2 className="font-heading font-semibold text-lg text-text">
              {editingCard ? 'Editar cuenta' : 'Nueva cuenta'}
            </h2>
            <button
              onClick={() => setShowModal(false)}
              className="p-2 rounded-lg text-text-muted hover:bg-surface-raised hover:text-text transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          <div className="p-5 flex flex-col gap-4">
            <Field label="Nombre de la cuenta *">
              <input
                type="text"
                value={cardForm.name}
                onChange={e => setCardForm({ ...cardForm, name: e.target.value })}
                placeholder="Ej.: Cuenta corriente, Ahorros"
                className="input"
              />
            </Field>

            <Field label="Titular *">
              <select
                value={cardForm.participant_id}
                onChange={e => setCardForm({ ...cardForm, participant_id: e.target.value })}
                className="input"
              >
                <option value="">Seleccionar titular</option>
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

            <Field label="Saldo inicial" hint="Saldo de inicio de esta cuenta">
              <input
                type="number"
                step="0.01"
                value={cardForm.initial_balance}
                onChange={e => setCardForm({ ...cardForm, initial_balance: e.target.value })}
                className="input"
              />
            </Field>

            <Field label="Últimos 4 dígitos (opcional)">
              <input
                type="text"
                maxLength="4"
                value={cardForm.last_four_digits}
                onChange={e => setCardForm({ ...cardForm, last_four_digits: e.target.value })}
                placeholder="1234"
                className="input"
              />
            </Field>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                id="active"
                checked={cardForm.active}
                onChange={e => setCardForm({ ...cardForm, active: e.target.checked })}
                className="w-4 h-4 accent-primary"
              />
              <span className="text-sm font-medium text-text">Activa</span>
            </label>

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
    </div>
  );
}
