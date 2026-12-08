import React, { useState, useEffect } from 'react';
import { Plus, Edit, TrendingUp, TrendingDown, X, Save } from 'lucide-react';
import { budgetApi, categoriesApi } from '../services/api';
import { getCurrentMonth } from '../utils/formatters';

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

// For expenses: less spent = better. For income: more earned = better.
function statusClasses(percentage, variance, isIncome) {
  if (isIncome) {
    // variance <= 0 means actual >= budgeted (hit or exceeded goal) → great
    if (variance <= 0) return { bar: 'bg-success', text: 'text-success' };
    // variance > 0 means actual < budgeted (short of goal)
    if (percentage >= 70) return { bar: 'bg-warning', text: 'text-warning' };
    return { bar: 'bg-expense', text: 'text-expense' };
  }
  // Expense logic
  if (variance < 0) return { bar: 'bg-expense', text: 'text-expense' };
  if (percentage >= 90) return { bar: 'bg-warning', text: 'text-warning' };
  return { bar: 'bg-success', text: 'text-success' };
}

function diffLabel(variance, isIncome) {
  if (isIncome) {
    if (variance < 0) return 'superado';
    if (variance === 0) return 'cumplido';
    return 'por alcanzar';
  }
  return variance < 0 ? 'excedido' : 'por debajo';
}

function CategoryRow({ category, isSubcategory, isIncome, onEdit }) {
  const hasBudget = category.budgeted > 0;
  const { bar, text } = statusClasses(category.percentage, category.variance, isIncome);

  return (
    <tr className="border-b border-border hover:bg-surface-raised">
      <td className={`py-3 pr-4 ${isSubcategory ? 'pl-10' : 'pl-4'}`}>
        <div className="flex items-center gap-2">
          <span className={isSubcategory ? 'text-sm text-text-secondary' : 'font-semibold text-text'}>
            {category.name}
          </span>
          {hasBudget && (
            <button
              onClick={() => onEdit(category.id)}
              className="p-0.5 text-primary opacity-60 hover:opacity-100 transition-opacity"
              title="Editar presupuesto"
            >
              <Edit size={13} />
            </button>
          )}
        </div>
      </td>
      <td className="py-3 px-4 text-right tabular-nums text-sm">
        S/ {category.budgeted.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </td>
      <td className="py-3 px-4 text-right tabular-nums text-sm">
        S/ {category.actual.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </td>
      <td className={`py-3 px-4 text-right tabular-nums text-sm font-semibold ${text}`}>
        S/ {Math.abs(category.variance).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        <span className="ml-1 font-normal text-xs">{diffLabel(category.variance, isIncome)}</span>
      </td>
      <td className="py-3 px-4">
        <div className="flex items-center justify-end gap-2">
          <div className="w-14 h-2 bg-border rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${bar}`}
              style={{ width: `${Math.min(category.percentage, 100)}%` }}
            />
          </div>
          <span className={`text-xs font-semibold min-w-[42px] text-right tabular-nums ${text}`}>
            {category.percentage}%
          </span>
        </div>
      </td>
    </tr>
  );
}

function CategorySection({ title, data, icon, isIncome, onEdit }) {
  if (!data || data.categories.length === 0) return null;
  const { text: totalText } = statusClasses(
    data.total_budgeted > 0 ? Math.round((data.total_actual / data.total_budgeted) * 100) : 0,
    data.variance,
    isIncome
  );

  return (
    <div className="bg-surface rounded-xl border border-border shadow-sm mb-6">
      <div className="flex items-center gap-3 p-5 pb-4 border-b border-border">
        {icon}
        <h3 className="font-heading font-semibold text-base text-text">{title}</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b-2 border-primary">
              <th className="text-left py-3 pl-4 pr-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Categoría</th>
              <th className="text-right py-3 px-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Presupuestado</th>
              <th className="text-right py-3 px-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Real</th>
              <th className="text-right py-3 px-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Diferencia</th>
              <th className="text-right py-3 px-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Progreso</th>
            </tr>
          </thead>
          <tbody>
            {data.categories.map(category => (
              <React.Fragment key={category.id}>
                <CategoryRow category={category} isSubcategory={false} isIncome={isIncome} onEdit={onEdit} />
                {category.subcategories?.map(subcat => (
                  <CategoryRow key={subcat.id} category={subcat} isSubcategory={true} isIncome={isIncome} onEdit={onEdit} />
                ))}
              </React.Fragment>
            ))}
            <tr className="border-t-2 border-primary bg-surface-raised font-bold">
              <td className="py-3 pl-4 pr-4 text-sm font-semibold text-text">Total {title}</td>
              <td className="py-3 px-4 text-right tabular-nums text-sm">
                S/ {data.total_budgeted.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </td>
              <td className="py-3 px-4 text-right tabular-nums text-sm">
                S/ {data.total_actual.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </td>
              <td className={`py-3 px-4 text-right tabular-nums text-sm font-semibold ${totalText}`}>
                S/ {Math.abs(data.variance).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                <span className="ml-1 font-normal text-xs">{diffLabel(data.variance, isIncome)}</span>
              </td>
              <td className="py-3 px-4" />
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

const MONTHS = [
  { value: '01', label: 'Enero' }, { value: '02', label: 'Febrero' },
  { value: '03', label: 'Marzo' }, { value: '04', label: 'Abril' },
  { value: '05', label: 'Mayo' }, { value: '06', label: 'Junio' },
  { value: '07', label: 'Julio' }, { value: '08', label: 'Agosto' },
  { value: '09', label: 'Septiembre' }, { value: '10', label: 'Octubre' },
  { value: '11', label: 'Noviembre' }, { value: '12', label: 'Diciembre' },
];
const YEARS = Array.from({ length: 5 }, (_, i) => String(new Date().getFullYear() - 1 + i));

export default function Budget() {
  const [budgetData, setBudgetData] = useState(null);
  const [budgetEntries, setBudgetEntries] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const curM = getCurrentMonth();
  const [tempMonthPart, setTempMonthPart] = useState(curM.slice(5, 7));
  const [tempYearPart, setTempYearPart] = useState(curM.slice(0, 4));
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [budgetForm, setBudgetForm] = useState({
    parent_category_id: '',
    category_id: '',
    budgeted_amount: 0
  });
  const [editingBudget, setEditingBudget] = useState(null);

  useEffect(() => {
    fetchBudgetData();
    fetchCategories();
  }, [selectedMonth]);

  const fetchBudgetData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [vsActualData, rawBudgets] = await Promise.all([
        budgetApi.getVsActual(selectedMonth),
        budgetApi.getByMonth(selectedMonth)
      ]);
      setBudgetData(vsActualData);
      setBudgetEntries(rawBudgets);
    } catch (err) {
      console.error('Error fetching budget data:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const data = await categoriesApi.getAll();
      setCategories(data);
    } catch (err) {
      console.error('Error fetching categories:', err);
    }
  };

  const handleAddBudget = () => {
    const firstParent = categories.find(c => !c.parent_id);
    setBudgetForm({
      parent_category_id: firstParent?.id || '',
      category_id: '',
      budgeted_amount: 0
    });
    setEditingBudget(null);
    setShowModal(true);
  };

  const handleEditBudget = (categoryId) => {
    const budgetEntry = budgetEntries.find(b => b.category_id === categoryId);
    if (!budgetEntry) return;
    const category = categories.find(c => c.id === categoryId);
    const parentId = category?.parent_id || categoryId;
    setBudgetForm({
      parent_category_id: parentId,
      category_id: categoryId,
      budgeted_amount: budgetEntry.budgeted_amount
    });
    setEditingBudget(budgetEntry);
    setShowModal(true);
  };

  const handleSaveBudget = async () => {
    try {
      if (editingBudget) {
        await budgetApi.update(editingBudget.id, {
          budgeted_amount: parseFloat(budgetForm.budgeted_amount)
        });
      } else {
        await budgetApi.create({
          month: selectedMonth,
          category_id: budgetForm.category_id,
          budgeted_amount: parseFloat(budgetForm.budgeted_amount)
        });
      }
      setShowModal(false);
      setEditingBudget(null);
      await fetchBudgetData();
    } catch (err) {
      alert('Error al guardar el presupuesto: ' + err.message);
    }
  };

  const getPreviousMonth = (month) => {
    const [year, monthNum] = month.split('-').map(Number);
    if (monthNum === 1) return `${year - 1}-12`;
    return `${year}-${String(monthNum - 1).padStart(2, '0')}`;
  };

  const handleCopyFromPreviousMonth = async () => {
    try {
      const previousMonth = getPreviousMonth(selectedMonth);
      const result = await budgetApi.copyFromMonth(previousMonth, selectedMonth);
      alert(`Se copiaron ${result.copied} presupuestos de ${previousMonth}. ${result.skipped} ya existían.`);
      await fetchBudgetData();
    } catch (err) {
      alert('Error al copiar presupuestos: ' + err.message);
    }
  };

  if (loading) {
    return (
      <div className="p-4 md:p-6 max-w-7xl mx-auto pb-24 md:pb-6">
        <div className="flex items-center justify-center py-20">
          <p className="text-text-secondary">Cargando datos del presupuesto...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto pb-24 md:pb-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
        <div>
          <h1 className="font-heading font-bold text-2xl text-text">Presupuesto</h1>
          <p className="text-text-secondary text-sm mt-0.5">Seguimiento mensual: presupuesto vs real</p>
          {error && (
            <div className="mt-2 px-3 py-2 bg-yellow-50 border border-warning rounded-lg text-sm text-warning">
              ⚠️ Error: {error}
            </div>
          )}
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          {/* Month picker — two selects */}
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
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-border bg-surface text-sm font-medium text-text hover:bg-surface-raised transition-colors shadow-sm"
            onClick={handleCopyFromPreviousMonth}
          >
            Copiar anterior
          </button>
          <button
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors shadow-sm"
            onClick={handleAddBudget}
          >
            <Plus size={16} />
            Nuevo presupuesto
          </button>
        </div>
      </div>

      {budgetData && (
        <>
          {/* Summary Cards — 2 rows: Presupuestado / Real */}
          <div className="mb-6 space-y-3">
            {[
              {
                rowLabel: 'Presupuestado',
                items: [
                  { label: 'Ingresos', value: budgetData.income.total_budgeted,   color: 'text-income',  border: 'border-l-income'  },
                  { label: 'Gastos',   value: budgetData.expenses.total_budgeted,  color: 'text-expense', border: 'border-l-expense' },
                  { label: 'Neto',     value: budgetData.net.budgeted,
                    color:  budgetData.net.budgeted >= 0 ? 'text-income'  : 'text-expense',
                    border: budgetData.net.budgeted >= 0 ? 'border-l-income' : 'border-l-expense' },
                ],
              },
              {
                rowLabel: 'Real',
                items: [
                  { label: 'Ingresos', value: budgetData.income.total_actual,    color: 'text-income',  border: 'border-l-income'  },
                  { label: 'Gastos',   value: budgetData.expenses.total_actual,   color: 'text-expense', border: 'border-l-expense' },
                  { label: 'Neto',     value: budgetData.net.actual,
                    color:  budgetData.net.actual >= 0 ? 'text-income'  : 'text-expense',
                    border: budgetData.net.actual >= 0 ? 'border-l-income' : 'border-l-expense' },
                ],
              },
            ].map(({ rowLabel, items }) => (
              <div key={rowLabel} className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-text-muted px-1">{rowLabel}</p>
                <div className="grid grid-cols-3 gap-2 md:gap-3">
                  {items.map(({ label, value, color, border }) => (
                    <div key={label} className={`bg-surface rounded-xl border border-border shadow-sm p-3 md:p-4 border-l-4 ${border}`}>
                      <p className="text-xs text-text-secondary mb-1">{label}</p>
                      <p className={`font-heading font-bold text-base md:text-xl tabular-nums ${color}`}>
                        S/ {value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Income Table */}
          <CategorySection
            title="Ingresos"
            data={budgetData.income}
            icon={<TrendingUp size={20} className="text-income" />}
            isIncome={true}
            onEdit={handleEditBudget}
          />

          {/* Expense Table */}
          <CategorySection
            title="Gastos"
            data={budgetData.expenses}
            icon={<TrendingDown size={20} className="text-expense" />}
            isIncome={false}
            onEdit={handleEditBudget}
          />

          {/* Empty state */}
          {budgetData.income.total_budgeted === 0 && budgetData.expenses.total_budgeted === 0 && (
            <div className="bg-surface rounded-xl border border-border shadow-sm p-10 text-center">
              <h3 className="font-heading font-semibold text-text mb-1">
                No hay presupuesto configurado para {selectedMonth}
              </h3>
              <p className="text-text-secondary text-sm mb-6">
                Aún no has configurado presupuestos para este mes
              </p>
              <div className="flex gap-3 justify-center flex-wrap">
                <button
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors"
                  onClick={handleCopyFromPreviousMonth}
                >
                  <Plus size={16} />
                  Copiar del mes anterior
                </button>
                <button
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-border bg-surface text-sm font-medium text-text hover:bg-surface-raised transition-colors"
                  onClick={handleAddBudget}
                >
                  <Plus size={16} />
                  Agregar manualmente
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <Modal onClose={() => { setShowModal(false); setEditingBudget(null); }}>
          <div className="flex items-center justify-between p-5 border-b border-border">
            <h2 className="font-heading font-semibold text-lg text-text">
              {editingBudget ? 'Editar presupuesto' : 'Nuevo presupuesto'}
            </h2>
            <button
              onClick={() => { setShowModal(false); setEditingBudget(null); }}
              className="p-2 rounded-lg text-text-muted hover:bg-surface-raised hover:text-text transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          <div className="p-5 flex flex-col gap-4">
            {!editingBudget && (
              <>
                <Field label="Categoría padre *">
                  <select
                    value={budgetForm.parent_category_id}
                    onChange={(e) => setBudgetForm({
                      ...budgetForm,
                      parent_category_id: e.target.value,
                      category_id: ''
                    })}
                    className="input"
                  >
                    <option value="">Seleccionar categoría padre</option>
                    {categories
                      .filter(c => !c.parent_id)
                      .map(parent => (
                        <option key={parent.id} value={parent.id}>{parent.name}</option>
                      ))}
                  </select>
                </Field>

                {budgetForm.parent_category_id && (
                  <Field label="Subcategoría *">
                    <select
                      value={budgetForm.category_id}
                      onChange={(e) => setBudgetForm({ ...budgetForm, category_id: e.target.value })}
                      className="input"
                    >
                      <option value="">Seleccionar subcategoría</option>
                      <option value={budgetForm.parent_category_id}>
                        {categories.find(c => c.id === budgetForm.parent_category_id)?.name} (Total)
                      </option>
                      {categories
                        .filter(c => c.parent_id === budgetForm.parent_category_id)
                        .map(child => (
                          <option key={child.id} value={child.id}>{child.name}</option>
                        ))}
                    </select>
                  </Field>
                )}
              </>
            )}

            {editingBudget && (
              <Field label="Categoría">
                <div className="px-3 py-2.5 bg-surface-raised rounded-lg text-sm font-semibold text-text border border-border">
                  {categories.find(c => c.id === budgetForm.category_id)?.name}
                </div>
              </Field>
            )}

            <Field label="Monto presupuestado *">
              <input
                type="number"
                step="0.01"
                value={budgetForm.budgeted_amount}
                onChange={(e) => setBudgetForm({ ...budgetForm, budgeted_amount: e.target.value })}
                className="input"
                placeholder="0.00"
              />
            </Field>

            <div className="flex gap-3 mt-2">
              <button
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-hover transition-colors"
                onClick={handleSaveBudget}
              >
                <Save size={16} />
                Guardar
              </button>
              <button
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-lg border border-border bg-surface text-sm font-medium text-text hover:bg-surface-raised transition-colors"
                onClick={() => setShowModal(false)}
              >
                <X size={16} />
                Cancelar
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
