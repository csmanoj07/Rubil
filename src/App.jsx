// ... existing code ...
  return (
    <div style={{ fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif', background: '#f8fafc', minHeight: '100vh', color: '#0f172a', paddingBottom: '104px' }}>
      {/* TOP HEADER: Light Theme — Logo, Tagline, Search, Profile */}
      <header style={{ background: '#ffffff', color: '#0f172a', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 40, borderBottom: '1px solid #e2e8f0', boxShadow: '0 2px 8px rgba(15,23,42,0.04)' }}>
        <div
          onClick={() => setActiveTab('dashboard')}
          style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}
        >
          <div style={{ width: '38px', height: '38px', borderRadius: '11px', background: 'linear-gradient(135deg, #059669 0%, #0284c7 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '20px', color: '#ffffff', boxShadow: '0 2px 8px rgba(5,150,105,0.28)' }}>
            R
          </div>
          <div>
            <div style={{ fontSize: '18px', fontWeight: 800, letterSpacing: '0.02em', lineHeight: 1.1, color: '#0f172a' }}>Rubil</div>
            <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>Trust. Track. Transact.</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            aria-label="Search"
            onClick={() => setShowSearch((v) => !v)}
            style={{ width: '38px', height: '38px', borderRadius: '999px', border: '1px solid #e2e8f0', background: showSearch ? '#d1fae5' : '#f1f5f9', color: showSearch ? '#047857' : '#334155', fontSize: '16px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            🔍
          </button>
          <button
            type="button"
            aria-label="Profile"
            onClick={() => setActiveTab('profile')}
            style={{ width: '38px', height: '38px', borderRadius: '999px', border: '1px solid #e2e8f0', background: activeTab === 'profile' ? '#d1fae5' : '#f1f5f9', color: activeTab === 'profile' ? '#047857' : '#334155', fontSize: '16px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            👤
          </button>
        </div>
      </header>

      {/* EXPANDABLE SEARCH BAR */}
      {showSearch && (
        <div style={{ background: '#f1f5f9', padding: '10px 16px', borderBottom: '1px solid #e2e8f0' }}>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search person, lender, or guarantor..."
            style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#ffffff', fontSize: '14px', boxSizing: 'border-box', outline: 'none' }}
          />
        </div>
      )}

      {/* TOAST */}
      {toast && (
        <div style={{ position: 'fixed', top: '76px', left: '50%', transform: 'translateX(-50%)', background: '#059669', color: '#fff', padding: '10px 18px', borderRadius: '999px', fontSize: '13px', fontWeight: 600, zIndex: 60, boxShadow: '0 6px 18px rgba(5,150,105,0.28)' }}>
          {toast}
        </div>
      )}

      {/* MAIN CONTENT */}
      <main style={{ maxWidth: '520px', margin: '0 auto', padding: '16px' }}>
        {/* ================= DASHBOARD ================= */}
        {activeTab === 'dashboard' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* 1. SCORE (Your Trust Rating) — Light Theme */}
            <section style={{ background: 'linear-gradient(135deg, #ecfdf5 0%, #e0f2fe 100%)', color: '#0f172a', borderRadius: '18px', padding: '18px', border: '1px solid #a7f3d0', boxShadow: '0 4px 12px rgba(5,150,105,0.08)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#047857' }}>
                  Your Trust Rating
                </span>
                <span style={{ fontSize: '11px', color: user ? '#059669' : '#d97706', fontWeight: 600 }}>
                  {user ? '● Live Cloud Sync' : 'Connecting...'}
                </span>
              </div>

              <div style={{ fontSize: '40px', fontWeight: 800, color: '#059669', marginTop: '4px', lineHeight: 1.1 }}>
                {trustRating}{trustRating !== '—' ? '%' : ''}
              </div>

              {/* Totals Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '14px', paddingTop: '12px', borderTop: '1px solid rgba(5,150,105,0.2)' }}>
                <div>
                  <div style={{ fontSize: '11px', color: '#475569' }}>Total Borrowed (≥ ₹500)</div>
                  <div style={{ fontSize: '17px', fontWeight: 700, marginTop: '2px', color: '#0f172a' }}>{formatINR(totalEligibleAmount)}</div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: '#475569' }}>Total Lent</div>
                  <div style={{ fontSize: '17px', fontWeight: 700, marginTop: '2px', color: '#0f172a' }}>{formatINR(totalLendingAmount)}</div>
                </div>
              </div>

              {/* Category Breakdown Badges */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '14px' }}>
                {Object.keys(CATEGORY_LABELS).map((key) => (
                  <span
                    key={key}
                    style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      padding: '4px 8px',
                      borderRadius: '999px',
                      background: '#ffffff',
                      color: CATEGORY_LABELS[key].color,
                      border: `1px solid ${CATEGORY_LABELS[key].bg}`,
                    }}
                  >
                    {CATEGORY_LABELS[key].label}: {categoryCounts[key]}
                  </span>
                ))}
              </div>
            </section>
// ... existing code ...
            <button type="submit" style={{ background: '#059669', color: '#ffffff', border: 'none', padding: '13px', borderRadius: '12px', fontSize: '15px', fontWeight: 700, cursor: 'pointer', marginTop: '4px' }}>
              Send Request to Guarantor
            </button>
          </form>
        )}

        {/* ================= ADVANCE FORM ================= */}
        {activeTab === 'advance' && (
          <form onSubmit={handleSaveAdvance} style={{ background: '#ffffff', borderRadius: '16px', padding: '18px', boxShadow: '0 1px 4px rgba(15,23,42,0.06)', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>Advance Form</h2>
            <input type="text" value={advParty} onChange={(e) => setAdvParty(e.target.value)} placeholder="Party Name" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            <input type="number" value={advAmount} onChange={(e) => setAdvAmount(e.target.value)} placeholder="Advance Amount (INR)" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            <input type="text" value={advNotes} onChange={(e) => setAdvNotes(e.target.value)} placeholder="Purpose / Notes" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            <button type="submit" style={{ background: '#0284c7', color: '#fff', border: 'none', padding: '13px', borderRadius: '12px', fontSize: '15px', fontWeight: 700, cursor: 'pointer' }}>
              Save Advance
            </button>
          </form>
        )}

        {/* ================= DEPOSIT FORM ================= */}
        {activeTab === 'deposit' && (
          <form onSubmit={handleSaveDeposit} style={{ background: '#ffffff', borderRadius: '16px', padding: '18px', boxShadow: '0 1px 4px rgba(15,23,42,0.06)', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>Deposit Form</h2>
            <input type="text" value={depWith} onChange={(e) => setDepWith(e.target.value)} placeholder="Deposited With" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            <input type="number" value={depAmount} onChange={(e) => setDepAmount(e.target.value)} placeholder="Deposit Amount (INR)" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            <input type="date" value={depDate} onChange={(e) => setDepDate(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            <button type="submit" style={{ background: '#0284c7', color: '#fff', border: 'none', padding: '13px', borderRadius: '12px', fontSize: '15px', fontWeight: 700, cursor: 'pointer' }}>
              Save Deposit
            </button>
          </form>
        )}

        {/* ================= CREDIT PURCHASE FORM ================= */}
        {activeTab === 'credit' && (
          <form onSubmit={handleSaveCredit} style={{ background: '#ffffff', borderRadius: '16px', padding: '18px', boxShadow: '0 1px 4px rgba(15,23,42,0.06)', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>Credit Purchase Form</h2>
            <input type="text" value={credVendor} onChange={(e) => setCredVendor(e.target.value)} placeholder="Seller / Vendor Name" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            <input type="number" value={credAmount} onChange={(e) => setCredAmount(e.target.value)} placeholder="Invoice Amount (INR)" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            <input type="text" value={credPeriod} onChange={(e) => setCredPeriod(e.target.value)} placeholder="Credit Period (e.g., 30 days)" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            <button type="submit" style={{ background: '#059669', color: '#fff', border: 'none', padding: '13px', borderRadius: '12px', fontSize: '15px', fontWeight: 700, cursor: 'pointer' }}>
              Save Credit Purchase
            </button>
          </form>
        )}
// ... existing code ...
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && 'Notification' in window) {
                  Notification.requestPermission().then((res) => showToast(`Notifications: ${res}`));
                } else {
                  showToast('Push notifications not supported here.');
                }
              }}
              style={{ background: '#059669', color: '#fff', border: 'none', padding: '12px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}
            >
              Enable Phone Notifications
            </button>
// ... existing code ...
      {/* BOTTOM FOOTER: Divided into Borrowing & Lending + Alerts */}
      <nav style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: '#ffffff', borderTop: '1px solid #e2e8f0', padding: '6px 8px 10px', zIndex: 40, boxShadow: '0 -2px 12px rgba(15,23,42,0.06)' }}>
        <div style={{ maxWidth: '520px', margin: '0 auto', display: 'grid', gridTemplateColumns: '2fr 2fr 1fr', gap: '8px', alignItems: 'end' }}>
          {/* BORROWING GROUP */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', borderRight: '1px solid #e2e8f0', paddingRight: '6px' }}>
            <div style={{ fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#059669', textAlign: 'center' }}>
              Borrowing
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
              {[
                { key: 'loan', label: 'Loan', icon: '₹' },
                { key: 'credit', label: 'Credit', icon: '🧾' },
              ].map((tab) => {
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    style={{
                      background: active ? '#d1fae5' : '#f8fafc',
                      color: active ? '#047857' : '#475569',
                      border: active ? '1px solid #6ee7b7' : '1px solid transparent',
                      borderRadius: '10px',
                      padding: '6px 2px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '2px',
                      fontSize: '11px',
                      fontWeight: active ? 800 : 600,
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ fontSize: '14px', lineHeight: 1 }}>{tab.icon}</span>
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* LENDING GROUP */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', borderRight: '1px solid #e2e8f0', paddingRight: '6px' }}>
            <div style={{ fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#0284c7', textAlign: 'center' }}>
              Lending
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
              {[
                { key: 'advance', label: 'Advance', icon: '⏩' },
                { key: 'deposit', label: 'Deposit', icon: '🏦' },
              ].map((tab) => {
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    style={{
                      background: active ? '#e0f2fe' : '#f8fafc',
                      color: active ? '#0369a1' : '#475569',
                      border: active ? '1px solid #7dd3fc' : '1px solid transparent',
                      borderRadius: '10px',
                      padding: '6px 2px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '2px',
                      fontSize: '11px',
                      fontWeight: active ? 800 : 600,
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ fontSize: '14px', lineHeight: 1 }}>{tab.icon}</span>
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ALERTS */}
          <button
            type="button"
            onClick={() => setActiveTab('alerts')}
            style={{
              background: activeTab === 'alerts' ? '#fef3c7' : '#f8fafc',
              color: activeTab === 'alerts' ? '#b45309' : '#475569',
              border: activeTab === 'alerts' ? '1px solid #fcd34d' : '1px solid transparent',
              borderRadius: '10px',
              padding: '8px 2px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '2px',
              fontSize: '10px',
              fontWeight: activeTab === 'alerts' ? 800 : 600,
              cursor: 'pointer',
              height: '46px',
              justifyContent: 'center',
            }}
          >
            <span style={{ fontSize: '15px', lineHeight: 1 }}>🔔</span>
            <span>{pendingAlertsCount > 0 ? `Alerts (${pendingAlertsCount})` : 'Alerts'}</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
