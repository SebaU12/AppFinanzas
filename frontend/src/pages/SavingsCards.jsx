import { useState, useEffect } from 'react';
import { Landmark, Plus, Edit, Trash2, X, Save } from 'lucide-react';
import { savingsCardsApi, participantsApi } from '../services/api';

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

function Field({ label, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-semibold text-text">{label}</label>
      {children}
    </div>
  );
}

export default function SavingsCards() {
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
    last_four_digits: '',
    active: true,
    currency: 'PEN'
  });

  useEffect(() => {
    fetchSavingsCards();
    fetchParticipants();
  }, []);

  const fetchSavingsCards = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await savingsCardsApi.getAll(false);
      setCards(data);
    } catch (err) {
      console.error('Error fetching savings cards:', err);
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
    setCardForm({ name: '', participant_id: participants[0]?.id || '', last_four_digits: '', active: true, currency: 'PEN' });
    setEditingCard(null);
    setShowModal(true);
  };

  const handleEditCard = (card) => {
    setCardForm({ name: card.name, participant_id: card.participant_id, last_four_digits: card.last_four_digits || '', active: card.active, currency: card.currency || 'PEN' });
    setEditingCard(card);
    setShowModal(true);
  };

  const handleSaveCard = async () => {
    try {
      const payload = {
        name: cardForm.name,
        participant_id: cardForm.participant_id,
        active: cardForm.active,
        currency: cardForm.currency
      };
      if (cardForm.last_four_digits && cardForm.last_four_digits.trim() !== '') {
        payload.last_four_digits = cardForm.last_four_digits.trim();
      }
      if (editingCard) {
        await savingsCardsApi.update(editingCard.id, payload);
      } else {
        await savingsCardsApi.create(payload);
      }
      setShowModal(false);
      setEditingCard(null);
      await fetchSavingsCards();
    } catch (err) {
      console.error('Savings card error:', err);
      alert('Error al guardar la tarjeta de ahorro: ' + (err.message || JSON.stringify(err)));
    }
  };

  const handleDeleteCard = async (card) => {
    if (window.confirm(`¿Seguro que quieres eliminar ${card.name}?`)) {
      try {
        await savingsCardsApi.delete(card.id);
        await fetchSavingsCards();
      } catch (err) {
        alert('Error al eliminar la tarjeta de ahorro: ' + err.message);
      }
    }
  };

  if (loading) {
    return (
      <div className="p-4 md:p-6 max-w-7xl mx-auto pb-24 md:pb-6">
        <div className="flex items-center justify-center py-20">
          <p className="text-text-secondary">Cargando tarjetas de ahorro...</p>
        </div>
      </div>
    );
  }

  const filteredCards = cards.filter(card =>
    participantFilter === 'all' || card.participant?.name === participantFilter
  );
  const activeCards = filteredCards.filter(c => c.active);

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto pb-24 md:pb-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-6">
        <div>
          <h1 className="font-heading font-bold text-2xl text-text">Tarjetas de ahorro</h1>
          <p className="text-text-secondary text-sm mt-0.5">Registra tus cuentas de ahorro para gestionar transferencias</p>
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
          Nueva cuenta de ahorro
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
          <Landmark size={40} className="text-text-muted opacity-40 mb-3" />
          <h3 className="font-heading font-semibold text-text mb-1">Aún no hay cuentas de ahorro</h3>
          <p className="text-sm text-text-secondary mb-5">
            Registra tu primera cuenta de ahorro para usarla en transferencias
          </p>
          <button
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors"
            onClick={handleAddCard}
          >
            <Plus size={16} /> Agregar cuenta de ahorro
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
          {filteredCards.map(card => (
            <div
              key={card.id}
              className={`rounded-xl p-5 transition-all ${
                card.active ? 'bg-accent' : 'bg-text-secondary opacity-70'
              }`}
            >
              {/* Card header */}
              <div className="flex justify-between items-start mb-5">
                <div>
                  <p className="text-white/80 text-xs mb-1">{card.name}</p>
                  <p className="text-white font-mono font-semibold text-base tracking-widest">
                    {card.last_four_digits ? `•••• ${card.last_four_digits}` : 'Cuenta de ahorro'}
                  </p>
                </div>
                <Landmark size={28} className="text-white/70" />
              </div>

              {/* Info */}
              <div className="mb-4 space-y-1">
                <p className="text-white/70 text-xs">
                  Titular: <span className="text-white/90">{card.participant?.name || 'Desconocido'}</span>
                </p>
                <p className="text-white/70 text-xs">
                  Moneda: <span className="text-white/90">{card.currency}</span>
                </p>
              </div>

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
          ))}
        </div>
      )}

      {/* Summary stats */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: 'Total de cuentas', value: filteredCards.length, color: 'text-text' },
          { label: 'Cuentas activas',  value: activeCards.length,  color: 'text-primary' },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-surface rounded-xl border border-border shadow-sm p-4">
            <p className="text-xs text-text-muted mb-1">{label}</p>
            <p className={`font-heading font-bold text-xl ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Modal */}
      {showModal && (
        <Modal onClose={() => setShowModal(false)}>
          <div className="flex items-center justify-between p-5 border-b border-border">
            <h2 className="font-heading font-semibold text-lg text-text">
              {editingCard ? 'Editar cuenta de ahorro' : 'Nueva cuenta de ahorro'}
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
                placeholder="Ej.: Ahorros BCP, Cuenta AFP"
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
