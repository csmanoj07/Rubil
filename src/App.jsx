import React, { useEffect, useState } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, setDoc, deleteDoc, collection, onSnapshot } from 'firebase/firestore';

// Initialize Firebase with your Rubil project configuration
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

const formatINR = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);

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

const STATUS_STYLE = {
  current: { bg: '#ecfdf5', text: '#047857', label: 'Current' },
  timely: { bg: '#eff6ff', text: '#1d4ed8', label: 'Timely' },
  delayed: { bg: '#fff7ed', text: '#c2410c', label: 'Delayed' },
  restructured: { bg: '#f5f3ff', text: '#6d28d9', label: 'Restructured' },
  disputed: { bg: '#fef2f2', text: '#b91c1c', label: 'Disputed' },
  settlement: { bg: '#fefce8', text: '#a16207', label: 'Settlement' },
};

export default function App() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [summaryTab, setSummaryTab] = useState('borrowings');

  const [alerts, setAlerts] = useState([]);
  const [borrowings, setBorrowings] = useState([]);
  const [lendings, setLendings] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [toast, setToast] = useState('');
  const [notifStatus, setNotifStatus] = useState(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  // Form state for new loan request
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [lenderName, setLenderName] = useState('');
  const [guarantorName, setGuarantorName] = useState('');
  const [guarantorPhone, setGuarantorPhone] = useState('');
  const [interestPayable, setInterestPayable] = useState(false);
  const [rateOfInterest, setRateOfInterest] = useState('');
  const [interestMode, setInterestMode] = useState('Monthly');
  const [interestCumulative, setInterestCumulative] = useState(false);
  const [cumulationFrequency, setCumulationFrequency] = useState('Monthly');

  const [confirmClear, setConfirmClear] = useState(false);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const syncSharedDoc = async (collectionName, id, data) => {
    if (!db) return;
    try {
      const ref = doc(db, 'artifacts', appId, 'public', 'data', collectionName, String(id));
      await setDoc(ref, data, { merge: true });
    } catch (err) {
      console.error(`Error syncing ${collectionName}:`, err);
      showToast('Sync error. Check Firestore rules.');
    }
  };

  const recordTimelineEvent = (title, actor, details) => {
    const entry = {
      id: `${Date.now()}`,
      title,
      actor,
      details,
      timestamp: nowLabel(),
      createdAtMs: Date.now(),
    };
    setTimeline((prev) => [entry, ...prev]);
    syncSharedDoc('timeline', entry.id, entry);
  };

  // Authenticate on mount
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
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return () => unsubscribe();
  }, []);

  // Subscribe to real-time Firestore collections
  useEffect(() => {
    if (!db || !user) return;

    const subscribe = (colName, setter) => {
      const ref = collection(db, 'artifacts', appId, 'public', 'data', colName);
      return onSnapshot(
        ref,
        (snapshot) => {
          const items = [];
          snapshot.forEach((docSnap) => {
            items.push({ id: docSnap.id, ...docSnap.data() });
          });
          items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
          setter(items);
        },
        (err) => console.error(`${colName} sync error:`, err)
      );
    };

    const unsubAlerts = subscribe('alerts', setAlerts);
    const unsubBorrowings = subscribe('borrowings', setBorrowings);
    const unsubLendings = subscribe('lendings', setLendings);
    const unsubTimeline = subscribe('timeline', setTimeline);

    return () => {
      unsubAlerts();
      unsubBorrowings();
      unsubLendings();
      unsubTimeline();
    };
  }, [user]);

  const handleEnableNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('Notifications not supported on this browser.');
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      setNotifStatus(permission);
      showToast(permission === 'granted' ? 'Phone alerts enabled!' : 'Permission denied.');
    } catch (err) {
      console.error(err);
      showToast('Could not enable notifications.');
    }
  };

  const handleSendGuarantorRequest = async (e) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!person.trim() || !numericAmount || numericAmount <= 0) {
      showToast('Enter borrower name and a valid amount.');
      return;
    }

    const id = `alert-${Date.now()}`;
    const newAlert = {
      id,
      type: 'guarantor_request',
      person: person.trim(),
      amount: numericAmount,
      lenderName: lenderName.trim() || 'Lender',
      guarantorName: guarantorName.trim() || 'Guarantor',
      guarantorPhone: guarantorPhone.trim(),
      interestPayable,
      rateOfInterest: interestPayable ? Number(rateOfInterest) || 0 : 0,
      interestMode,
      interestCumulative,
      cumulationFrequency,
      resolved: false,
      auditStatus: 'Pending Guarantor Approval',
      createdAt: nowLabel(),
      createdAtMs: Date.now(),
    };

    await syncSharedDoc('alerts', id, newAlert);
    recordTimelineEvent(
      'Guarantor Request Sent',
      newAlert.person,
      `Requested ${newAlert.guarantorName} to guarantee ${formatINR(numericAmount)} from ${newAlert.lenderName}.`
    );
    showToast('Guarantor request sent live!');
    setActiveTab('alerts');
  };

  const handleResolveAlert = async (target, isAccepted) => {
    const approvedAt = nowLabel();
    const updatedAlert = {
      ...target,
      resolved: true,
      auditStatus: isAccepted ? 'Accepted by Guarantor' : 'Rejected by Guarantor',
      auditTime: approvedAt,
    };

    await syncSharedDoc('alerts', target.id, updatedAlert);

    if (isAccepted) {
      recordTimelineEvent(
        'Guarantor Accepted',
        target.guarantorName || 'Guarantor',
        `Accepted ${formatINR(target.amount)} for ${target.person}.`
      );

      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        new Notification('Guarantor Accepted', {
          body: `${target.guarantorName || 'Guarantor'} accepted ${formatINR(target.amount)} for ${target.person}.`,
        });
      }

      const loanId = `loan-${Date.now()}`;
      const loanData = {
        id: loanId,
        person: target.person,
        lenderName: target.lenderName || 'Lender',
        amount: target.amount,
        guarantorName: target.guarantorName || 'Guarantor',
        interestPayable: target.interestPayable,
        rateOfInterest: target.rateOfInterest,
        interestMode: target.interestMode,
        status: 'current',
        score: 100,
        createdAt: approvedAt,
        createdAtMs: Date.now(),
      };

      await syncSharedDoc('borrowings', loanId, loanData);
      await syncSharedDoc('lendings', loanId, { ...loanData, person: target.lenderName || 'Lender', borrowerName: target.person });
      showToast('Accepted & added to Borrowings / Lendings!');
    } else {
      recordTimelineEvent(
        'Guarantor Rejected',
        target.guarantorName || 'Guarantor',
        `Rejected ${formatINR(target.amount)} for ${target.person}.`
      );
      showToast('Request rejected.');
    }
  };

  const handleClearAllTransactions = async () => {
    if (!db) return;
    try {
      const clearCol = async (name, items) => {
        for (const item of items) {
          await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', name, String(item.id)));
        }
      };
      await Promise.all([
        clearCol('alerts', alerts),
        clearCol('borrowings', borrowings),
        clearCol('lendings', lendings),
        clearCol('timeline', timeline),
      ]);
      setConfirmClear(false);
      showToast('All transactions cleared!');
    } catch (err) {
      console.error(err);
      showToast('Error clearing data.');
    }
  };

  const openWhatsAppAlert = (item) => {
    const cleanPhone = (item.guarantorPhone || '').replace(/\D/g, '');
    const appLink = typeof window !== 'undefined' ? window.location.origin : '';
    const msg = `Hi ${item.guarantorName || ''}, ${item.person} has requested you to be a guarantor for a loan of ${formatINR(item.amount)} on Rubil. Open the app to Accept/Reject: ${appLink}`;
    const url = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  // Weighted Trust Rating calculation
  const eligibleLoans = borrowings.filter((b) => Number(b.amount) >= 500);
  const totalEligibleAmount = eligibleLoans.reduce((sum, b) => sum + Number(b.amount), 0);
  const trustRating =
    totalEligibleAmount > 0
      ? (
          eligibleLoans.reduce((sum, b) => {
            const s = Number(b.score) || CATEGORY_SCORES[b.status] || 100;
            return sum + Number(b.amount) * s;
          }, 0) / totalEligibleAmount
        ).toFixed(1)
      : '—';

  const totalLendingAmount = lendings.reduce((sum, l) => sum + Number(l.amount || 0), 0);
  const pendingAlertsCount = alerts.filter((a) => !a.resolved).length;

  const s = {
    page: {
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      background: '#f1f5f9',
      minHeight: '100vh',
      color: '#0f172a',
      paddingBottom: '90px',
    },
    header: {
      background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
      color: '#fff',
      padding: '18px 20px',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      position: 'sticky',
      top: 0,
      zIndex: 30,
      boxShadow: '0 2px 10px rgba(15,23,42,0.18)',
    },
    card: {
      background: '#ffffff',
      borderRadius: '16px',
      padding: '18px',
      boxShadow: '0 2px 8px rgba(15,23,42,0.06)',
      border: '1px solid #e2e8f0',
    },
    heroCard: {
      background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 65%, #065f46 100%)',
      color: '#fff',
      borderRadius: '20px',
      padding: '20px',
      boxShadow: '0 10px 24px rgba(15,23,42,0.18)',
    },
    input: {
      width: '100%',
      padding: '11px 12px',
      marginTop: '6px',
      borderRadius: '10px',
      border: '1px solid #cbd5e1',
      fontSize: '14px',
      boxSizing: 'border-box',
      background: '#f8fafc',
      color: '#0f172a',
    },
    btnPrimary: {
      background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
      color: '#fff',
      border: 'none',
      padding: '13px 16px',
      borderRadius: '12px',
      fontSize: '15px',
      fontWeight: 700,
      cursor: 'pointer',
      width: '100%',
    },
    nav: {
      position: 'fixed',
      bottom: 0,
      left: 0,
      right: 0,
      background: 'rgba(255,255,255,0.96)',
      backdropFilter: 'blur(10px)',
      borderTop: '1px solid #e2e8f0',
      display: 'flex',
      justifyContent: 'space-around',
      padding: '10px 6px 14px',
      zIndex: 40,
    },
  };

  return (
    <div style={s.page}>
      {/* Header */}
      <header style={s.header}>
        <div>
          <h1 style={{ margin: 0, fontSize: '19px', fontWeight: 800, letterSpacing: '-0.02em' }}>Rubil</h1>
          <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: user ? '#10b981' : '#f59e0b', display: 'inline-block' }} />
            {user ? 'Live Cloud Sync Connected' : 'Connecting...'}
          </p>
        </div>
        <div style={{ background: 'rgba(255,255,255,0.12)', padding: '6px 12px', borderRadius: '999px', fontSize: '12px', fontWeight: 700 }}>
          Trust: {trustRating}{trustRating !== '—' ? '%' : ''}
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div style={{ position: 'fixed', top: '80px', left: '50%', transform: 'translateX(-50%)', background: '#0f172a', color: '#fff', padding: '10px 18px', borderRadius: '999px', fontSize: '13px', fontWeight: 600, zIndex: 60, boxShadow: '0 8px 20px rgba(0,0,0,0.2)' }}>
          {toast}
        </div>
      )}

      <main style={{ maxWidth: '540px', margin: '0 auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* DASHBOARD TAB */}
        {activeTab === 'dashboard' && (
          <>
            <div style={s.heroCard}>
              <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#a7f3d0', fontWeight: 700 }}>
                Your Trust Rating
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px' }}>
                <div style={{ fontSize: '40px', fontWeight: 900, letterSpacing: '-0.03em' }}>
                  {trustRating}{trustRating !== '—' ? '%' : ''}
                </div>
                <div style={{ fontSize: '12px', color: '#a7f3d0', background: 'rgba(16,185,129,0.18)', padding: '5px 10px', borderRadius: '999px', fontWeight: 700 }}>
                  {eligibleLoans.length} Active Loans
                </div>
              </div>
              <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,0.14)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: '10px', padding: '10px' }}>
                  <div style={{ fontSize: '11px', color: '#cbd5e1' }}>Total Borrowed</div>
                  <div style={{ fontSize: '16px', fontWeight: 800, color: '#fff', marginTop: '2px' }}>{formatINR(totalEligibleAmount)}</div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: '10px', padding: '10px' }}>
                  <div style={{ fontSize: '11px', color: '#cbd5e1' }}>Total Lent</div>
                  <div style={{ fontSize: '16px', fontWeight: 800, color: '#6ee7b7', marginTop: '2px' }}>{formatINR(totalLendingAmount)}</div>
                </div>
              </div>
              <div style={{ marginTop: '10px', display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#cbd5e1' }}>
                <span>Current • Timely 100%</span>
                <span>Delayed 50%</span>
                <span>Settlement 25%</span>
              </div>
            </div>

            {/* Borrowings / Lendings Toggle */}
            <div style={{ display: 'flex', background: '#e2e8f0', borderRadius: '12px', padding: '4px', gap: '4px' }}>
              {['borrowings', 'lendings'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSummaryTab(tab)}
                  style={{
                    flex: 1,
                    border: 'none',
                    borderRadius: '9px',
                    padding: '9px',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: summaryTab === tab ? '#fff' : 'transparent',
                    color: summaryTab === tab ? '#0f172a' : '#475569',
                    boxShadow: summaryTab === tab ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  }}
                >
                  {tab === 'borrowings' ? `Borrowings (${borrowings.length})` : `Lendings (${lendings.length})`}
                </button>
              ))}
            </div>

            {/* Summary List */}
            <div style={s.card}>
              <h2 style={{ margin: '0 0 12px', fontSize: '16px', fontWeight: 800 }}>
                {summaryTab === 'borrowings' ? 'Borrowings Summary' : 'Lendings Summary'}
              </h2>
              {(summaryTab === 'borrowings' ? borrowings : lendings).length === 0 ? (
                <p style={{ margin: 0, fontSize: '14px', color: '#64748b', lineHeight: 1.5 }}>
                  No {summaryTab} yet. Tap <strong>+ Request</strong> below to create a loan and send it to your guarantor!
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {(summaryTab === 'borrowings' ? borrowings : lendings).map((loan) => {
                    const weight =
                      summaryTab === 'borrowings' && totalEligibleAmount > 0 && Number(loan.amount) >= 500
                        ? ((Number(loan.amount) / totalEligibleAmount) * 100).toFixed(1)
                        : '0.0';
                    const badge = STATUS_STYLE[loan.status] || STATUS_STYLE.current;
                    return (
                      <div key={loan.id} style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '13px', background: '#f8fafc' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 700, fontSize: '15px' }}>
                            {summaryTab === 'borrowings' ? loan.person : loan.borrowerName || loan.person}
                          </span>
                          <span style={{ fontWeight: 800, fontSize: '16px', color: '#0f172a' }}>
                            {formatINR(loan.amount)}
                          </span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px', fontSize: '12px', color: '#475569' }}>
                          <span style={{ background: badge.bg, color: badge.text, padding: '3px 8px', borderRadius: '999px', fontWeight: 700, fontSize: '11px' }}>
                            {badge.label}
                          </span>
                          <span>
                            Guarantor: <strong>{loan.guarantorName || '—'}</strong>
                          </span>
                        </div>
                        {summaryTab === 'borrowings' && (
                          <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px dashed #cbd5e1', display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#334155' }}>
                            <span>Score: <strong>{loan.score || 100}%</strong></span>
                            <span>Weight: <strong>{weight}%</strong></span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Recent Timeline */}
            {timeline.length > 0 && (
              <div style={s.card}>
                <h2 style={{ margin: '0 0 10px', fontSize: '16px', fontWeight: 800 }}>Activity Timeline</h2>
                {timeline.slice(0, 6).map((item) => (
                  <div key={item.id} style={{ borderTop: '1px solid #f1f5f9', padding: '10px 0', fontSize: '13px' }}>
                    <div style={{ fontWeight: 700, color: '#0f172a' }}>{item.title} <span style={{ color: '#64748b', fontWeight: 500 }}>• {item.actor}</span></div>
                    <div style={{ color: '#475569', marginTop: '2px' }}>{item.details}</div>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '3px' }}>{item.timestamp}</div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* NEW REQUEST TAB */}
        {activeTab === 'request' && (
          <form onSubmit={handleSendGuarantorRequest} style={{ ...s.card, display: 'flex', flexDirection: 'column', gap: '13px' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>New Loan Request</h2>
              <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#64748b' }}>
                Step 1: Send to Guarantor for instant approval.
              </p>
            </div>

            <label style={{ fontSize: '13px', fontWeight: 700 }}>
              Borrower Name
              <input type="text" value={person} onChange={(e) => setPerson(e.target.value)} placeholder="e.g., Rahul Sharma" style={s.input} />
            </label>

            <label style={{ fontSize: '13px', fontWeight: 700 }}>
              Amount (INR)
              <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g., 10000" style={s.input} />
            </label>

            <label style={{ fontSize: '13px', fontWeight: 700 }}>
              Lender Name
              <input type="text" value={lenderName} onChange={(e) => setLenderName(e.target.value)} placeholder="e.g., Suresh Gupta" style={s.input} />
            </label>

            <label style={{ fontSize: '13px', fontWeight: 700 }}>
              Guarantor Name
              <input type="text" value={guarantorName} onChange={(e) => setGuarantorName(e.target.value)} placeholder="e.g., Amit Verma" style={s.input} />
            </label>

            <label style={{ fontSize: '13px', fontWeight: 700 }}>
              Guarantor WhatsApp Number (optional)
              <input type="tel" value={guarantorPhone} onChange={(e) => setGuarantorPhone(e.target.value)} placeholder="e.g., 919876543210" style={s.input} />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', fontWeight: 700, padding: '10px 12px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <input type="checkbox" checked={interestPayable} onChange={(e) => setInterestPayable(e.target.checked)} style={{ width: '18px', height: '18px' }} />
              Is Interest Payable?
            </label>

            {interestPayable && (
              <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '10px', border: '1px solid #e2e8f0' }}>
                <label style={{ fontSize: '13px', fontWeight: 700 }}>
                  Rate of Interest (% p.m.)
                  <input type="number" step="0.1" value={rateOfInterest} onChange={(e) => setRateOfInterest(e.target.value)} placeholder="e.g., 1.5" style={s.input} />
                </label>

                <label style={{ fontSize: '13px', fontWeight: 700 }}>
                  Is interest payable:
                  <select value={interestMode} onChange={(e) => setInterestMode(e.target.value)} style={s.input}>
                    <option value="Monthly">Monthly</option>
                    <option value="With Principal">With Principal (One Installment)</option>
                  </select>
                </label>

                {interestMode === 'With Principal' && (
                  <>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700 }}>
                      <input type="checkbox" checked={interestCumulative} onChange={(e) => setInterestCumulative(e.target.checked)} />
                      Cumulative Interest?
                    </label>
                    {interestCumulative && (
                      <label style={{ fontSize: '13px', fontWeight: 700 }}>
                        Cumulation Frequency
                        <select value={cumulationFrequency} onChange={(e) => setCumulationFrequency(e.target.value)} style={s.input}>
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

            <button type="submit" style={s.btnPrimary}>
              Send Request to Guarantor
            </button>
          </form>
        )}

        {/* ALERTS TAB */}
        {activeTab === 'alerts' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>Live Alerts</h2>
              <button
                type="button"
                onClick={handleEnableNotifications}
                style={{ background: '#e2e8f0', border: 'none', borderRadius: '999px', padding: '6px 12px', fontSize: '11px', fontWeight: 700, cursor: 'pointer', color: '#0f172a' }}
              >
                {notifStatus === 'granted' ? 'Alerts ON' : 'Enable Alerts'}
              </button>
            </div>

            {alerts.length === 0 ? (
              <div style={s.card}>
                <p style={{ margin: 0, fontSize: '14px', color: '#64748b' }}>No alerts yet. Requests will appear here instantly.</p>
              </div>
            ) : (
              alerts.map((item) => (
                <div
                  key={item.id}
                  style={{
                    ...s.card,
                    borderLeft: `5px solid ${item.resolved ? '#10b981' : '#f59e0b'}`,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '16px' }}>
                    <span>{item.person}</span>
                    <span>{formatINR(item.amount)}</span>
                  </div>
                  <div style={{ fontSize: '13px', color: '#475569', marginTop: '6px' }}>
                    Lender: <strong>{item.lenderName || '—'}</strong> • Guarantor: <strong>{item.guarantorName}</strong>
                  </div>
                  {item.interestPayable && (
                    <div style={{ fontSize: '12px', color: '#0f766e', marginTop: '4px', fontWeight: 600 }}>
                      Interest: {item.rateOfInterest}% p.m. ({item.interestMode})
                    </div>
                  )}
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                    Status: <strong>{item.auditStatus || 'Pending'}</strong> {item.auditTime ? `• ${item.auditTime}` : ''}
                  </div>

                  {!item.resolved && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '12px' }}>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => handleResolveAlert(item, true)}
                          style={{ flex: 1, background: '#16a34a', color: '#fff', border: 'none', padding: '11px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveAlert(item, false)}
                          style={{ flex: 1, background: '#dc2626', color: '#fff', border: 'none', padding: '11px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}
                        >
                          Reject
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => openWhatsAppAlert(item)}
                        style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #86efac', padding: '9px', borderRadius: '10px', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}
                      >
                        Notify on WhatsApp
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* PROFILE TAB */}
        {activeTab === 'profile' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={s.card}>
              <h2 style={{ margin: '0 0 6px', fontSize: '18px', fontWeight: 800 }}>Profile & Settings</h2>
              <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>
                Project: <strong>rubil-71b09</strong> • Status: <strong style={{ color: '#059669' }}>{user ? 'Connected' : 'Offline'}</strong>
              </p>
            </div>

            <div style={s.card}>
              <h3 style={{ margin: '0 0 8px', fontSize: '15px', fontWeight: 700 }}>Phone Notifications</h3>
              <button type="button" onClick={handleEnableNotifications} style={s.btnPrimary}>
                {notifStatus === 'granted' ? 'Notifications Enabled' : 'Enable Phone Notifications'}
              </button>
            </div>

            <div style={s.card}>
              <h3 style={{ margin: '0 0 8px', fontSize: '15px', fontWeight: 700, color: '#b91c1c' }}>Reset Test Data</h3>
              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  style={{ width: '100%', background: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5', padding: '12px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Clear All Transactions
                </button>
              ) : (
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={handleClearAllTransactions}
                    style={{ flex: 1, background: '#dc2626', color: '#fff', border: 'none', padding: '11px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Yes, Clear All
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    style={{ flex: 1, background: '#e2e8f0', color: '#0f172a', border: 'none', padding: '11px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Bottom Navigation */}
      <nav
        style={{
          ...s.nav,
          width: '100%',
          maxWidth: '540px',
          left: '50%',
          right: 'auto',
          transform: 'translateX(-50%)',
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '4px',
          padding: '8px 10px 14px',
          boxSizing: 'border-box',
          boxShadow: '0 -2px 12px rgba(15,23,42,0.08)',
        }}
      >
        {[
          { id: 'dashboard', label: 'Dashboard' },
          { id: 'request', label: '+ Request' },
          { id: 'alerts', label: pendingAlertsCount > 0 ? `Alerts (${pendingAlertsCount})` : 'Alerts' },
          { id: 'profile', label: 'Profile' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            style={{
              background: activeTab === item.id ? '#0f172a' : 'transparent',
              border: 'none',
              borderRadius: '10px',
              fontSize: '12px',
              fontWeight: activeTab === item.id ? 700 : 600,
              color: activeTab === item.id ? '#ffffff' : '#64748b',
              cursor: 'pointer',
              padding: '9px 4px',
              textAlign: 'center',
              whiteSpace: 'nowrap',
            }}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
