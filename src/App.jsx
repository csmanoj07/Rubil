import React, { useEffect, useState, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  deleteDoc,
  getDocs,
  collection,
  onSnapshot,
} from 'firebase/firestore';

// 1. Firebase Initialization (outside component)
const firebaseConfig =
  typeof __firebase_config !== 'undefined'
    ? JSON.parse(__firebase_config)
    : {
        apiKey: "AIzaSyCR4flRhka2tYFnY5Ziem-bUP8s09m8zqk",
        authDomain: "rubil-71b09.firebaseapp.com",
        projectId: "rubil-71b09",
        storageBucket: "rubil-71b09.firebasestorage.app",
        messagingSenderId: "127325739515",
        appId: "1:127325739515:web:54d756e2325912c7d6535e",
      };

const app = firebaseConfig ? initializeApp(firebaseConfig) : null;
const auth = app ? getAuth(app) : null;
const db = app ? getFirestore(app) : null;
const appId = typeof __app_id !== 'undefined' ? __app_id : 'rubil-71b09';

// Helper utilities
const formatINR = (val) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(val) || 0);

const nowLabel = () =>
  new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

const CATEGORY_SCORES = {
  current: 100,
  timely: 100,
  delayed: 50,
  restructured: 60,
  disputed: 80,
  settlement: 25,
};

const CATEGORY_LABELS = {
  current: { label: 'Current', color: '#0ea5e9', bg: '#e0f2fe' },
  timely: { label: 'Timely', color: '#10b981', bg: '#d1fae5' },
  delayed: { label: 'Delayed', color: '#f59e0b', bg: '#fef3c7' },
  restructured: { label: 'Restructured', color: '#8b5cf6', bg: '#ede9fe' },
  disputed: { label: 'Disputed', color: '#ef4444', bg: '#fee2e2' },
  settlement: { label: 'Settlements', color: '#64748b', bg: '#f1f5f9' },
};

export default function App() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard'); // dashboard | loan | advance | deposit | credit | alerts | profile
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  // Synced Data Collections
  const [alerts, setAlerts] = useState([]);
  const [borrowings, setBorrowings] = useState([]);
  const [lendings, setLendings] = useState([]);
  const [timeline, setTimeline] = useState([]);

  // Request Loan Form State
  const [borrowerName, setBorrowerName] = useState('');
  const [loanAmount, setLoanAmount] = useState('');
  const [lenderName, setLenderName] = useState('');
  const [guarantorName, setGuarantorName] = useState('');
  const [interestPayable, setInterestPayable] = useState(false);
  const [rateOfInterest, setRateOfInterest] = useState('');
  const [interestMode, setInterestMode] = useState('Monthly'); // Monthly | With Principal
  const [interestCumulative, setInterestCumulative] = useState(false);
  const [cumulationFrequency, setCumulationFrequency] = useState('Monthly'); // Monthly | Quarterly | Half Yearly

  // Advance Form State
  const [advParty, setAdvParty] = useState('');
  const [advAmount, setAdvAmount] = useState('');
  const [advNotes, setAdvNotes] = useState('');

  // Deposit Form State
  const [depWith, setDepWith] = useState('');
  const [depAmount, setDepAmount] = useState('');
  const [depDate, setDepDate] = useState('');

  // Credit Purchase Form State
  const [credVendor, setCredVendor] = useState('');
  const [credAmount, setCredAmount] = useState('');
  const [credPeriod, setCredPeriod] = useState('30 days');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  // Write helper for Firestore public shared data
  const syncDoc = async (collectionName, id, data) => {
    if (!db || !user) return;
    try {
      const ref = doc(db, 'artifacts', appId, 'public', 'data', collectionName, String(id));
      await setDoc(ref, data, { merge: true });
    } catch (err) {
      console.error(`Firestore write error (${collectionName}):`, err);
      showToast('Cloud sync failed. Check connection.');
    }
  };

  const logEvent = (title, actor, details) => {
    const id = `evt-${Date.now()}`;
    const entry = { id, title, actor, details, timestamp: nowLabel(), createdAtMs: Date.now() };
    setTimeline((prev) => [entry, ...prev]);
    syncDoc('timeline', id, entry);
  };

  // 1. Authenticate FIRST on mount
  useEffect(() => {
    if (!auth) return;
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error('Auth error:', err);
      }
    };
    initAuth();
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  // 2. Real-time Firestore listeners (guarded by user)
  useEffect(() => {
    if (!db || !user) return;

    const unsubAlerts = onSnapshot(
      collection(db, 'artifacts', appId, 'public', 'data', 'alerts'),
      (snap) => {
        const items = [];
        snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
        items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        setAlerts(items);
      },
      (err) => console.error('Alerts sync error:', err)
    );

    const unsubBorrowings = onSnapshot(
      collection(db, 'artifacts', appId, 'public', 'data', 'borrowings'),
      (snap) => {
        const items = [];
        snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
        items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        setBorrowings(items);
      },
      (err) => console.error('Borrowings sync error:', err)
    );

    const unsubLendings = onSnapshot(
      collection(db, 'artifacts', appId, 'public', 'data', 'lendings'),
      (snap) => {
        const items = [];
        snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
        items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        setLendings(items);
      },
      (err) => console.error('Lendings sync error:', err)
    );

    const unsubTimeline = onSnapshot(
      collection(db, 'artifacts', appId, 'public', 'data', 'timeline'),
      (snap) => {
        const items = [];
        snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
        items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        setTimeline(items);
      },
      (err) => console.error('Timeline sync error:', err)
    );

    return () => {
      unsubAlerts();
      unsubBorrowings();
      unsubLendings();
      unsubTimeline();
    };
  }, [user]);

  // Weighted Trust Rating Calculation (excludes micro-loans < ₹500)
  const { trustRating, totalEligibleAmount, categoryCounts } = useMemo(() => {
    const eligible = borrowings.filter((b) => Number(b.amount) >= 500);
    const totalAmt = eligible.reduce((sum, b) => sum + Number(b.amount), 0);
    const weightedSum = eligible.reduce((sum, b) => {
      const cat = b.status || 'current';
      const sc = typeof b.score === 'number' ? b.score : CATEGORY_SCORES[cat] ?? 100;
      return sum + Number(b.amount) * sc;
    }, 0);

    const counts = { current: 0, timely: 0, delayed: 0, restructured: 0, disputed: 0, settlement: 0 };
    eligible.forEach((b) => {
      const cat = b.status || 'current';
      if (counts[cat] !== undefined) counts[cat] += 1;
    });

    return {
      trustRating: totalAmt > 0 ? (weightedSum / totalAmt).toFixed(1) : '—',
      totalEligibleAmount: totalAmt,
      categoryCounts: counts,
    };
  }, [borrowings]);

  const totalLendingAmount = useMemo(
    () => lendings.reduce((sum, l) => sum + Number(l.amount), 0),
    [lendings]
  );

  const pendingAlertsCount = alerts.filter((a) => !a.resolved).length;

  // Search filtering
  const q = searchQuery.trim().toLowerCase();
  const filteredBorrowings = borrowings.filter(
    (b) =>
      !q ||
      (b.person || '').toLowerCase().includes(q) ||
      (b.guarantorName || '').toLowerCase().includes(q) ||
      (b.lenderName || '').toLowerCase().includes(q)
  );
  const filteredLendings = lendings.filter(
    (l) =>
      !q ||
      (l.person || '').toLowerCase().includes(q) ||
      (l.guarantorName || '').toLowerCase().includes(q)
  );

  // Actions: Send Loan Request -> Guarantor
  const handleSendLoanRequest = async (e) => {
    e.preventDefault();
    const numAmt = Number(loanAmount);
    if (!borrowerName.trim() || !numAmt || numAmt <= 0) {
      showToast('Enter borrower name and a valid amount.');
      return;
    }

    const id = `req-${Date.now()}`;
    const payload = {
      id,
      type: 'guarantor_request',
      person: borrowerName.trim(),
      amount: numAmt,
      lenderName: lenderName.trim() || 'Lender',
      guarantorName: guarantorName.trim() || 'Guarantor',
      interestPayable,
      rateOfInterest: interestPayable ? Number(rateOfInterest) || 0 : 0,
      interestMode,
      interestCumulative: interestMode === 'With Principal' ? interestCumulative : false,
      cumulationFrequency: interestMode === 'With Principal' && interestCumulative ? cumulationFrequency : '',
      resolved: false,
      auditStatus: 'Pending Guarantor Approval',
      createdAt: nowLabel(),
      createdAtMs: Date.now(),
    };

    await syncDoc('alerts', id, payload);
    logEvent(
      'Guarantor Request Sent',
      payload.person,
      `Asked ${payload.guarantorName} to guarantee ${formatINR(numAmt)} (Lender: ${payload.lenderName}).`
    );

    setBorrowerName('');
    setLoanAmount('');
    setLenderName('');
    setGuarantorName('');
    setInterestPayable(false);
    setRateOfInterest('');
    showToast('Guarantor request sent live!');
    setActiveTab('alerts');
  };

  // Actions: Accept / Reject Alert
  const handleResolveAlert = async (alertItem, accepted) => {
    const stamp = nowLabel();
    await syncDoc('alerts', alertItem.id, {
      ...alertItem,
      resolved: true,
      auditStatus: accepted ? 'Accepted by Guarantor' : 'Rejected by Guarantor',
      auditTime: stamp,
    });

    if (accepted) {
      const loanId = `brw-${Date.now()}`;
      await syncDoc('borrowings', loanId, {
        id: loanId,
        person: alertItem.person,
        amount: alertItem.amount,
        lenderName: alertItem.lenderName || 'Lender',
        guarantorName: alertItem.guarantorName || 'Guarantor',
        status: 'current',
        score: 100,
        createdAt: stamp,
        createdAtMs: Date.now(),
      });

      logEvent(
        'Guarantor Accepted',
        alertItem.guarantorName || 'Guarantor',
        `Approved ${formatINR(alertItem.amount)} for ${alertItem.person}.`
      );

      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        new Notification('Guarantor Accepted', {
          body: `${alertItem.guarantorName} accepted ${formatINR(alertItem.amount)} for ${alertItem.person}.`,
        });
      }
      showToast('Accepted & added to Borrowings!');
    } else {
      logEvent(
        'Guarantor Rejected',
        alertItem.guarantorName || 'Guarantor',
        `Declined ${formatINR(alertItem.amount)} for ${alertItem.person}.`
      );
      showToast('Request rejected.');
    }
  };

  // WhatsApp Fallback
  const openWhatsApp = (item) => {
    const text = encodeURIComponent(
      `Hi ${item.guarantorName}, please review the Rubil guarantor request of ${formatINR(item.amount)} for ${item.person}. Open Rubil: ${window.location.href}`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  // Clear All Transactions (Profile testing reset)
  const handleClearAllTransactions = async () => {
    if (!db || !user) return;
    try {
      const cols = ['alerts', 'borrowings', 'lendings', 'timeline'];
      for (const colName of cols) {
        const snap = await getDocs(collection(db, 'artifacts', appId, 'public', 'data', colName));
        for (const d of snap.docs) {
          await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', colName, d.id));
        }
      }
      setAlerts([]);
      setBorrowings([]);
      setLendings([]);
      setTimeline([]);
      setConfirmClear(false);
      showToast('All transactions cleared.');
    } catch (err) {
      console.error('Clear error:', err);
      showToast('Could not clear all records.');
    }
  };

  // Save Advance / Deposit / Credit forms into Timeline + Borrowings/Lendings
  const handleSaveAdvance = async (e) => {
    e.preventDefault();
    if (!advParty.trim() || !Number(advAmount)) return showToast('Enter party and amount.');
    const id = `adv-${Date.now()}`;
    await syncDoc('lendings', id, {
      id,
      type: 'Advance',
      person: advParty.trim(),
      amount: Number(advAmount),
      notes: advNotes.trim(),
      guarantorName: '—',
      status: 'Advance',
      createdAt: nowLabel(),
      createdAtMs: Date.now(),
    });
    logEvent('Advance Recorded', advParty.trim(), `${formatINR(advAmount)} ${advNotes ? `— ${advNotes}` : ''}`);
    setAdvParty('');
    setAdvAmount('');
    setAdvNotes('');
    showToast('Advance saved!');
    setActiveTab('dashboard');
  };

  const handleSaveDeposit = async (e) => {
    e.preventDefault();
    if (!depWith.trim() || !Number(depAmount)) return showToast('Enter party and deposit amount.');
    const id = `dep-${Date.now()}`;
    await syncDoc('lendings', id, {
      id,
      type: 'Deposit',
      person: depWith.trim(),
      amount: Number(depAmount),
      dueDate: depDate,
      guarantorName: '—',
      status: 'Deposit',
      createdAt: nowLabel(),
      createdAtMs: Date.now(),
    });
    logEvent('Deposit Recorded', depWith.trim(), `${formatINR(depAmount)}${depDate ? ` (Date: ${depDate})` : ''}`);
    setDepWith('');
    setDepAmount('');
    setDepDate('');
    showToast('Deposit saved!');
    setActiveTab('dashboard');
  };

  const handleSaveCredit = async (e) => {
    e.preventDefault();
    if (!credVendor.trim() || !Number(credAmount)) return showToast('Enter vendor and invoice amount.');
    const id = `cred-${Date.now()}`;
    await syncDoc('borrowings', id, {
      id,
      type: 'Credit Purchase',
      person: credVendor.trim(),
      amount: Number(credAmount),
      period: credPeriod,
      guarantorName: '—',
      status: 'current',
      score: 100,
      createdAt: nowLabel(),
      createdAtMs: Date.now(),
    });
    logEvent('Credit Purchase', credVendor.trim(), `${formatINR(credAmount)} (${credPeriod})`);
    setCredVendor('');
    setCredAmount('');
    showToast('Credit purchase saved!');
    setActiveTab('dashboard');
  };

  return (
    <div style={{ fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif', background: '#f8fafc', minHeight: '100vh', color: '#0f172a', paddingBottom: '88px' }}>
      {/* TOP HEADER: Logo, Tagline, Search, Profile */}
      <header style={{ background: '#0f172a', color: '#ffffff', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 40, boxShadow: '0 2px 10px rgba(15,23,42,0.18)' }}>
        <div
          onClick={() => setActiveTab('dashboard')}
          style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}
        >
          <div style={{ width: '38px', height: '38px', borderRadius: '11px', background: 'linear-gradient(135deg, #10b981 0%, #0ea5e9 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '20px', color: '#0f172a', boxShadow: '0 2px 8px rgba(16,185,129,0.35)' }}>
            R
          </div>
          <div>
            <div style={{ fontSize: '18px', fontWeight: 800, letterSpacing: '0.02em', lineHeight: 1.1 }}>Rubil</div>
            <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>Trust. Track. Transact.</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            aria-label="Search"
            onClick={() => setShowSearch((v) => !v)}
            style={{ width: '38px', height: '38px', borderRadius: '999px', border: '1px solid #334155', background: showSearch ? '#10b981' : '#1e293b', color: showSearch ? '#0f172a' : '#f8fafc', fontSize: '16px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            🔍
          </button>
          <button
            type="button"
            aria-label="Profile"
            onClick={() => setActiveTab('profile')}
            style={{ width: '38px', height: '38px', borderRadius: '999px', border: '1px solid #334155', background: activeTab === 'profile' ? '#10b981' : '#1e293b', color: activeTab === 'profile' ? '#0f172a' : '#f8fafc', fontSize: '16px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            👤
          </button>
        </div>
      </header>

      {/* EXPANDABLE SEARCH BAR */}
      {showSearch && (
        <div style={{ background: '#1e293b', padding: '10px 16px' }}>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search person, lender, or guarantor..."
            style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: 'none', fontSize: '14px', boxSizing: 'border-box', outline: 'none' }}
          />
        </div>
      )}

      {/* TOAST */}
      {toast && (
        <div style={{ position: 'fixed', top: '76px', left: '50%', transform: 'translateX(-50%)', background: '#0f172a', color: '#fff', padding: '10px 18px', borderRadius: '999px', fontSize: '13px', fontWeight: 600, zIndex: 60, boxShadow: '0 6px 18px rgba(0,0,0,0.22)' }}>
          {toast}
        </div>
      )}

      {/* MAIN CONTENT */}
      <main style={{ maxWidth: '520px', margin: '0 auto', padding: '16px' }}>
        {/* ================= DASHBOARD ================= */}
        {activeTab === 'dashboard' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* 1. SCORE (Your Trust Rating) */}
            <section style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', color: '#ffffff', borderRadius: '18px', padding: '18px', boxShadow: '0 6px 18px rgba(15,23,42,0.14)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#94a3b8' }}>
                  Your Trust Rating
                </span>
                <span style={{ fontSize: '11px', color: user ? '#34d399' : '#fbbf24', fontWeight: 600 }}>
                  {user ? '● Live Cloud Sync' : 'Connecting...'}
                </span>
              </div>

              <div style={{ fontSize: '40px', fontWeight: 800, color: '#34d399', marginTop: '4px', lineHeight: 1.1 }}>
                {trustRating}{trustRating !== '—' ? '%' : ''}
              </div>

              {/* Totals Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '14px', paddingTop: '12px', borderTop: '1px solid rgba(148,163,184,0.22)' }}>
                <div>
                  <div style={{ fontSize: '11px', color: '#94a3b8' }}>Total Borrowed (≥ ₹500)</div>
                  <div style={{ fontSize: '17px', fontWeight: 700, marginTop: '2px' }}>{formatINR(totalEligibleAmount)}</div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: '#94a3b8' }}>Total Lent</div>
                  <div style={{ fontSize: '17px', fontWeight: 700, marginTop: '2px' }}>{formatINR(totalLendingAmount)}</div>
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
                      background: 'rgba(255,255,255,0.08)',
                      color: '#e2e8f0',
                    }}
                  >
                    {CATEGORY_LABELS[key].label}: {categoryCounts[key]}
                  </span>
                ))}
              </div>
            </section>

            {/* 2. BORROWING SUMMARY */}
            <section style={{ background: '#ffffff', borderRadius: '16px', padding: '16px', boxShadow: '0 1px 4px rgba(15,23,42,0.06)', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>Borrowing Summary</h2>
                <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b' }}>
                  {filteredBorrowings.length} {filteredBorrowings.length === 1 ? 'loan' : 'loans'}
                </span>
              </div>

              {filteredBorrowings.length === 0 ? (
                <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>
                  No borrowings yet. Tap <strong>Loan</strong> below to send a request.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {filteredBorrowings.map((loan) => {
                    const isEligible = Number(loan.amount) >= 500;
                    const weight =
                      isEligible && totalEligibleAmount > 0
                        ? ((Number(loan.amount) / totalEligibleAmount) * 100).toFixed(1)
                        : '—';
                    const cat = loan.status || 'current';
                    const meta = CATEGORY_LABELS[cat] || CATEGORY_LABELS.current;
                    const sc = typeof loan.score === 'number' ? loan.score : CATEGORY_SCORES[cat] ?? 100;

                    return (
                      <div key={loan.id} style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px', background: '#f8fafc' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 700, fontSize: '15px' }}>{loan.person}</span>
                          <span style={{ fontWeight: 800, fontSize: '15px' }}>{formatINR(loan.amount)}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', fontSize: '12px', color: '#475569' }}>
                          <span>Guarantor: <strong>{loan.guarantorName || '—'}</strong></span>
                          <span style={{ background: meta.bg, color: meta.color, padding: '2px 8px', borderRadius: '999px', fontWeight: 700, fontSize: '11px' }}>
                            {meta.label}
                          </span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px', paddingTop: '6px', borderTop: '1px dashed #cbd5e1', fontSize: '12px', color: '#334155' }}>
                          <span>Score: <strong>{isEligible ? `${sc}%` : '—'}</strong></span>
                          <span>Weight: <strong>{weight !== '—' ? `${weight}%` : 'Ignored (< ₹500)'}</strong></span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* 3. LENDING SUMMARY */}
            <section style={{ background: '#ffffff', borderRadius: '16px', padding: '16px', boxShadow: '0 1px 4px rgba(15,23,42,0.06)', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>Lending Summary</h2>
                <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b' }}>
                  {filteredLendings.length} {filteredLendings.length === 1 ? 'entry' : 'entries'}
                </span>
              </div>

              {filteredLendings.length === 0 ? (
                <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>
                  No lendings, advances, or deposits recorded yet.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {filteredLendings.map((item) => (
                    <div key={item.id} style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px', background: '#f8fafc' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '15px' }}>
                        <span>{item.person}</span>
                        <span>{formatINR(item.amount)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', fontSize: '12px', color: '#64748b' }}>
                        <span>Guarantor: {item.guarantorName || '—'}</span>
                        <span>{item.type || item.status || 'Active'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* TIMELINE */}
            {timeline.length > 0 && (
              <section style={{ background: '#ffffff', borderRadius: '16px', padding: '16px', boxShadow: '0 1px 4px rgba(15,23,42,0.06)', border: '1px solid #e2e8f0' }}>
                <h2 style={{ margin: '0 0 10px', fontSize: '15px', fontWeight: 800 }}>Recent Activity Timeline</h2>
                {timeline.slice(0, 6).map((evt) => (
                  <div key={evt.id} style={{ padding: '8px 0', borderTop: '1px solid #f1f5f9', fontSize: '13px' }}>
                    <div style={{ fontWeight: 700 }}>{evt.title} • {evt.actor}</div>
                    <div style={{ color: '#475569' }}>{evt.details}</div>
                    <div style={{ fontSize: '11px', color: '#94a3b8' }}>{evt.timestamp}</div>
                  </div>
                ))}
              </section>
            )}
          </div>
        )}

        {/* ================= LOAN REQUEST FORM ================= */}
        {activeTab === 'loan' && (
          <form onSubmit={handleSendLoanRequest} style={{ background: '#ffffff', borderRadius: '16px', padding: '18px', boxShadow: '0 1px 4px rgba(15,23,42,0.06)', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>Request Loan Form</h2>

            <label style={{ fontSize: '13px', fontWeight: 600 }}>
              Borrower Name
              <input type="text" value={borrowerName} onChange={(e) => setBorrowerName(e.target.value)} placeholder="e.g., Rahul Sharma" style={{ width: '100%', padding: '10px', marginTop: '4px', borderRadius: '10px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            </label>

            <label style={{ fontSize: '13px', fontWeight: 600 }}>
              Amount (INR)
              <input type="number" value={loanAmount} onChange={(e) => setLoanAmount(e.target.value)} placeholder="e.g., 10000" style={{ width: '100%', padding: '10px', marginTop: '4px', borderRadius: '10px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            </label>

            <label style={{ fontSize: '13px', fontWeight: 600 }}>
              Lender Name
              <input type="text" value={lenderName} onChange={(e) => setLenderName(e.target.value)} placeholder="e.g., Suresh Gupta" style={{ width: '100%', padding: '10px', marginTop: '4px', borderRadius: '10px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            </label>

            <label style={{ fontSize: '13px', fontWeight: 600 }}>
              Guarantor Name
              <input type="text" value={guarantorName} onChange={(e) => setGuarantorName(e.target.value)} placeholder="e.g., Amit Verma" style={{ width: '100%', padding: '10px', marginTop: '4px', borderRadius: '10px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 700, paddingTop: '4px' }}>
              <input type="checkbox" checked={interestPayable} onChange={(e) => setInterestPayable(e.target.checked)} />
              Is Interest Payable?
            </label>

            {interestPayable && (
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <label style={{ fontSize: '13px', fontWeight: 600 }}>
                  Rate of Interest (% p.m.)
                  <input type="number" step="0.1" value={rateOfInterest} onChange={(e) => setRateOfInterest(e.target.value)} placeholder="e.g., 1.5" style={{ width: '100%', padding: '8px', marginTop: '4px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                </label>

                <label style={{ fontSize: '13px', fontWeight: 600 }}>
                  Is interest payable:
                  <select value={interestMode} onChange={(e) => setInterestMode(e.target.value)} style={{ width: '100%', padding: '8px', marginTop: '4px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                    <option value="Monthly">Monthly</option>
                    <option value="With Principal">With Principal (One Installment)</option>
                  </select>
                </label>

                {interestMode === 'With Principal' && (
                  <>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600 }}>
                      <input type="checkbox" checked={interestCumulative} onChange={(e) => setInterestCumulative(e.target.checked)} />
                      Cumulative Interest?
                    </label>
                    {interestCumulative && (
                      <label style={{ fontSize: '13px', fontWeight: 600 }}>
                        Cumulation Frequency
                        <select value={cumulationFrequency} onChange={(e) => setCumulationFrequency(e.target.value)} style={{ width: '100%', padding: '8px', marginTop: '4px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                          <option value="Monthly">Monthly</option>
                          <option value="Quarterly">Quarterly</option>
                          <option value="Half Yearly">Half Yearly</option>
                        </select>
                      </label>
                    )}
                  </>
                )}
              </div>
            )}

            <button type="submit" style={{ background: '#0f172a', color: '#ffffff', border: 'none', padding: '13px', borderRadius: '12px', fontSize: '15px', fontWeight: 700, cursor: 'pointer', marginTop: '4px' }}>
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
            <button type="submit" style={{ background: '#0f172a', color: '#fff', border: 'none', padding: '13px', borderRadius: '12px', fontSize: '15px', fontWeight: 700, cursor: 'pointer' }}>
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
            <button type="submit" style={{ background: '#0f172a', color: '#fff', border: 'none', padding: '13px', borderRadius: '12px', fontSize: '15px', fontWeight: 700, cursor: 'pointer' }}>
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
            <button type="submit" style={{ background: '#0f172a', color: '#fff', border: 'none', padding: '13px', borderRadius: '12px', fontSize: '15px', fontWeight: 700, cursor: 'pointer' }}>
              Save Credit Purchase
            </button>
          </form>
        )}

        {/* ================= ALERTS ================= */}
        {activeTab === 'alerts' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>Live Alerts</h2>
            {alerts.length === 0 ? (
              <div style={{ background: '#ffffff', borderRadius: '16px', padding: '18px', fontSize: '14px', color: '#64748b', border: '1px solid #e2e8f0' }}>
                No alerts yet.
              </div>
            ) : (
              alerts.map((item) => (
                <div key={item.id} style={{ background: '#ffffff', borderRadius: '16px', padding: '16px', boxShadow: '0 1px 4px rgba(15,23,42,0.06)', border: '1px solid #e2e8f0', borderLeft: `5px solid ${item.resolved ? '#10b981' : '#f59e0b'}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '15px' }}>
                    <span>{item.person}</span>
                    <span>{formatINR(item.amount)}</span>
                  </div>
                  <div style={{ fontSize: '13px', color: '#475569', marginTop: '4px' }}>
                    Guarantor: <strong>{item.guarantorName}</strong> • Lender: <strong>{item.lenderName || '—'}</strong>
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                    Status: <strong>{item.auditStatus || 'Pending'}</strong> {item.auditTime ? `• ${item.auditTime}` : ''}
                  </div>

                  {!item.resolved && (
                    <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                      <button type="button" onClick={() => handleResolveAlert(item, true)} style={{ flex: 1, background: '#16a34a', color: '#fff', border: 'none', padding: '10px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}>
                        Accept
                      </button>
                      <button type="button" onClick={() => handleResolveAlert(item, false)} style={{ flex: 1, background: '#dc2626', color: '#fff', border: 'none', padding: '10px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}>
                        Reject
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => openWhatsApp(item)}
                    style={{ width: '100%', marginTop: '8px', background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', padding: '8px', borderRadius: '10px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Notify on WhatsApp
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* ================= PROFILE ================= */}
        {activeTab === 'profile' && (
          <div style={{ background: '#ffffff', borderRadius: '16px', padding: '18px', boxShadow: '0 1px 4px rgba(15,23,42,0.06)', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>Profile & Settings</h2>
            <div style={{ fontSize: '13px', color: '#475569', lineHeight: 1.6 }}>
              <div><strong>App:</strong> Rubil — Trust. Track. Transact.</div>
              <div><strong>Sync Status:</strong> {user ? 'Connected to Firebase' : 'Connecting...'}</div>
              <div style={{ wordBreak: 'break-all' }}><strong>Device ID:</strong> {user ? user.uid : '—'}</div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && 'Notification' in window) {
                  Notification.requestPermission().then((res) => showToast(`Notifications: ${res}`));
                } else {
                  showToast('Push notifications not supported here.');
                }
              }}
              style={{ background: '#0f172a', color: '#fff', border: 'none', padding: '12px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}
            >
              Enable Phone Notifications
            </button>

            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', padding: '12px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}
              >
                Clear All Transactions
              </button>
            ) : (
              <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '12px', padding: '12px' }}>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#991b1b', marginBottom: '8px' }}>
                  Delete all alerts, borrowings, lendings, and timeline entries?
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" onClick={handleClearAllTransactions} style={{ flex: 1, background: '#dc2626', color: '#fff', border: 'none', padding: '9px', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}>
                    Yes, Clear All
                  </button>
                  <button type="button" onClick={() => setConfirmClear(false)} style={{ flex: 1, background: '#e2e8f0', color: '#0f172a', border: 'none', padding: '9px', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* BOTTOM FOOTER: Loan | Advance | Deposit | Credit | Alerts */}
      <nav style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: '#ffffff', borderTop: '1px solid #e2e8f0', display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', padding: '8px 4px', zIndex: 40, boxShadow: '0 -2px 10px rgba(15,23,42,0.06)' }}>
        {[
          { key: 'loan', label: 'Loan', icon: '₹' },
          { key: 'advance', label: 'Advance', icon: '⏩' },
          { key: 'deposit', label: 'Deposit', icon: '🏦' },
          { key: 'credit', label: 'Credit', icon: '🧾' },
          { key: 'alerts', label: pendingAlertsCount > 0 ? `Alerts (${pendingAlertsCount})` : 'Alerts', icon: '🔔' },
        ].map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              style={{
                background: active ? '#0f172a' : 'transparent',
                color: active ? '#ffffff' : '#64748b',
                border: 'none',
                borderRadius: '10px',
                padding: '7px 2px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '2px',
                fontSize: '11px',
                fontWeight: active ? 800 : 600,
                cursor: 'pointer',
              }}
            >
              <span style={{ fontSize: '15px', lineHeight: 1 }}>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
