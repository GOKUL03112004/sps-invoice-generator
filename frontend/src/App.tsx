import { useState } from 'react';
import { LayoutDashboard, FilePlus2, History, FileLock2, Menu, X } from 'lucide-react';
import { DashboardPage } from './pages/DashboardPage';
import { InvoiceEditorPage } from './pages/InvoiceEditorPage';
import { InvoiceHistoryPage } from './pages/InvoiceHistoryPage';
import { TemplateDetailsPage } from './pages/TemplateDetailsPage';

type PageKey = 'dashboard' | 'create' | 'history' | 'template';

export function App() {
  const [page, setPage] = useState<PageKey>('dashboard');
  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null);
  const [suggestedInvoiceNo, setSuggestedInvoiceNo] = useState<string>('707');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const goCreate = (suggestedNo?: string) => {
    if (suggestedNo) setSuggestedInvoiceNo(suggestedNo);
    setEditingInvoiceId(null);
    setPage('create');
    setMobileMenuOpen(false);
  };

  const goEdit = (id: string) => {
    setEditingInvoiceId(id);
    setPage('create');
    setMobileMenuOpen(false);
  };

  const navItems: { key: PageKey; label: string; icon: typeof LayoutDashboard }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'create', label: 'Create Invoice', icon: FilePlus2 },
    { key: 'history', label: 'Invoice History', icon: History },
    { key: 'template', label: 'Saved Template', icon: FileLock2 },
  ];

  const handleNavClick = (key: PageKey) => {
    if (key === 'create' && page !== 'create') {
      setEditingInvoiceId(null);
    }
    setPage(key);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-[1520px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="flex items-center gap-3 text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-xs tracking-wider">
              SPS
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900 leading-tight">
                S P S ENTERPRISES
              </div>
              <div className="text-[11px] text-slate-500 leading-tight">
                Invoice Generator
              </div>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = page === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => handleNavClick(item.key)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav className="md:hidden border-t border-slate-200 bg-white px-4 py-2 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = page === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => handleNavClick(item.key)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {page === 'dashboard' && (
          <DashboardPage
            onCreateNew={(nextNo) => goCreate(nextNo)}
            onEditInvoice={goEdit}
            onNavigateHistory={() => handleNavClick('history')}
            onNavigateTemplate={() => handleNavClick('template')}
          />
        )}

        {page === 'create' && (
          <InvoiceEditorPage
            invoiceId={editingInvoiceId}
            suggestedInvoiceNo={suggestedInvoiceNo}
            onSaved={(savedId) => setEditingInvoiceId(savedId)}
            onStartNew={() => setEditingInvoiceId(null)}
          />
        )}

        {page === 'history' && (
          <InvoiceHistoryPage
            onCreateNew={() => goCreate()}
            onEditInvoice={goEdit}
          />
        )}

        {page === 'template' && <TemplateDetailsPage />}
      </main>
    </div>
  );
}

export default App;
