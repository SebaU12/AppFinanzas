import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Wallet, Receipt, Users,
  CreditCard, Calculator, Settings, Landmark, MoreHorizontal, X,
} from 'lucide-react';
import { TellerLogo } from './TellerLogo';

const mainNavItems = [
  { path: '/',              icon: LayoutDashboard, label: 'Dashboard' },
  { path: '/transactions',  icon: Receipt,         label: 'Transacciones' },
  { path: '/budget',        icon: Wallet,          label: 'Presupuesto' },
  { path: '/reimbursements',icon: Users,           label: 'Reembolsos' },
  { path: '/credit-cards',  icon: CreditCard,      label: 'T. Crédito' },
  { path: '/debit-cards',   icon: Wallet,          label: 'T. Débito' },
  { path: '/savings-cards', icon: Landmark,        label: 'T. Ahorro' },
  { path: '/simulation',    icon: Calculator,      label: 'Simulación' },
];

const bottomNavItems = [
  { path: '/settings', icon: Settings, label: 'Ajustes' },
];

const allNavItems = [...mainNavItems, ...bottomNavItems];

// 4 primary items for mobile bottom nav + "Más" button
const mobileNavItems = [
  allNavItems[0], // Dashboard
  allNavItems[1], // Transacciones
  allNavItems[2], // Presupuesto
  allNavItems[3], // Reembolsos
];

// Secondary items shown in the "Más" bottom sheet
const moreNavItems = [
  allNavItems[4], // T. Crédito
  allNavItems[5], // T. Débito
  allNavItems[6], // Ahorro
  allNavItems[7], // Simulación
  allNavItems[8], // Ajustes
];

function navClass({ isActive }) {
  return `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
    isActive
      ? 'bg-primary-subtle text-primary'
      : 'text-text-secondary hover:bg-surface-raised hover:text-text'
  }`;
}

function mobileNavClass({ isActive }) {
  return `flex flex-col items-center gap-0.5 px-2 py-1 min-w-[52px] transition-colors ${
    isActive ? 'text-primary' : 'text-text-muted'
  }`;
}

export default function Sidebar() {
  const [showMore, setShowMore] = useState(false);
  const location = useLocation();
  const moreIsActive = moreNavItems.some(item => location.pathname === item.path);

  return (
    <>
      {/* ── Desktop sidebar ── */}
      <aside className="hidden md:flex flex-col fixed left-0 top-0 h-screen w-64 bg-surface border-r border-border py-6 px-3 z-40">
        {/* Brand */}
        <div className="px-3 mb-8">
          <TellerLogo />
        </div>

        {/* Nav */}
        <nav className="flex flex-col flex-1">
          <div className="flex flex-col gap-0.5">
            {mainNavItems.map(({ path, icon: Icon, label }) => (
              <NavLink key={path} to={path} end={path === '/'} className={navClass}>
                <Icon size={18} className="flex-shrink-0" />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>

          <div className="mt-auto pt-4 border-t border-border flex flex-col gap-0.5">
            {bottomNavItems.map(({ path, icon: Icon, label }) => (
              <NavLink key={path} to={path} className={navClass}>
                <Icon size={18} className="flex-shrink-0" />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      </aside>

      {/* ── Mobile bottom nav ── */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-surface border-t border-border flex items-center justify-around px-1"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {mobileNavItems.map(({ path, icon: Icon, label }) => (
          <NavLink key={path} to={path} end={path === '/'} className={mobileNavClass}>
            <Icon size={22} />
            <span className="text-xs">{label}</span>
          </NavLink>
        ))}
        {/* Más button */}
        <button
          onClick={() => setShowMore(true)}
          className={`flex flex-col items-center gap-0.5 px-2 py-1 min-w-[52px] transition-colors ${
            moreIsActive ? 'text-primary' : 'text-text-muted'
          }`}
        >
          <MoreHorizontal size={22} />
          <span className="text-xs">Más</span>
        </button>
      </nav>

      {/* ── More bottom sheet ── */}
      {showMore && (
        <>
          {/* Backdrop */}
          <div
            className="md:hidden fixed inset-0 z-50 bg-black/40"
            onClick={() => setShowMore(false)}
          />
          {/* Sheet */}
          <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-surface rounded-t-2xl border-t border-border shadow-xl"
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
          >
            <div className="flex items-center justify-between px-5 pt-4 pb-2">
              <span className="font-heading font-semibold text-sm text-text">Más opciones</span>
              <button
                onClick={() => setShowMore(false)}
                className="p-1.5 rounded-lg text-text-muted hover:text-text transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex flex-col pb-2">
              {moreNavItems.map(({ path, icon: Icon, label }) => (
                <NavLink
                  key={path}
                  to={path}
                  onClick={() => setShowMore(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-5 py-3.5 text-sm font-medium transition-colors ${
                      isActive ? 'text-primary bg-primary-subtle' : 'text-text hover:bg-surface-raised'
                    }`
                  }
                >
                  <Icon size={20} className="flex-shrink-0" />
                  {label}
                </NavLink>
              ))}
            </div>
          </div>
        </>
      )}
    </>
  );
}
