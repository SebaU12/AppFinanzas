import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Users, Tag, DollarSign, Plus, Edit2, Trash2, Save, X } from 'lucide-react';

const MONTHS = [
  { value: '01', label: 'Enero' },  { value: '02', label: 'Febrero' },
  { value: '03', label: 'Marzo' },  { value: '04', label: 'Abril' },
  { value: '05', label: 'Mayo' },   { value: '06', label: 'Junio' },
  { value: '07', label: 'Julio' },  { value: '08', label: 'Agosto' },
  { value: '09', label: 'Septiembre' }, { value: '10', label: 'Octubre' },
  { value: '11', label: 'Noviembre' },  { value: '12', label: 'Diciembre' },
];
const NOW = new Date();
const RATE_YEARS = Array.from({ length: 5 }, (_, i) => NOW.getFullYear() - 2 + i);

const EMPTY_CAT = { name: '', type: 'expense', is_personal: false, allows_credit: true, parent_id: null };

function Badge({ variant, children }) {
  const styles = {
    income:  'bg-primary-subtle text-primary',
    expense: 'bg-expense-subtle text-expense',
    warning: 'bg-yellow-50 text-warning',
    info:    'bg-blue-50 text-accent',
  };
  return (
    <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${styles[variant] || styles.info}`}>
      {children}
    </span>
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

export default function Settings() {
  const [activeTab, setActiveTab] = useState('participants');
  const [participants, setParticipants] = useState([]);
  const [categories, setCategories] = useState([]);
  const [exchangeRates, setExchangeRates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Participant form
  const [showParticipantForm, setShowParticipantForm] = useState(false);
  const [editingParticipant, setEditingParticipant] = useState(null);
  const [participantForm, setParticipantForm] = useState({ name: '', default_percentage: 50 });

  // Category form — catFormState: null | { mode: 'new-root'|'new-sub'|'edit', parentId?, categoryId? }
  const [catFormState, setCatFormState] = useState(null);
  const [categoryForm, setCategoryForm] = useState(EMPTY_CAT);

  // Exchange rate form
  const [showRateForm, setShowRateForm] = useState(false);
  const [editingRate, setEditingRate] = useState(null);
  const [rateForm, setRateForm] = useState({ month: '', year: '', rate: '' });

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [p, c, r] = await Promise.all([
        api.getParticipants(),
        api.getCategories(),
        api.getExchangeRates(),
      ]);
      setParticipants(p);
      setCategories(c);
      setExchangeRates(r);
    } catch (err) {
      setError('Error al cargar los datos de configuración');
    } finally {
      setLoading(false);
    }
  };

  // ── Participants ──────────────────────────────────────────────────
  const openAddParticipant = () => {
    setParticipantForm({ name: '', default_percentage: 50 });
    setEditingParticipant(null);
    setShowParticipantForm(true);
  };
  const openEditParticipant = (p) => {
    setParticipantForm({ name: p.name, default_percentage: p.default_percentage });
    setEditingParticipant(p);
    setShowParticipantForm(true);
  };
  const handleSaveParticipant = async () => {
    try {
      if (editingParticipant) {
        await api.updateParticipant(editingParticipant.id, participantForm);
      } else {
        await api.createParticipant(participantForm);
      }
      await loadData();
      setShowParticipantForm(false);
      setEditingParticipant(null);
    } catch (err) { alert('Error: ' + err.message); }
  };
  const handleDeleteParticipant = async (id) => {
    if (!window.confirm('¿Eliminar este participante? Esta acción no se puede deshacer.')) return;
    try { await api.deleteParticipant(id); await loadData(); }
    catch (err) { alert('Error: ' + err.message); }
  };

  // ── Categories ────────────────────────────────────────────────────
  const closeCatForm = () => setCatFormState(null);

  const openAddRootCategory = () => {
    setCategoryForm(EMPTY_CAT);
    setCatFormState({ mode: 'new-root' });
  };
  const openAddSubCategory = (parentId) => {
    setCategoryForm({ ...EMPTY_CAT, parent_id: parentId });
    setCatFormState({ mode: 'new-sub', parentId });
  };
  const openEditCategory = (c) => {
    setCategoryForm({ name: c.name, type: c.type, is_personal: c.is_personal, allows_credit: c.allows_credit, parent_id: c.parent_id || null });
    setCatFormState({ mode: 'edit', categoryId: c.id, parentId: c.parent_id || null });
  };
  const handleSaveCategory = async () => {
    try {
      if (catFormState?.mode === 'edit') {
        await api.updateCategory(catFormState.categoryId, categoryForm);
      } else {
        await api.createCategory(categoryForm);
      }
      await loadData();
      setCatFormState(null);
    } catch (err) { alert('Error: ' + err.message); }
  };
  const handleDeleteCategory = async (id) => {
    if (!window.confirm('¿Eliminar esta categoría? Esto puede afectar transacciones existentes.')) return;
    try { await api.deleteCategory(id); await loadData(); }
    catch (err) { alert('Error: ' + err.message); }
  };

  // ── Exchange rates ────────────────────────────────────────────────
  const openAddRate = () => {
    setRateForm({
      month: String(NOW.getMonth() + 1).padStart(2, '0'),
      year: String(NOW.getFullYear()),
      rate: '',
    });
    setEditingRate(null);
    setShowRateForm(true);
  };
  const openEditRate = (r) => {
    const [yr, mo] = r.month.split('-');
    setRateForm({ month: mo, year: yr, rate: String(r.rate) });
    setEditingRate(r);
    setShowRateForm(true);
  };
  const handleSaveRate = async () => {
    try {
      await api.upsertExchangeRate({
        month: `${rateForm.year}-${rateForm.month}`,
        from_currency: 'USD',
        to_currency: 'PEN',
        rate: parseFloat(rateForm.rate),
      });
      await loadData();
      setShowRateForm(false);
      setEditingRate(null);
    } catch (err) { alert('Error: ' + err.message); }
  };
  const handleDeleteRate = async (id) => {
    if (!window.confirm('¿Eliminar este tipo de cambio?')) return;
    try { await api.deleteExchangeRate(id); await loadData(); }
    catch (err) { alert('Error: ' + err.message); }
  };

  if (loading) {
    return (
      <div className="p-4 md:p-6 max-w-7xl mx-auto pb-24 md:pb-6">
        <div className="flex items-center justify-center py-20">
          <p className="text-text-secondary">Cargando configuración...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 md:p-6 max-w-7xl mx-auto pb-24 md:pb-6">
        <div className="px-4 py-3 bg-expense-subtle border border-expense rounded-lg text-sm text-expense">{error}</div>
      </div>
    );
  }

  const tabs = [
    { id: 'participants', label: 'Participantes',   icon: Users },
    { id: 'categories',  label: 'Categorías',       icon: Tag },
    { id: 'rates',       label: 'Tipos de cambio',  icon: DollarSign },
  ];

  const inputCls = 'w-full px-3 py-2 rounded-lg border border-border bg-background text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30';
  const btnPrimary = 'inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors';
  const btnSecondary = 'inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-border bg-surface text-sm font-medium text-text hover:bg-surface-raised transition-colors';
  const btnIcon = 'p-1.5 rounded-lg text-text-muted hover:bg-surface-raised hover:text-text transition-colors';
  const btnIconDanger = 'p-1.5 rounded-lg text-text-muted hover:bg-expense-subtle hover:text-expense transition-colors';

  // Inline category form renderer (used in multiple positions)
  const renderCatForm = (title) => (
    <div className="bg-surface-raised border border-border rounded-xl p-4 mx-5 my-2 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h4 className="font-semibold text-sm text-text">{title}</h4>
        <button onClick={closeCatForm} className="p-1 rounded-lg text-text-muted hover:text-text transition-colors">
          <X size={16} />
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Nombre *">
          <input
            type="text"
            value={categoryForm.name}
            onChange={e => setCategoryForm({ ...categoryForm, name: e.target.value })}
            placeholder="Nombre de la categoría"
            className={inputCls}
            autoFocus
          />
        </Field>
        <Field label="Categoría padre">
          <select
            value={categoryForm.parent_id || ''}
            onChange={e => setCategoryForm({ ...categoryForm, parent_id: e.target.value || null })}
            className={inputCls}
          >
            <option value="">Sin padre (raíz)</option>
            {categories
              .filter(c => !c.parent_id && (!catFormState?.categoryId || c.id !== catFormState.categoryId))
              .map(c => <option key={c.id} value={c.id}>{c.name}</option>)
            }
          </select>
        </Field>
        <Field label="Tipo *">
          <select
            value={categoryForm.type}
            onChange={e => setCategoryForm({ ...categoryForm, type: e.target.value })}
            className={inputCls}
          >
            <option value="income">Ingreso</option>
            <option value="expense">Gasto</option>
          </select>
        </Field>
        <div className="flex flex-col gap-2 justify-end pb-0.5">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={categoryForm.is_personal}
              onChange={e => setCategoryForm({ ...categoryForm, is_personal: e.target.checked })}
              className="w-4 h-4 accent-primary"
            />
            <span className="text-sm text-text">Personal (excluir de reembolsos)</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={categoryForm.allows_credit}
              onChange={e => setCategoryForm({ ...categoryForm, allows_credit: e.target.checked })}
              className="w-4 h-4 accent-primary"
            />
            <span className="text-sm text-text">Permitir tarjeta de crédito</span>
          </label>
        </div>
      </div>
      <div className="flex gap-2">
        <button className={btnPrimary} onClick={handleSaveCategory}>
          <Save size={15} /> {catFormState?.mode === 'edit' ? 'Actualizar' : 'Guardar'}
        </button>
        <button className={btnSecondary} onClick={closeCatForm}>
          Cancelar
        </button>
      </div>
    </div>
  );

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto pb-24 md:pb-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="font-heading font-bold text-2xl text-text">Configuración</h1>
        <p className="text-text-secondary text-sm mt-0.5">
          Administra participantes, categorías y la configuración de la aplicación
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 mb-6 border-b border-border overflow-x-auto">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap -mb-px ${
              activeTab === id
                ? 'border-primary text-primary'
                : 'border-transparent text-text-secondary hover:text-text hover:border-border-strong'
            }`}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>

      {/* ── Participants ── */}
      {activeTab === 'participants' && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading font-semibold text-lg text-text">Participantes</h2>
            <button className={btnPrimary} onClick={openAddParticipant}>
              <Plus size={15} /> Agregar participante
            </button>
          </div>

          {showParticipantForm && (
            <div className="bg-surface-raised rounded-xl border border-border p-5 mb-4 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-semibold text-base text-text">
                  {editingParticipant ? 'Editar participante' : 'Nuevo participante'}
                </h3>
                <button
                  onClick={() => { setShowParticipantForm(false); setEditingParticipant(null); }}
                  className="p-1.5 rounded-lg text-text-muted hover:text-text transition-colors"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Nombre *">
                  <input
                    type="text"
                    value={participantForm.name}
                    onChange={e => setParticipantForm({ ...participantForm, name: e.target.value })}
                    placeholder="Nombre del participante"
                    className={inputCls}
                    autoFocus
                  />
                </Field>
                <Field label="% de reembolso por defecto *" hint="Porcentaje en gastos compartidos (0–100)">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={participantForm.default_percentage}
                    onChange={e => setParticipantForm({ ...participantForm, default_percentage: parseFloat(e.target.value) })}
                    className={inputCls}
                  />
                </Field>
              </div>
              <div className="flex gap-3">
                <button className={btnPrimary} onClick={handleSaveParticipant}>
                  <Save size={15} /> {editingParticipant ? 'Actualizar' : 'Guardar'}
                </button>
                <button className={btnSecondary} onClick={() => { setShowParticipantForm(false); setEditingParticipant(null); }}>
                  Cancelar
                </button>
              </div>
            </div>
          )}

          <div className="bg-surface rounded-xl border border-border shadow-sm divide-y divide-border">
            {participants.length === 0 ? (
              <div className="py-10 text-center text-sm text-text-secondary">
                No hay participantes. Agrega uno para empezar.
              </div>
            ) : participants.map(p => (
              <div key={p.id} className="flex items-center justify-between gap-4 px-5 py-4">
                <div>
                  <p className="font-semibold text-sm text-text">{p.name}</p>
                  <p className="text-xs text-text-muted mt-0.5">Reembolso por defecto: {p.default_percentage}%</p>
                </div>
                <div className="flex gap-1">
                  <button className={btnIcon} onClick={() => openEditParticipant(p)} title="Editar"><Edit2 size={15} /></button>
                  <button className={btnIconDanger} onClick={() => handleDeleteParticipant(p.id)} title="Eliminar"><Trash2 size={15} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Categories ── */}
      {activeTab === 'categories' && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading font-semibold text-lg text-text">Categorías</h2>
            <button className={btnPrimary} onClick={openAddRootCategory}>
              <Plus size={15} /> Agregar categoría
            </button>
          </div>

          {/* Top form — only for new root category */}
          {catFormState?.mode === 'new-root' && (
            <div className="mb-4">
              {renderCatForm('Nueva categoría')}
            </div>
          )}

          <div className="bg-surface rounded-xl border border-border shadow-sm divide-y divide-border">
            {categories.length === 0 && !catFormState ? (
              <div className="py-10 text-center text-sm text-text-secondary">
                No hay categorías. Agrega una para empezar.
              </div>
            ) : categories.filter(c => !c.parent_id).map(parent => {
              const subcats = categories.filter(c => c.parent_id === parent.id);
              const isEditingParent = catFormState?.mode === 'edit' && catFormState.categoryId === parent.id;
              const isAddingSubcat = catFormState?.mode === 'new-sub' && catFormState.parentId === parent.id;

              return (
                <React.Fragment key={parent.id}>
                  {/* Parent row or its edit form */}
                  {isEditingParent ? (
                    <div className="py-2">
                      {renderCatForm('Editar categoría')}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-4 px-5 py-4 bg-surface-raised">
                      <div>
                        <p className="font-semibold text-sm text-text">{parent.name}</p>
                        <div className="flex gap-1.5 mt-1 flex-wrap">
                          <Badge variant={parent.type === 'income' ? 'income' : 'expense'}>
                            {parent.type === 'income' ? 'Ingreso' : 'Gasto'}
                          </Badge>
                          {parent.is_personal && <Badge variant="warning">Personal</Badge>}
                          {parent.allows_credit && <Badge variant="info">Crédito OK</Badge>}
                        </div>
                      </div>
                      <div className="flex gap-1 flex-shrink-0">
                        <button className={btnIcon} onClick={() => openAddSubCategory(parent.id)} title="Agregar subcategoría"><Plus size={15} /></button>
                        <button className={btnIcon} onClick={() => openEditCategory(parent)} title="Editar"><Edit2 size={15} /></button>
                        <button className={btnIconDanger} onClick={() => handleDeleteCategory(parent.id)} title="Eliminar"><Trash2 size={15} /></button>
                      </div>
                    </div>
                  )}

                  {/* Subcategory rows or their edit forms */}
                  {subcats.map(sub => {
                    const isEditingSub = catFormState?.mode === 'edit' && catFormState.categoryId === sub.id;
                    return isEditingSub ? (
                      <div key={sub.id} className="py-2">
                        {renderCatForm('Editar subcategoría')}
                      </div>
                    ) : (
                      <div key={sub.id} className="flex items-center justify-between gap-4 pl-10 pr-5 py-3">
                        <div>
                          <p className="text-sm text-text-secondary">↳ {sub.name}</p>
                          <div className="flex gap-1.5 mt-1 flex-wrap">
                            <Badge variant={sub.type === 'income' ? 'income' : 'expense'}>
                              {sub.type === 'income' ? 'Ingreso' : 'Gasto'}
                            </Badge>
                            {sub.is_personal && <Badge variant="warning">Personal</Badge>}
                            {sub.allows_credit && <Badge variant="info">Crédito OK</Badge>}
                          </div>
                        </div>
                        <div className="flex gap-1 flex-shrink-0">
                          <button className={btnIcon} onClick={() => openEditCategory(sub)} title="Editar"><Edit2 size={15} /></button>
                          <button className={btnIconDanger} onClick={() => handleDeleteCategory(sub.id)} title="Eliminar"><Trash2 size={15} /></button>
                        </div>
                      </div>
                    );
                  })}

                  {/* Add subcategory form — appears right after this parent's block */}
                  {isAddingSubcat && (
                    <div className="py-2 border-t border-dashed border-border">
                      {renderCatForm('Nueva subcategoría')}
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Exchange rates ── */}
      {activeTab === 'rates' && (
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
            <div>
              <h2 className="font-heading font-semibold text-lg text-text">Tipos de cambio USD → PEN</h2>
              <p className="text-sm text-text-secondary mt-0.5">
                Configure el tipo de cambio mensual para convertir USD a PEN.
              </p>
            </div>
            <button className={`${btnPrimary} self-start sm:self-auto shrink-0`} onClick={openAddRate}>
              <Plus size={15} /> <span className="hidden sm:inline">Agregar tipo de cambio</span><span className="sm:hidden">Agregar</span>
            </button>
          </div>

          {showRateForm && (
            <div className="bg-surface-raised rounded-xl border border-border p-5 mb-4 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-semibold text-base text-text">
                  {editingRate ? 'Editar tipo de cambio' : 'Nuevo tipo de cambio'}
                </h3>
                <button
                  onClick={() => { setShowRateForm(false); setEditingRate(null); }}
                  className="p-1.5 rounded-lg text-text-muted hover:text-text transition-colors"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Mes *">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={rateForm.month}
                      onChange={e => setRateForm({ ...rateForm, month: e.target.value })}
                      disabled={!!editingRate}
                      className={inputCls + (editingRate ? ' opacity-50 cursor-not-allowed' : '')}
                    >
                      <option value="">Mes</option>
                      {MONTHS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                    </select>
                    <select
                      value={rateForm.year}
                      onChange={e => setRateForm({ ...rateForm, year: e.target.value })}
                      disabled={!!editingRate}
                      className={inputCls + (editingRate ? ' opacity-50 cursor-not-allowed' : '')}
                    >
                      <option value="">Año</option>
                      {RATE_YEARS.map(y => <option key={y} value={String(y)}>{y}</option>)}
                    </select>
                  </div>
                </Field>
                <Field label="1 USD = ? PEN *">
                  <input
                    type="number"
                    min="0.0001"
                    step="0.0001"
                    value={rateForm.rate}
                    onChange={e => setRateForm({ ...rateForm, rate: e.target.value })}
                    placeholder="Ej: 3.75"
                    className={inputCls}
                    autoFocus={!editingRate}
                  />
                </Field>
              </div>
              <div className="flex gap-3">
                <button className={btnPrimary} onClick={handleSaveRate}>
                  <Save size={15} /> {editingRate ? 'Actualizar' : 'Guardar'}
                </button>
                <button className={btnSecondary} onClick={() => { setShowRateForm(false); setEditingRate(null); }}>
                  Cancelar
                </button>
              </div>
            </div>
          )}

          <div className="bg-surface rounded-xl border border-border shadow-sm divide-y divide-border">
            {exchangeRates.length === 0 ? (
              <div className="py-10 text-center text-sm text-text-secondary">
                No hay tipos de cambio configurados. Agrega uno para cada mes con transacciones en USD.
              </div>
            ) : [...exchangeRates]
                .sort((a, b) => b.month.localeCompare(a.month))
                .map(rate => (
                  <div key={rate.id} className="flex items-center justify-between gap-4 px-5 py-4">
                    <div>
                      <p className="font-semibold text-sm text-text tabular-nums">{rate.month}</p>
                      <p className="text-xs text-text-muted mt-0.5">
                        1 USD = <span className="font-semibold text-text">S/ {parseFloat(rate.rate).toFixed(4)}</span> PEN
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <button className={btnIcon} onClick={() => openEditRate(rate)} title="Editar"><Edit2 size={15} /></button>
                      <button className={btnIconDanger} onClick={() => handleDeleteRate(rate.id)} title="Eliminar"><Trash2 size={15} /></button>
                    </div>
                  </div>
                ))
            }
          </div>
        </div>
      )}
    </div>
  );
}
