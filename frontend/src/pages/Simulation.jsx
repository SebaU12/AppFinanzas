import { useState, useEffect } from 'react';
import { Calculator, Plus, Trash2, TrendingDown, AlertCircle, X, Pencil } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { simulationApi, categoriesApi, participantsApi, creditCardsApi } from '../services/api';
import { getChartColors } from '../utils/chartTheme';

const MONTHS = [
  { value: '01', label: 'Enero' }, { value: '02', label: 'Febrero' },
  { value: '03', label: 'Marzo' }, { value: '04', label: 'Abril' },
  { value: '05', label: 'Mayo' }, { value: '06', label: 'Junio' },
  { value: '07', label: 'Julio' }, { value: '08', label: 'Agosto' },
  { value: '09', label: 'Septiembre' }, { value: '10', label: 'Octubre' },
  { value: '11', label: 'Noviembre' }, { value: '12', label: 'Diciembre' },
];
const NOW_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 4 }, (_, i) => NOW_YEAR + i);

const EMPTY_FORM = {
  description: '',
  amount: '',
  expected_month: '',
  expected_year: '',
  category_id: '',
  participant_id: '',
  payment_method: 'cash',
  card_id: '',
  installment_count: '',
};

export default function Simulation() {
  const [purchases, setPurchases] = useState([]);
  const [simulationResult, setSimulationResult] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [categoryStep, setCategoryStep] = useState(1);
  const [selectedParentCategory, setSelectedParentCategory] = useState(null);
  const [editingId, setEditingId] = useState(null);

  // Form selects data
  const [categories, setCategories] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [creditCards, setCreditCards] = useState([]);

  useEffect(() => {
    fetchAll();
    fetchFormData();
  }, []);

  const fetchAll = async () => {
    try {
      setLoading(true);
      setError(null);
      const raw = await simulationApi.getAll();
      setPurchases(raw.map(mapPurchase));
      if (raw.length > 0) {
        const sim = await simulationApi.simulate();
        setSimulationResult(sim);
      } else {
        setSimulationResult(null);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchFormData = async () => {
    try {
      const [cats, parts, cards] = await Promise.all([
        categoriesApi.getAll(),
        participantsApi.getAll(),
        creditCardsApi.getAll(),
      ]);
      setCategories(cats.filter(c => c.type === 'expense'));
      setParticipants(parts);
      setCreditCards(cards);
    } catch (_) {
      // non-blocking — form just won't have select options
    }
  };

  const mapPurchase = (p) => ({
    id: p.id,
    description: p.description,
    totalAmount: parseFloat(p.amount),
    installments: p.installment_count || 1,
    startMonth: p.expected_date ? p.expected_date.substring(0, 7) : '',
    category_id: p.category_id,
    monthlyAmount: Math.round((parseFloat(p.amount) / (p.installment_count || 1)) * 100) / 100,
    currency: p.currency || 'PEN',
    participant_id: p.participant_id,
    payment_method: p.payment_method,
    card_id: p.card_id || '',
    expected_date: p.expected_date,
    converted_to_transaction: p.converted_to_transaction,
  });

  const handleRunSimulation = async () => {
    try {
      setLoading(true);
      const sim = await simulationApi.simulate();
      setSimulationResult(sim);
    } catch (err) {
      setError('Error al ejecutar la simulación: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await simulationApi.delete(id);
      await fetchAll();
    } catch (err) {
      setError('Error al eliminar: ' + err.message);
    }
  };

  const handleEdit = (p) => {
    const catYear = p.expected_date ? p.expected_date.split('-')[0] : '';
    const catMonth = p.expected_date ? p.expected_date.split('-')[1] : '';
    const selectedCat = categories.find(c => c.id === p.category_id);
    if (selectedCat) {
      if (selectedCat.parent_id) {
        const parentCat = categories.find(c => c.id === selectedCat.parent_id);
        setSelectedParentCategory(parentCat || null);
      } else {
        setSelectedParentCategory(selectedCat);
      }
      setCategoryStep(2);
    }
    setForm({
      description: p.description,
      amount: String(p.totalAmount),
      expected_month: catMonth,
      expected_year: catYear,
      category_id: p.category_id,
      participant_id: p.participant_id,
      payment_method: p.payment_method,
      card_id: p.card_id || '',
      installment_count: p.installments > 1 ? String(p.installments) : '',
    });
    setEditingId(p.id);
    setShowForm(true);
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    if (name === 'payment_method') {
      setForm(prev => ({
        ...prev,
        payment_method: value,
        ...(value !== 'credit' ? { card_id: '', installment_count: '' } : {}),
      }));
    } else if (name === 'participant_id') {
      setForm(prev => ({ ...prev, participant_id: value, card_id: '' }));
    } else {
      setForm(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    setFormLoading(true);
    if (!form.category_id) {
      setFormError('Por favor selecciona una categoría.');
      setFormLoading(false);
      return;
    }
    try {
      const payload = {
        description: form.description,
        amount: parseFloat(form.amount),
        expected_date: `${form.expected_year}-${form.expected_month}-01`,
        category_id: form.category_id,
        participant_id: form.participant_id,
        payment_method: form.payment_method,
        ...(form.payment_method === 'credit' && {
          card_id: form.card_id,
          installment_count: parseInt(form.installment_count),
        }),
      };
      if (editingId) {
        await simulationApi.update(editingId, payload);
      } else {
        await simulationApi.create(payload);
      }
      setForm(EMPTY_FORM);
      setCategoryStep(1);
      setSelectedParentCategory(null);
      setEditingId(null);
      setShowForm(false);
      await fetchAll();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setFormLoading(false);
    }
  };

  const affordabilityColor = (status) => {
    if (status === 'safe') return 'text-income';
    if (status === 'warning') return 'text-warning';
    return 'text-expense';
  };

  const affordabilityLabel = (status) => {
    if (status === 'safe') return 'Seguro';
    if (status === 'warning') return 'Atención';
    return 'Riesgo alto';
  };

  // Category chip helpers
  const visibleParents = categories.filter(c => {
    if (c.parent_id !== null) return false;
    if (form.payment_method !== 'credit') return true;
    return c.allows_credit || categories.some(s => s.parent_id === c.id && s.allows_credit);
  });
  const getVisibleSubcats = (parentId) => {
    const all = categories.filter(c => c.parent_id === parentId);
    if (form.payment_method !== 'credit') return all;
    return all.filter(c => c.allows_credit);
  };

  if (loading) {
    return (
      <div className="p-4 md:p-6 max-w-7xl mx-auto pb-24 md:pb-6">
        <div className="flex items-center justify-center py-20">
          <p className="text-text-secondary">Cargando simulación...</p>
        </div>
      </div>
    );
  }

  const C = getChartColors();

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto pb-24 md:pb-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-6">
        <div>
          <h1 className="font-heading font-bold text-2xl text-text">Simulación de compras</h1>
          <p className="text-text-secondary text-sm mt-0.5">Planifica compras futuras y mira su impacto en el flujo de caja</p>
          {error && (
            <div className="mt-2 px-3 py-2 bg-yellow-50 border border-warning rounded-lg text-sm text-warning">
              {error}
            </div>
          )}
        </div>
        <div className="flex gap-2 flex-wrap">
          {purchases.length > 0 && (
            <button
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-border bg-surface text-sm font-medium text-text hover:bg-surface-raised transition-colors"
              onClick={handleRunSimulation}
            >
              <Calculator size={16} />
              Recalcular
            </button>
          )}
          <button
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors"
            onClick={() => setShowForm(true)}
          >
            <Plus size={16} />
            Agregar compra
          </button>
        </div>
      </div>

      {/* Add form modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-surface rounded-2xl border border-border shadow-xl w-full max-w-lg">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <h2 className="font-heading font-semibold text-base text-text">{editingId ? 'Editar compra' : 'Nueva compra esperada'}</h2>
              <button
                onClick={() => { setShowForm(false); setForm(EMPTY_FORM); setFormError(null); setCategoryStep(1); setSelectedParentCategory(null); setEditingId(null); }}
                className="p-1.5 rounded-lg text-text-muted hover:bg-surface-raised transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleFormSubmit} className="p-5 space-y-4">
              {formError && (
                <div className="px-3 py-2 bg-red-50 border border-expense rounded-lg text-sm text-expense">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wide mb-1.5">Descripción</label>
                <input
                  type="text"
                  name="description"
                  value={form.description}
                  onChange={handleFormChange}
                  required
                  placeholder="Ej: Laptop nueva"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wide mb-1.5">Monto (S/)</label>
                  <input
                    type="number"
                    name="amount"
                    value={form.amount}
                    onChange={handleFormChange}
                    required
                    min="0.01"
                    step="0.01"
                    placeholder="0.00"
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wide mb-1.5">Mes de compra</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      name="expected_month"
                      value={form.expected_month}
                      onChange={handleFormChange}
                      required
                      className="w-full px-2 py-2 rounded-lg border border-border bg-background text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
                    >
                      <option value="">Mes</option>
                      {MONTHS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                    </select>
                    <select
                      name="expected_year"
                      value={form.expected_year}
                      onChange={handleFormChange}
                      required
                      className="w-full px-2 py-2 rounded-lg border border-border bg-background text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
                    >
                      <option value="">Año</option>
                      {YEARS.map(y => <option key={y} value={String(y)}>{y}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              {/* Category chip selector */}
              <div>
                <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wide mb-1.5">Categoría</label>
                {categoryStep === 1 && (
                  <div className="flex flex-wrap gap-2">
                    {visibleParents.length === 0 ? (
                      <p className="text-sm text-text-muted">No hay categorías disponibles.</p>
                    ) : visibleParents.map(parent => (
                      <button
                        key={parent.id}
                        type="button"
                        onClick={() => {
                          const subcats = getVisibleSubcats(parent.id);
                          setSelectedParentCategory(parent);
                          if (subcats.length === 0) setForm(prev => ({ ...prev, category_id: parent.id }));
                          setCategoryStep(2);
                        }}
                        className="inline-flex flex-col items-start px-3 py-2 border rounded-lg text-sm font-medium transition-colors min-h-[44px] border-border bg-surface text-text hover:border-primary hover:text-primary hover:bg-primary-subtle"
                      >
                        {parent.name}
                        <span className="text-[11px] font-normal text-text-muted">Gasto</span>
                      </button>
                    ))}
                  </div>
                )}
                {categoryStep === 2 && selectedParentCategory && (() => {
                  const subcats = getVisibleSubcats(selectedParentCategory.id);
                  return (
                    <div>
                      <button
                        type="button"
                        onClick={() => { setCategoryStep(1); setSelectedParentCategory(null); setForm(prev => ({ ...prev, category_id: '' })); }}
                        className="inline-flex items-center gap-1 mb-3 text-sm text-text-secondary hover:text-text transition-colors"
                      >
                        ← {selectedParentCategory.name}
                      </button>
                      {subcats.length === 0 ? (
                        <div className="px-3 py-2 border-2 border-primary rounded-lg bg-primary-subtle text-primary font-semibold text-sm">
                          ✓ {selectedParentCategory.name}
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setForm(prev => ({ ...prev, category_id: selectedParentCategory.id }))}
                            className={`px-3 py-2 rounded-lg border text-sm font-medium transition-colors min-h-[40px] ${
                              form.category_id === selectedParentCategory.id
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
                              onClick={() => setForm(prev => ({ ...prev, category_id: s.id }))}
                              className={`px-3 py-2 rounded-lg border text-sm font-medium transition-colors min-h-[40px] ${
                                form.category_id === s.id
                                  ? 'bg-primary text-white border-primary'
                                  : 'bg-surface border-border text-text hover:border-primary hover:text-primary'
                              }`}
                            >
                              {s.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wide mb-1.5">Participante</label>
                <select
                  name="participant_id"
                  value={form.participant_id}
                  onChange={handleFormChange}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
                >
                  <option value="">Seleccionar...</option>
                  {participants.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wide mb-1.5">Método de pago</label>
                <select
                  name="payment_method"
                  value={form.payment_method}
                  onChange={handleFormChange}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
                >
                  <option value="cash">Efectivo</option>
                  <option value="debit">Débito</option>
                  <option value="credit">Crédito (cuotas)</option>
                </select>
              </div>

              {form.payment_method === 'credit' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wide mb-1.5">Tarjeta de crédito</label>
                    <select
                      name="card_id"
                      value={form.card_id}
                      onChange={handleFormChange}
                      required
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
                    >
                      <option value="">Seleccionar...</option>
                      {creditCards
                        .filter(c => !form.participant_id || String(c.participant_id) === String(form.participant_id))
                        .map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wide mb-1.5">Cuotas</label>
                    <input
                      type="number"
                      name="installment_count"
                      value={form.installment_count}
                      onChange={handleFormChange}
                      required
                      min="2"
                      max="36"
                      placeholder="Ej: 6"
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => { setShowForm(false); setForm(EMPTY_FORM); setFormError(null); setCategoryStep(1); setSelectedParentCategory(null); setEditingId(null); }}
                  className="flex-1 px-4 py-2.5 rounded-lg border border-border text-sm font-medium text-text hover:bg-surface-raised transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors disabled:opacity-50"
                >
                  {formLoading ? 'Guardando...' : editingId ? 'Actualizar' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Expected purchases list */}
      <div className="bg-surface rounded-xl border border-border shadow-sm mb-6">
        <div className="p-5 border-b border-border">
          <h3 className="font-heading font-semibold text-base text-text">Compras planificadas</h3>
        </div>

        {purchases.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
            <Calculator size={36} className="text-text-muted opacity-40 mb-3" />
            <p className="text-text-secondary text-sm">
              No hay compras planificadas. Agrega una para ver el impacto en tu flujo de caja.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b-2 border-primary">
                  <th className="text-left py-3 pl-5 pr-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Descripción</th>
                  <th className="text-left py-3 px-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Categoría</th>
                  <th className="text-right py-3 px-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Total</th>
                  <th className="text-center py-3 px-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Cuotas</th>
                  <th className="text-right py-3 px-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Mensual</th>
                  <th className="text-center py-3 px-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Inicio</th>
                  <th className="text-center py-3 px-4 text-xs font-semibold text-text-secondary uppercase tracking-wide"></th>
                </tr>
              </thead>
              <tbody>
                {purchases.map(p => (
                  <tr key={p.id} className="border-b border-border hover:bg-surface-raised">
                    <td className="py-3 pl-5 pr-4 font-semibold text-sm text-text">{p.description}</td>
                    <td className="py-3 px-4 text-sm text-text-secondary">
                      {categories.find(c => c.id === p.category_id)?.name || '—'}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-sm font-semibold text-text">
                      {p.currency === 'USD' ? '$' : 'S/'} {p.totalAmount.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-center text-sm text-text-secondary">
                      {p.installments}x
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-sm font-semibold text-accent">
                      {p.currency === 'USD' ? '$' : 'S/'} {p.monthlyAmount.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-center text-sm text-text-secondary">
                      {p.startMonth
                        ? new Date(p.startMonth + '-02').toLocaleDateString('es-PE', { month: 'short', year: 'numeric' })
                        : '—'}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1">
                        {!p.converted_to_transaction && (
                          <button
                            onClick={() => handleEdit(p)}
                            className="p-1.5 rounded-lg text-text-muted hover:bg-surface-raised hover:text-text transition-colors"
                            title="Editar"
                          >
                            <Pencil size={16} />
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(p.id)}
                          className="p-1.5 rounded-lg text-text-muted hover:bg-expense-subtle hover:text-expense transition-colors"
                          title="Eliminar"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Simulation results */}
      {simulationResult && simulationResult.projectedMonths.length > 0 && (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
            <div className="bg-surface rounded-xl border border-border shadow-sm p-4">
              <p className="text-xs text-text-muted mb-1">Deuda adicional total</p>
              <p className="font-heading font-bold text-xl tabular-nums text-expense">
                S/ {simulationResult.totalAdditionalDebt.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="bg-surface rounded-xl border border-border shadow-sm p-4">
              <p className="text-xs text-text-muted mb-1">Promedio mensual adicional</p>
              <p className="font-heading font-bold text-xl tabular-nums text-accent">
                S/ {simulationResult.monthlyAverageIncrease.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="bg-surface rounded-xl border border-border shadow-sm p-4">
              <p className="text-xs text-text-muted mb-1">Asequibilidad</p>
              <p className={`font-heading font-bold text-xl ${affordabilityColor(simulationResult.affordabilityStatus)}`}>
                {affordabilityLabel(simulationResult.affordabilityStatus)}
              </p>
            </div>
          </div>

          {/* Warning alert */}
          {simulationResult.affordabilityStatus !== 'safe' && (
            <div className="flex gap-3 items-start px-4 py-4 bg-yellow-50 border border-warning rounded-xl mb-6">
              <AlertCircle size={20} className="text-warning flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="font-semibold text-sm text-warning mb-1">
                  {simulationResult.affordabilityStatus === 'danger'
                    ? 'Alto impacto en el presupuesto'
                    : 'Impacto moderado en el presupuesto'}
                </h4>
                <p className="text-sm text-warning/80">
                  {simulationResult.affordabilityStatus === 'danger'
                    ? 'Estas compras excederán el presupuesto en la mayoría de los meses proyectados. Considera redistribuirlas o aumentar el presupuesto.'
                    : 'Algunos meses proyectados superan el presupuesto. Revisa el detalle mes a mes antes de comprometerte.'}
                </p>
              </div>
            </div>
          )}

          {/* Projection chart */}
          <div className="bg-surface rounded-xl border border-border shadow-sm p-5 mb-6">
            <h3 className="font-heading font-semibold text-base text-text mb-5">
              Proyección de flujo de caja
            </h3>
            <ResponsiveContainer width="100%" height={320}>
              <LineChart data={simulationResult.projectedMonths}>
                <CartesianGrid strokeDasharray="3 3" stroke={C.grid} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: C.axisFill }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: C.axisFill }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: '0.5rem', fontSize: '0.875rem' }}
                  formatter={(value) => `S/ ${value.toLocaleString('es-PE', { minimumFractionDigits: 2 })}`}
                />
                <Legend wrapperStyle={{ fontSize: '0.875rem' }} />
                <Line
                  type="monotone"
                  dataKey="baseline"
                  stroke={C.primary}
                  strokeWidth={2}
                  dot={{ fill: C.primary, r: 3 }}
                  name="Gasto base"
                />
                <Line
                  type="monotone"
                  dataKey="withPurchases"
                  stroke={C.accent}
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={{ fill: C.accent, r: 3 }}
                  name="Con compras planificadas"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Monthly breakdown */}
          <div className="bg-surface rounded-xl border border-border shadow-sm">
            <div className="p-5 border-b border-border">
              <h3 className="font-heading font-semibold text-base text-text">Detalle mensual</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b-2 border-primary">
                    <th className="text-left py-3 pl-5 pr-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Mes</th>
                    <th className="text-right py-3 px-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Gasto base</th>
                    <th className="text-right py-3 px-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Con compras</th>
                    <th className="text-right py-3 px-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Incremento</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Compras del mes</th>
                    <th className="text-center py-3 px-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {simulationResult.projectedMonths.map((m, idx) => (
                    <tr key={idx} className="border-b border-border hover:bg-surface-raised">
                      <td className="py-3 pl-5 pr-4 font-semibold text-sm text-text">{m.month}</td>
                      <td className="py-3 px-4 text-right tabular-nums text-sm text-text-secondary">
                        S/ {m.baseline.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-sm font-semibold text-accent">
                        S/ {m.withPurchases.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-sm font-semibold text-expense">
                        {m.installmentsDetail.length > 0
                          ? `S/ ${Math.abs(m.difference).toLocaleString('es-PE', { minimumFractionDigits: 2 })}`
                          : '—'}
                      </td>
                      <td className="py-3 px-4 text-sm text-text-secondary">
                        {m.installmentsDetail.length > 0
                          ? m.installmentsDetail.map(d => d.description).join(', ')
                          : '—'}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {m.installmentsDetail.length === 0 ? (
                          <span className="text-xs text-text-muted">Sin impacto</span>
                        ) : m.overBudget ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-expense">
                            <TrendingDown size={13} />
                            Excede
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-income">OK</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
