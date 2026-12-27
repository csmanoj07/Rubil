import React, { useEffect, useState } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, setDoc, collection, onSnapshot } from 'firebase/firestore';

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

export default function App() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [alerts, setAlerts] = useState([]);
  const [borrowings, setBorrowings] = useState([]);
  const [lendings, setLendings] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [toast, setToast] = useState('');

  // Form state for new loan request
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [guarantorName, setGuarantorName] = useState('');
  const [interestPayable, setInterestPayable] = useState(false);
  const [rateOfInterest, setRateOfInterest] = useState('');
  const [interestMode, setInterestMode] = useState('Monthly');
  const [interestCumulative, setInterestCumulative] = useState(false);
  const [cumulationFrequency, setCumulationFrequency] = useState('Monthly');

  const [guarantorStatus, setGuarantorStatus] = useState('idle');
  const [guarantorApprovedAt, setGuarantorApprovedAt] = useState('');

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
  };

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

  useEffect(() => {
    if (!db || !user) return;

    const alertsRef = collection(db, 'artifacts', appId, 'public', 'data', 'alerts');
    const unsubAlerts = onSnapshot(
      alertsRef,
      (snapshot) => {
        const items = [];
        snapshot.forEach((docSnap) => {
          items.push({ id: docSnap.id, ...docSnap.data() });
        });
        items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        setAlerts(items);
      },
      (err) => console.error('Alerts sync error:', err)
    );

    const borrowingsRef = collection(db, 'artifacts', appId, 'public', 'data', 'borrowings');
    const unsubBorrowings = onSnapshot(
      borrowingsRef,
      (snapshot) => {
        const items = [];
        snapshot.forEach((docSnap) => {
          items.push({ id: docSnap.id, ...docSnap.data() });
        });
        items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        setBorrowings(items);
      },
      (err) => console.error('Borrowings sync error:', err)
    );

    const lendingsRef = collection(db, 'artifacts', appId, 'public', 'data', 'lendings');
    const unsubLendings = onSnapshot(
      lendingsRef,
      (snapshot) => {
        const items = [];
        snapshot.forEach((docSnap) => {
          items.push({ id: docSnap.id, ...docSnap.data() });
        });
        items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        setLendings(items);
      },
      (err) => console.error('Lendings sync error:', err)
    );

    return () => {
      unsubAlerts();
      unsubBorrowings();
      unsubLendings();
    };
  }, [user]);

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
      guarantorName: guarantorName.trim() || 'Guarantor',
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

    setGuarantorStatus('pending');
    await syncSharedDoc('alerts', id, newAlert);
    recordTimelineEvent(
      'Guarantor Request Sent',
      newAlert.person,
      `Requested ${newAlert.guarantorName} to guarantee ${formatINR(numericAmount)}.`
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
      setGuarantorStatus('accepted');
      setGuarantorApprovedAt(approvedAt);
      recordTimelineEvent(
        'Guarantor Accepted',
        target.guarantorName || 'Guarantor',
        `Accepted guarantor request of ${formatINR(target.amount)} for ${target.person}.`
      );

      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        new Notification('Guarantor Accepted', {
          body: `${target.guarantorName || 'Guarantor'} accepted ${formatINR(target.amount)} for ${target.person}.`,
        });
      }

      const loanId = `loan-${Date.now()}`;
      await syncSharedDoc('borrowings', loanId, {
        id: loanId,
        person: target.person,
        amount: target.amount,
        guarantorName: target.guarantorName || 'Guarantor',
        status: 'current',
        score: 100,
        createdAt: approvedAt,
        createdAtMs: Date.now(),
      });

      showToast('Guarantor request accepted and synced!');
    } else {
      setGuarantorStatus('rejected');
      recordTimelineEvent(
        'Guarantor Rejected',
        target.guarantorName || 'Guarantor',
        `Rejected guarantor request of ${formatINR(target.amount)} for ${target.person}.`
      );
      showToast('Guarantor request rejected.');
    }
  };

  const eligibleLoans = borrowings.filter((b) => Number(b.amount) >= 500);
  const totalEligibleAmount = eligibleLoans.reduce((sum, b) => sum + Number(b.amount), 0);
  const trustRating =
    totalEligibleAmount > 0
      ? (
          eligibleLoans.reduce(
            (sum, b) => sum + Number(b.amount) * (Number(b.score) || 100),
            0
          ) / totalEligibleAmount
        ).toFixed(1)
      : '—';

  const pendingAlertsCount = alerts.filter((a) => !a.resolved).length;

  return (
    <div style={{ fontFamily: 'system-ui, -apple-system, sans-serif', background: '#f8fafc', minHeight: '100vh', color: '#0f172a', paddingBottom: '80px' }}>
      <header style={{ background: '#0f172a', color: '#ffffff', padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 700 }}>Rubil Loan Tracker</h1>
          <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#94a3b8' }}>
            {user ? 'Live Cloud Sync Connected' : 'Connecting to Firebase...'}
          </p>
        </div>
        <span style={{ background: '#1e293b', padding: '6px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: 600 }}>
          Trust: {trustRating}{trustRating !== '—' ? '%' : ''}
        </span>
      </header>

      {toast && (
        <div style={{ position: 'fixed', top: '76px', left: '50%', transform: 'translateX(-50%)', background: '#0f172a', color: '#fff', padding: '10px 16px', borderRadius: '8px', fontSize: '13px', zIndex: 50, boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
          {toast}
        </div>
      )}

      <main style={{ maxWidth: '520px', margin: '0 auto', padding: '16px' }}>
        {activeTab === 'dashboard' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ background: '#ffffff', borderRadius: '14px', padding: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
              <div style={{ fontSize: '12px', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Your Trust Rating
              </div>
              <div style={{ fontSize: '32px', fontWeight: 800, marginTop: '4px', color: '#0f172a' }}>
                {trustRating}{trustRating !== '—' ? '%' : ''}
              </div>
              <div style={{ fontSize: '13px', color: '#475569', marginTop: '4px' }}>
                Total Active Borrowings: <strong>{formatINR(totalEligibleAmount)}</strong> ({borrowings.length} loans)
              </div>
            </div>

            <div style={{ background: '#ffffff', borderRadius: '14px', padding: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
              <h2 style={{ margin: '0 0 12px', fontSize: '16px', fontWeight: 700 }}>Borrowings Summary</h2>
              {borrowings.length === 0 ? (
                <p style={{ margin: 0, fontSize: '14px', color: '#64748b' }}>
                  No loans yet. Send a Guarantor Request from the Request tab to start!
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {borrowings.map((loan) => {
                    const weight =
                      totalEligibleAmount > 0 && Number(loan.amount) >= 500
                        ? ((Number(loan.amount) / totalEligibleAmount) * 100).toFixed(1)
                        : '0.0';
                    return (
                      <div key={loan.id} style={{ border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '15px' }}>
                          <span>{loan.person}</span>
                          <span>{formatINR(loan.amount)}</span>
                        </div>
                        <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px', display: 'flex', justifyContent: 'space-between' }}>
                          <span>Guarantor: {loan.guarantorName || '—'}</span>
                          <span>Score: {loan.score || 100}% • Weight: {weight}%</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {timeline.length > 0 && (
              <div style={{ background: '#ffffff', borderRadius: '14px', padding: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
                <h2 style={{ margin: '0 0 10px', fontSize: '16px', fontWeight: 700 }}>Recent Activity</h2>
                {timeline.slice(0, 5).map((item) => (
                  <div key={item.id} style={{ borderTop: '1px solid #f1f5f9', padding: '8px 0', fontSize: '13px' }}>
                    <div style={{ fontWeight: 600 }}>{item.title} — {item.actor}</div>
                    <div style={{ color: '#475569' }}>{item.details}</div>
                    <div style={{ fontSize: '11px', color: '#94a3b8' }}>{item.timestamp}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'request' && (
          <form onSubmit={handleSendGuarantorRequest} style={{ background: '#ffffff', borderRadius: '14px', padding: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.08)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700 }}>New Loan Request</h2>

            <label style={{ fontSize: '13px', fontWeight: 600 }}>
              Borrower Name
              <input
                type="text"
                value={person}
                onChange={(e) => setPerson(e.target.value)}
                placeholder="e.g., Rahul Sharma"
                style={{ width: '100%', padding: '10px', marginTop: '4px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
              />
            </label>

            <label style={{ fontSize: '13px', fontWeight: 600 }}>
              Amount (INR)
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g., 10000"
                style={{ width: '100%', padding: '10px', marginTop: '4px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
              />
            </label>

            <label style={{ fontSize: '13px', fontWeight: 600 }}>
              Guarantor Name
              <input
                type="text"
                value={guarantorName}
                onChange={(e) => setGuarantorName(e.target.value)}
                placeholder="e.g., Amit Verma"
                style={{ width: '100%', padding: '10px', marginTop: '4px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
              />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={interestPayable}
                onChange={(e) => setInterestPayable(e.target.checked)}
              />
              Is Interest Payable?
            </label>

            {interestPayable && (
              <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '10px', border: '1px solid #e2e8f0' }}>
                <label style={{ fontSize: '13px', fontWeight: 600 }}>
                  Rate of Interest (% p.m.)
                  <input
                    type="number"
                    step="0.1"
                    value={rateOfInterest}
                    onChange={(e) => setRateOfInterest(e.target.value)}
                    placeholder="e.g., 1.5"
                    style={{ width: '100%', padding: '8px', marginTop: '4px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </label>

                <label style={{ fontSize: '13px', fontWeight: 600 }}>
                  Is interest payable:
                  <select
                    value={interestMode}
                    onChange={(e) => setInterestMode(e.target.value)}
                    style={{ width: '100%', padding: '8px', marginTop: '4px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                  >
                    <option value="Monthly">Monthly</option>
                    <option value="With Principal">With Principal (One Installment)</option>
                  </select>
                </label>

                {interestMode === 'With Principal' && (
                  <>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600 }}>
                      <input
                        type="checkbox"
                        checked={interestCumulative}
                        onChange={(e) => setInterestCumulative(e.target.checked)}
                      />
                      Cumulative Interest?
                    </label>

                    {interestCumulative && (
                      <label style={{ fontSize: '13px', fontWeight: 600 }}>
                        Cumulation Frequency
                        <select
                          value={cumulationFrequency}
                          onChange={(e) => setCumulationFrequency(e.target.value)}
                          style={{ width: '100%', padding: '8px', marginTop: '4px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                        >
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

            <button
              type="submit"
              style={{ background: '#0f172a', color: '#ffffff', border: 'none', padding: '12px', borderRadius: '10px', fontSize: '15px', fontWeight: 700, cursor: 'pointer', marginTop: '4px' }}
            >
              Send Request to Guarantor
            </button>

            {guarantorStatus === 'accepted' && (
              <div style={{ fontSize: '12px', color: '#15803d', fontWeight: 600 }}>
                Last guarantor approval: {guarantorApprovedAt}
              </div>
            )}
          </form>
        )}

        {activeTab === 'alerts' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700 }}>Live Alerts</h2>
            {alerts.length === 0 ? (
              <div style={{ background: '#ffffff', borderRadius: '14px', padding: '16px', fontSize: '14px', color: '#64748b' }}>
                No alerts yet.
              </div>
            ) : (
              alerts.map((item) => (
                <div key={item.id} style={{ background: '#ffffff', borderRadius: '14px', padding: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.08)', borderLeft: `4px solid ${item.resolved ? '#10b981' : '#f59e0b'}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '15px' }}>
                    <span>{item.person}</span>
                    <span>{formatINR(item.amount)}</span>
                  </div>
                  <div style={{ fontSize: '13px', color: '#475569', marginTop: '4px' }}>
                    Guarantor: <strong>{item.guarantorName}</strong>
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                    Status: <strong>{item.auditStatus || 'Pending'}</strong> {item.auditTime ? `• ${item.auditTime}` : ''}
                  </div>
                  {!item.resolved && (
                    <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                      <button
                        type="button"
                        onClick={() => handleResolveAlert(item, true)}
                        style={{ flex: 1, background: '#16a34a', color: '#fff', border: 'none', padding: '10px', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolveAlert(item, false)}
                        style={{ flex: 1, background: '#dc2626', color: '#fff', border: 'none', padding: '10px', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </main>

      <nav style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: '#ffffff', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-around', padding: '10px 0' }}>
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          style={{ background: 'none', border: 'none', fontWeight: activeTab === 'dashboard' ? 800 : 500, color: activeTab === 'dashboard' ? '#0f172a' : '#64748b', fontSize: '14px', cursor: 'pointer' }}
        >
          Dashboard
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('request')}
          style={{ background: 'none', border: 'none', fontWeight: activeTab === 'request' ? 800 : 500, color: activeTab === 'request' ? '#0f172a' : '#64748b', fontSize: '14px', cursor: 'pointer' }}
        >
          + Request
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('alerts')}
          style={{ background: 'none', border: 'none', fontWeight: activeTab === 'alerts' ? 800 : 500, color: activeTab === 'alerts' ? '#0f172a' : '#64748b', fontSize: '14px', cursor: 'pointer' }}
        >
          Alerts{pendingAlertsCount > 0 ? ` (${pendingAlertsCount})` : ''}
        </button>
      </nav>
    </div>
  );
}
