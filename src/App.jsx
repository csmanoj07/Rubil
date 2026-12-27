import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, setDoc, deleteDoc, collection, onSnapshot } from 'firebase/firestore';

// --- Firebase Setup ---
const firebaseConfig =
  typeof __firebase_config !== 'undefined'
    ? JSON.parse(__firebase_config)
    : {
        apiKey: 'AIzaSyCR4flRhka2tYFnY5Ziem-bUP8s09m8zqk',
        authDomain: 'rubil-71b09.firebaseapp.com',
        projectId: 'rubil-71b09',
        storageBucket: 'rubil-71b09.firebasestorage.app',
        messagingSenderId: '127325739515',
        appId: '1:127325739515:web:54d756e2325912c7d6535e',
      };

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'rubil-71b09';

// --- Helpers & Constants ---
const formatINR = (num) => {
  const n = Number(num) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n);
};

const CATEGORY_LABELS = {
  current: { label: 'Current', color: '#0369a1', bg: '#bae6fd' },
  timely: { label: 'Timely', color: '#047857', bg: '#a7f3d0' },
  delayed: { label: 'Delayed', color: '#b45309', bg: '#fde68a' },
  restructured: { label: 'Restructured', color: '#6d28d9', bg: '#ddd6fe' },
  disputed: { label: 'Disputed', color: '#be123c', bg: '#fecdd3' },
  settlements: { label: 'Settlements', color: '#475569', bg: '#e2e8f0' },
};

const getLoanScore = (loan) => {
  const cat = (loan.category || 'current').toLowerCase();
  if (cat === 'timely') return 100;
  if (cat === 'delayed') return 50;
  if (cat === 'restructured') return 60;
  if (cat === 'disputed') return 80;
  if (cat === 'settlements') return 25;
  const totalDue = Number(loan.totalDue || 1);
  const onTimeDue = Number(loan.onTimeDue != null ? loan.onTimeDue : totalDue);
  return Math.round((onTimeDue / totalDue) * 100);
};

export default function App() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState('');

  // Data synced from Firebase
  const [borrowings, setBorrowings] = useState([]);
  const [lendings, setLendings] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [timeline, setTimeline] = useState([]);

  // Loan Request Form State
  const [loanBorrower, setLoanBorrower] = useState('');
  const [loanAmount, setLoanAmount] = useState('');
  const [loanLender, setLoanLender] = useState('');
  const [loanGuarantor, setLoanGuarantor] = useState('');
  const [interestPayable, setInterestPayable] = useState(true);
  const [rateOfInterest, setRateOfInterest] = useState('2');
  const [interestSchedule, setInterestSchedule] = useState('Monthly');
  const [interestCumulative, setInterestCumulative] = useState(false);
  const [cumulationFrequency, setCumulationFrequency] = useState('Monthly');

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
  const [credPeriod, setCredPeriod] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  // 1. Firebase Auth
  useEffect(() => {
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

  // 2. Real-time Firestore Subscriptions
  useEffect(() => {
    if (!user) return;
    const unsubB = onSnapshot(
      collection(db, 'artifacts', appId, 'public', 'data', 'borrowings'),
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        list.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        setBorrowings(list);
      },
      (err) => console.error('Borrowings sync error:', err)
    );
    const unsubL = onSnapshot(
      collection(db, 'artifacts', appId, 'public', 'data', 'lendings'),
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        list.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        setLendings(list);
      },
      (err) => console.error('Lendings sync error:', err)
    );
    const unsubA = onSnapshot(
      collection(db, 'artifacts', appId, 'public', 'data', 'alerts'),
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        list.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        setAlerts(list);
      },
      (err) => console.error('Alerts sync error:', err)
    );
    const unsubT = onSnapshot(
      collection(db, 'artifacts', appId, 'public', 'data', 'timeline'),
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        list.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        setTimeline(list);
      },
      (err) => console.error('Timeline sync error:', err)
    );
    return () => {
      unsubB();
      unsubL();
      unsubA();
      unsubT();
    };
  }, [user]);

  const syncDoc = async (colName, id, data) => {
    try {
      await setDoc(doc(db, 'artifacts', appId, 'public', 'data', colName, id), data);
    } catch (err) {
      console.error(`Sync error (${colName}):`, err);
    }
  };

  const recordTimeline = async (title, actor, details) => {
    const id = `tl_${Date.now()}`;
    await syncDoc('timeline', id, {
      title,
      actor,
      details,
      time: new Date().toLocaleString('en-IN'),
      createdAtMs: Date.now(),
    });
  };

  // --- Scoring Calculations (Loans >= ₹500 only) ---
  const eligibleBorrowings = useMemo(
    () => borrowings.filter((b) => Number(b.amount || 0) >= 500),
    [borrowings]
  );

  const totalEligibleAmount = useMemo(
    () => eligibleBorrowings.reduce((sum, b) => sum + Number(b.amount || 0), 0),
    [eligibleBorrowings]
  );

  const totalLendingAmount = useMemo(
    () => lendings.reduce((sum, l) => sum + Number(l.amount || 0), 0),
    [lendings]
  );

  const trustRating = useMemo(() => {
    if (totalEligibleAmount === 0) return '—';
    const weightedSum = eligibleBorrowings.reduce(
      (sum, b) => sum + getLoanScore(b) * Number(b.amount || 0),
      0
    );
    return Math.round(weightedSum / totalEligibleAmount);
  }, [eligibleBorrowings, totalEligibleAmount]);

  const categoryCounts = useMemo(() => {
    const counts = { current: 0, timely: 0, delayed: 0, restructured: 0, disputed: 0, settlements: 0 };
    borrowings.forEach((b) => {
      const cat = (b.category || 'current').toLowerCase();
      if (counts[cat] !== undefined) counts[cat] += 1;
    });
    return counts;
  }, [borrowings]);

  const pendingAlertsCount = useMemo(
    () => alerts.filter((a) => !a.resolved).length,
    [alerts]
  );

  // Filtered lists for Search
  const q = searchQuery.trim().toLowerCase();
  const filteredBorrowings = useMemo(
    () =>
      !q
        ? borrowings
        : borrowings.filter((b) =>
            `${b.person || ''} ${b.lender || ''} ${b.guarantorName || ''} ${b.type || ''}`
              .toLowerCase()
              .includes(q)
          ),
    [borrowings, q]
  );
  const filteredLendings = useMemo(
    () =>
      !q
        ? lendings
        : lendings.filter((l) =>
            `${l.person || ''} ${l.party || ''} ${l.type || ''}`.toLowerCase().includes(q)
          ),
    [lendings, q]
  );

  // --- Form Handlers ---
  const handleSendLoanRequest = async (e) => {
    e.preventDefault();
    if (!loanBorrower || !loanAmount || !loanGuarantor) {
      showToast('Please enter Borrower, Amount, and Guarantor.');
      return;
    }
    const id = `loan_${Date.now()}`;
    const amt = Number(loanAmount);
    const alertObj = {
      id,
      type: 'Guarantor Request',
      person: loanBorrower,
      lender: loanLender || 'TBD',
      guarantorName: loanGuarantor,
      amount: amt,
      interestPayable,
      rateOfInterest: interestPayable ? rateOfInterest : '0',
      interestSchedule: interestPayable ? interestSchedule : 'None',
      interestCumulative: interestPayable && interestSchedule === 'With Principal' ? interestCumulative : false,
      cumulationFrequency,
      resolved: false,
      auditStatus: 'Pending Guarantor Approval',
      createdAtMs: Date.now(),
    };
    await syncDoc('alerts', id, alertObj);
    await recordTimeline('Loan Request Sent', loanBorrower, `Requested ${formatINR(amt)} with guarantor ${loanGuarantor}.`);
    setLoanBorrower('');
    setLoanAmount('');
    setLoanLender('');
    setLoanGuarantor('');
    showToast('Request sent to Guarantor!');
    setActiveTab('alerts');
  };

  const handleAlertDecision = async (alertItem, isAccepted) => {
    const approvedAt = new Date().toLocaleString('en-IN');
    await syncDoc('alerts', alertItem.id, {
      ...alertItem,
      resolved: true,
      auditStatus: isAccepted ? 'Accepted by Guarantor' : 'Rejected by Guarantor',
      auditTime: approvedAt,
    });
    if (isAccepted) {
      await syncDoc('borrowings', `b_${alertItem.id}`, {
        id: `b_${alertItem.id}`,
        type: 'Loan',
        person: alertItem.person,
        lender: alertItem.lender,
        guarantorName: alertItem.guarantorName,
        amount: alertItem.amount,
        category: 'current',
        totalDue: 1,
        onTimeDue: 1,
        createdAtMs: Date.now(),
      });
      await recordTimeline('Guarantor Accepted', alertItem.guarantorName || 'Guarantor', `Accepted ${formatINR(alertItem.amount)} for ${alertItem.person}.`);
      showToast('Guarantor request accepted!');
    } else {
      await recordTimeline('Guarantor Rejected', alertItem.guarantorName || 'Guarantor', `Rejected ${formatINR(alertItem.amount)} for ${alertItem.person}.`);
      showToast('Guarantor request rejected.');
    }
  };

  const handleSaveAdvance = async (e) => {
    e.preventDefault();
    if (!advParty || !advAmount) {
      showToast('Enter Party Name and Amount.');
      return;
    }
    const id = `adv_${Date.now()}`;
    await syncDoc('lendings', id, {
      id,
      type: 'Advance',
      person: advParty,
      amount: Number(advAmount),
      notes: advNotes,
      status: 'Active',
      createdAtMs: Date.now(),
    });
    await recordTimeline('Advance Recorded', advParty, `Advance of ${formatINR(advAmount)} saved.`);
    setAdvParty('');
    setAdvAmount('');
    setAdvNotes('');
    showToast('Advance saved!');
    setActiveTab('dashboard');
  };

  const handleSaveDeposit = async (e) => {
    e.preventDefault();
    if (!depWith || !depAmount) {
      showToast('Enter Deposited With and Amount.');
      return;
    }
    const id = `dep_${Date.now()}`;
    await syncDoc('lendings', id, {
      id,
      type: 'Deposit',
      person: depWith,
      amount: Number(depAmount),
      date: depDate,
      status: 'Active',
      createdAtMs: Date.now(),
    });
    await recordTimeline('Deposit Recorded', depWith, `Deposit of ${formatINR(depAmount)} saved.`);
    setDepWith('');
    setDepAmount('');
    setDepDate('');
    showToast('Deposit saved!');
    setActiveTab('dashboard');
  };

  const handleSaveCredit = async (e) => {
    e.preventDefault();
    if (!credVendor || !credAmount) {
      showToast('Enter Vendor Name and Amount.');
      return;
    }
    const id = `cred_${Date.now()}`;
    await syncDoc('borrowings', id, {
      id,
      type: 'Credit Purchase',
      person: credVendor,
      lender: credVendor,
      amount: Number(credAmount),
      creditPeriod: credPeriod,
      category: 'current',
      totalDue: 1,
      onTimeDue: 1,
      createdAtMs: Date.now(),
    });
    await recordTimeline('Credit Purchase Recorded', credVendor, `Credit purchase of ${formatINR(credAmount)} saved.`);
    setCredVendor('');
    setCredAmount('');
    setCredPeriod('');
    showToast('Credit Purchase saved!');
    setActiveTab('dashboard');
  };

  const handleClearAll = async () => {
    try {
      for (const b of borrowings) {
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'borrowings', b.id));
      }
      for (const l of lendings) {
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'lendings', l.id));
      }
      for (const a of alerts) {
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'alerts', a.id));
      }
      for (const t of timeline) {
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'timeline', t.id));
      }
      showToast('All transactions cleared.');
    } catch (err) {
      console.error('Clear error:', err);
      showToast('Error clearing data.');
    }
  };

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

            {/* 2. BORROWING SUMMARY */}
            <section style={{ background: '#ffffff', borderRadius: '16px', padding: '16px', border: '1px solid #e2e8f0', boxShadow: '0 1px 4px rgba(15,23,42,0.04)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#059669' }}>Borrowing Summary</h2>
                <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>{filteredBorrowings.length} items</span>
              </div>
              {filteredBorrowings.length === 0 ? (
                <div style={{ fontSize: '13px', color: '#94a3b8', textAlign: 'center', padding: '14px 0' }}>
                  No borrowings yet. Tap <strong>Loan</strong> or <strong>Credit</strong> below to add one.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {filteredBorrowings.map((b) => {
                    const amt = Number(b.amount || 0);
                    const weight = amt >= 500 && totalEligibleAmount > 0 ? Math.round((amt / totalEligibleAmount) * 100) : 0;
                    const score = getLoanScore(b);
                    return (
                      <div key={b.id} style={{ padding: '12px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 700, fontSize: '14px' }}>{b.person || b.lender || 'Entry'}</span>
                          <span style={{ fontWeight: 800, fontSize: '14px', color: '#059669' }}>{formatINR(amt)}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', fontSize: '11px', color: '#64748b' }}>
                          <span>{b.type || 'Loan'} • Score: <strong>{score}%</strong></span>
                          <span>Weight: <strong>{weight}%</strong></span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* 3. LENDING SUMMARY */}
            <section style={{ background: '#ffffff', borderRadius: '16px', padding: '16px', border: '1px solid #e2e8f0', boxShadow: '0 1px 4px rgba(15,23,42,0.04)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#0284c7' }}>Lending Summary</h2>
                <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>{filteredLendings.length} items</span>
              </div>
              {filteredLendings.length === 0 ? (
                <div style={{ fontSize: '13px', color: '#94a3b8', textAlign: 'center', padding: '14px 0' }}>
                  No lendings yet. Tap <strong>Advance</strong> or <strong>Deposit</strong> below to add one.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {filteredLendings.map((l) => (
                    <div key={l.id} style={{ padding: '12px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 700, fontSize: '14px' }}>{l.person || 'Entry'}</span>
                        <span style={{ fontWeight: 800, fontSize: '14px', color: '#0284c7' }}>{formatINR(l.amount)}</span>
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                        {l.type || 'Lending'} • {l.status || 'Active'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ================= LOAN REQUEST FORM ================= */}
        {activeTab === 'loan' && (
          <form onSubmit={handleSendLoanRequest} style={{ background: '#ffffff', borderRadius: '16px', padding: '18px', boxShadow: '0 1px 4px rgba(15,23,42,0.06)', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#059669' }}>Request Loan Form</h2>
            <input type="text" value={loanBorrower} onChange={(e) => setLoanBorrower(e.target.value)} placeholder="Borrower Name" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            <input type="number" value={loanAmount} onChange={(e) => setLoanAmount(e.target.value)} placeholder="Amount (INR)" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            <input type="text" value={loanLender} onChange={(e) => setLoanLender(e.target.value)} placeholder="Lender Name" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            <input type="text" value={loanGuarantor} onChange={(e) => setLoanGuarantor(e.target.value)} placeholder="Guarantor Name" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />

            <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600 }}>
                <input type="checkbox" checked={interestPayable} onChange={(e) => setInterestPayable(e.target.checked)} />
                Is Interest Payable?
              </label>
              {interestPayable && (
                <>
                  <input type="number" step="0.1" value={rateOfInterest} onChange={(e) => setRateOfInterest(e.target.value)} placeholder="Rate of Interest (% p.m.)" style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                  <select value={interestSchedule} onChange={(e) => setInterestSchedule(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                    <option value="Monthly">Monthly</option>
                    <option value="With Principal">With Principal (One Installment)</option>
                  </select>
                  {interestSchedule === 'With Principal' && (
                    <>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                        <input type="checkbox" checked={interestCumulative} onChange={(e) => setInterestCumulative(e.target.checked)} />
                        Cumulative Interest?
                      </label>
                      {interestCumulative && (
                        <select value={cumulationFrequency} onChange={(e) => setCumulationFrequency(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                          <option value="Monthly">Monthly</option>
                          <option value="Quarterly">Quarterly</option>
                          <option value="Half Yearly">Half Yearly</option>
                        </select>
                      )}
                    </>
                  )}
                </>
              )}
            </div>

            <button type="submit" style={{ background: '#059669', color: '#ffffff', border: 'none', padding: '13px', borderRadius: '12px', fontSize: '15px', fontWeight: 700, cursor: 'pointer', marginTop: '4px' }}>
              Send Request to Guarantor
            </button>
          </form>
        )}

        {/* ================= ADVANCE FORM ================= */}
        {activeTab === 'advance' && (
          <form onSubmit={handleSaveAdvance} style={{ background: '#ffffff', borderRadius: '16px', padding: '18px', boxShadow: '0 1px 4px rgba(15,23,42,0.06)', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0284c7' }}>Advance Form</h2>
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
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0284c7' }}>Deposit Form</h2>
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
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#059669' }}>Credit Purchase Form</h2>
            <input type="text" value={credVendor} onChange={(e) => setCredVendor(e.target.value)} placeholder="Seller / Vendor Name" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            <input type="number" value={credAmount} onChange={(e) => setCredAmount(e.target.value)} placeholder="Invoice Amount (INR)" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            <input type="text" value={credPeriod} onChange={(e) => setCredPeriod(e.target.value)} placeholder="Credit Period (e.g., 30 days)" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            <button type="submit" style={{ background: '#059669', color: '#fff', border: 'none', padding: '13px', borderRadius: '12px', fontSize: '15px', fontWeight: 700, cursor: 'pointer' }}>
              Save Credit Purchase
            </button>
          </form>
        )}

        {/* ================= ALERTS TAB ================= */}
        {activeTab === 'alerts' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ margin: '0 0 4px', fontSize: '18px', fontWeight: 800 }}>Live Alerts</h2>
            {alerts.length === 0 ? (
              <div style={{ background: '#fff', padding: '20px', borderRadius: '14px', textAlign: 'center', color: '#94a3b8', border: '1px solid #e2e8f0' }}>
                No alerts right now.
              </div>
            ) : (
              alerts.map((a) => (
                <div key={a.id} style={{ background: '#fff', padding: '14px', borderRadius: '14px', border: '1px solid #e2e8f0', boxShadow: '0 1px 4px rgba(15,23,42,0.04)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 700, fontSize: '14px' }}>{a.type || 'Alert'}</span>
                    <span style={{ fontWeight: 800, color: '#059669' }}>{formatINR(a.amount)}</span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px' }}>
                    Borrower: <strong>{a.person}</strong> • Guarantor: <strong>{a.guarantorName}</strong>
                  </div>
                  <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                    Status: <strong>{a.auditStatus}</strong>
                  </div>
                  {!a.resolved && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '10px' }}>
                      <button type="button" onClick={() => handleAlertDecision(a, true)} style={{ background: '#059669', color: '#fff', border: 'none', padding: '9px', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}>
                        Accept
                      </button>
                      <button type="button" onClick={() => handleAlertDecision(a, false)} style={{ background: '#e11d48', color: '#fff', border: 'none', padding: '9px', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}>
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* ================= PROFILE TAB ================= */}
        {activeTab === 'profile' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>Profile & Settings</h2>
            <div style={{ background: '#fff', padding: '16px', borderRadius: '14px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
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
              <button
                type="button"
                onClick={handleClearAll}
                style={{ background: '#fff1f2', color: '#be123c', border: '1px solid #fecdd3', padding: '12px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}
              >
                Clear All Transactions
              </button>
            </div>
          </div>
        )}
      </main>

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
