// frontend/src/pages/RoomBillsPage.js
import React, { useState, useEffect, useCallback } from 'react';
import api from '../hooks/useApi';
import { useToast } from '../components/Toast';
import { useConfirm } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';

const logoSrc = '/logo.jpeg';

function fmt(n) { return `KES ${Number(n || 0).toLocaleString()}`; }

function generateRoomReceiptHTML({ bill, extraCharges, payment, cashier, change }) {
  const now = new Date();
  const receiptNo = `RMS${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}-${bill.id}`;
  
  const logoHTML = logoSrc
    ? `<img src="${logoSrc}" alt="Sai Lounge" style="width:40px;height:40px;border-radius:50%;object-fit:cover;border:2px solid #F59E0B"/>`
    : `<div style="font-size:22px">🏨</div>`;

  const extraChargesHTML = extraCharges.map(c => `
    <tr><td style="padding:4px 0">${c.description}</td><td style="text-align:right">KES ${Number(c.amount).toLocaleString()}</td></tr>
  `).join('');

  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><title>Room Receipt ${receiptNo}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@100..900&display=swap" rel="stylesheet">
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Geist',sans-serif;font-size:9.5px;background:white;padding:6px}
  .receipt{width:80mm;max-width:80mm;margin:0 auto}
  .header{text-align:center;border-bottom:1px dashed #ccc;padding-bottom:5px;margin-bottom:6px}
  .biz-name{font-size:14px;font-weight:900;font-family:'Geist',sans-serif}
  .biz-name span{color:#D97706}
  .info-grid{display:flex;justify-content:space-between;background:#FAFAF9;padding:5px;margin:5px 0;border-radius:4px}
  .divider{border-top:1px dashed #ccc;margin:4px 0}
  table{width:100%;border-collapse:collapse;margin:4px 0}
  .grand-total{font-size:12px;font-weight:900}
  .change-box{background:#f0fff4;border:1px solid #10B981;border-radius:4px;padding:5px;margin:6px 0;text-align:center}
  .thankyou{background:#1C1917;color:#F59E0B;text-align:center;padding:6px;margin:6px 0;border-radius:6px}
  .footer{text-align:center;border-top:1px dashed #ccc;padding-top:5px;margin-top:5px;font-size:7px}
  @media print{.no-print{display:none}@page{margin:0;size:80mm auto}}
</style>
</head>
<body>
<div class="receipt">
  <div class="header">
    ${logoHTML}
    <div class="biz-name">Sai <span>Lounge</span></div>
    <div>Taveta · 0117615242</div>
  </div>
  <div class="info-grid"><span>Receipt #</span><span>${receiptNo.slice(-12)}</span></div>
  <div class="info-grid"><span>Date</span><span>${now.toLocaleString('en-KE')}</span></div>
  <div class="info-grid"><span>Room</span><span>${bill.room_number || '—'}</span></div>
  <div class="info-grid"><span>Guest</span><span>${bill.guest_name || '—'}</span></div>
  <div class="divider"></div>
  <div style="font-weight:700">CHARGES</div>
  <table>
    <tr><td>Room Charge (${bill.nights || 1} nights)</td><td style="text-align:right">KES ${Number(bill.room_charge || 0).toLocaleString()}</td></tr>
    ${extraChargesHTML}
  </table>
  <div class="divider"></div>
  <table>
    <tr><td>Subtotal</td><td style="text-align:right">KES ${Number(bill.room_charge || 0).toLocaleString()}</td></tr>
    ${extraCharges.length > 0 ? `<tr><td>Extra Charges</td><td style="text-align:right">KES ${Number(bill.extra_charges || 0).toLocaleString()}</td></tr>` : ''}
    ${bill.tax_amount > 0 ? `<tr><td style="color:#78716C;font-size:8px">VAT (incl.)</td><td style="text-align:right;color:#78716C;font-size:8px">KES ${Number(bill.tax_amount).toLocaleString()}</td></tr>` : ''}
    <tr style="border-top:1px solid #111"><td class="grand-total">TOTAL</td><td class="grand-total" style="text-align:right;color:#D97706">KES ${Number(bill.total_amount || 0).toLocaleString()}</td></tr>
    ${bill.deposit_deducted > 0 ? `<tr><td style="color:#10B981">Deposit Deducted</td><td style="text-align:right;color:#10B981">-KES ${Number(bill.deposit_deducted).toLocaleString()}</td></tr>` : ''}
  </table>
  <table><tr><td>Paid</td><td style="text-align:right">KES ${Number(payment.amount_paid || 0).toLocaleString()}</td></tr></table>
  ${change > 0 ? `<div class="change-box">CHANGE DUE: KES ${change.toLocaleString()}</div>` : ''}
  <div style="text-align:center;margin:4px 0">Payment: ${payment.method.toUpperCase()}</div>
  <div class="thankyou">🙏 Thank you for staying with us! 🙏</div>
  <div class="footer">${receiptNo}</div>
</div>
<div class="no-print" style="text-align:center;padding:10px">
  <button onclick="window.print()" style="background:#F59E0B;border:none;padding:8px 20px;border-radius:8px;cursor:pointer">🖨️ Print</button>
  <button onclick="window.close()" style="margin-left:8px;padding:8px 16px;border-radius:8px;cursor:pointer">Close</button>
</div>
</body>
</html>`;
}

export default function RoomBillsPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const { user } = useAuth();
  const [bills, setBills] = useState([]);
  const [selectedBill, setSelectedBill] = useState(null);
  const [extraCharge, setExtraCharge] = useState({ description: '', amount: '' });
  const [paymentAmount, setPaymentAmount] = useState('');
  const [payMethod, setPayMethod] = useState('cash');
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [successMessage, setSuccessMessage] = useState(null);
  const [activeTab, setActiveTab] = useState('active');
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/room-bills');
      const billsArray = Array.isArray(data) ? data : [];
      setBills(billsArray);
    } catch(e) { 
      console.error('Error loading room bills:', e);
      setBills([]);
    }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { 
    load(); 
    const t = setInterval(load, 15000); 
    return () => clearInterval(t); 
  }, [load, refreshKey]);

  const forceRefresh = () => setRefreshKey(prev => prev + 1);

  const openBill = async (bill) => {
    try {
      const { data } = await api.get(`/room-bills/${bill.id}`);
      setSelectedBill(data);
      const balance = (data.total_amount || 0) - (data.paid_amount || 0);
      setPaymentAmount(String(balance > 0 ? balance : 0));
      setSuccessMessage(null);
    } catch(e) { 
      console.error('Error loading bill details:', e);
      toast.error('Error loading bill details');
    }
  };

  const addExtraCharge = async () => {
    if (!extraCharge.description || !extraCharge.amount) {
      toast.warning('Enter description and amount');
      return;
    }
    if (Number(extraCharge.amount) <= 0) {
      toast.warning('Amount must be greater than 0');
      return;
    }
    try {
      await api.post(`/room-bills/${selectedBill.id}/extra-charge`, extraCharge);
      setExtraCharge({ description: '', amount: '' });
      const { data } = await api.get(`/room-bills/${selectedBill.id}`);
      setSelectedBill(data);
      load();
      toast.success('Extra charge added successfully');
    } catch(e) { 
      console.error('Error adding charge:', e);
      toast.error('Error: ' + (e.response?.data?.error || e.message));
    }
  };

  const removeCharge = async (chargeId) => {
    const ok = await confirm('Remove this charge?', { title: 'Remove Charge', danger: true, confirmLabel: 'Remove', icon: 'fa-trash' });
    if (!ok) return;
    try {
      await api.delete(`/room-extra-charges/${chargeId}`);
      const { data } = await api.get(`/room-bills/${selectedBill.id}`);
      setSelectedBill(data);
      load();
      toast.success('Charge removed');
    } catch(e) { 
      console.error('Error removing charge:', e);
      toast.error('Error: ' + (e.response?.data?.error || e.message));
    }
  };

  const printReceipt = (billData, paymentData, changeAmount) => {
    const receiptHTML = generateRoomReceiptHTML({
      bill: billData,
      extraCharges: billData.extra_charges_list || [],
      payment: { method: payMethod, amount_paid: paymentData.amount_paid },
      cashier: user,
      change: changeAmount
    });
    
    const win = window.open('', '_blank', 'width=400,height=650,toolbar=0,menubar=0');
    if (win) {
      win.document.write(receiptHTML);
      win.document.close();
      setTimeout(() => win.print(), 500);
    }
  };

  const processPayment = async () => {
    const amount = Number(paymentAmount);
    if (!amount || amount <= 0) {
      toast.warning('Enter payment amount');
      return;
    }
    
    const balance = (selectedBill.total_amount || 0) - (selectedBill.paid_amount || 0);
    if (amount > balance) {
      toast.warning(`Payment amount cannot exceed balance of ${fmt(balance)}`);
      return;
    }
    
    setProcessing(true);
    try {
      await api.post(`/room-bills/${selectedBill.id}/pay`, {
        payment_method: payMethod,
        amount_paid: amount,
        cashier_id: user.id
      });
      
      const updatedBill = await api.get(`/room-bills/${selectedBill.id}`);
      const changeAmount = amount - Math.min(balance, amount);
      
      printReceipt(updatedBill.data, { amount_paid: amount }, changeAmount);
      
      setSuccessMessage(`✅ Payment of ${fmt(amount)} processed successfully! Receipt printed.`);
      setSelectedBill(null);
      await load();
      forceRefresh();
      
      setTimeout(() => setSuccessMessage(null), 5000);
    } catch(e) { 
      console.error('Error processing payment:', e);
      toast.error('Error: ' + (e.response?.data?.error || e.message));
    }
    finally { setProcessing(false); }
  };

  const getStatusBadge = (status) => {
    const config = {
      pending: { bg: '#FEF3C7', color: '#92400E', text: '⏳ Pending' },
      partial: { bg: '#FEF3C7', color: '#D97706', text: '◑ Partial' },
      paid: { bg: '#D1FAE5', color: '#065F46', text: '✓ Paid' }
    };
    const c = config[status] || config.pending;
    return <span style={{ background: c.bg, color: c.color, padding: '3px 12px', borderRadius: 20, fontSize: 11, fontWeight: 600 }}>{c.text}</span>;
  };

  const activeBills = bills.filter(b => b.status !== 'paid');
  const paidBills = bills.filter(b => b.status === 'paid');

  if (loading) return <div className="loading"><div className="spinner" /><p>Loading room bills...</p></div>;

  return (
    <div>
      <div className="page-header">
        <h2><i className="fa-solid fa-hotel" style={{ marginRight: 8, color: '#F59E0B' }} />Room Bills & Checkout</h2>
        <button className="btn btn-sm btn-outline" onClick={() => { load(); forceRefresh(); }}>
          <i className="fa-solid fa-rotate" /> Refresh
        </button>
      </div>

      {successMessage && (
        <div style={{ background: '#D1FAE5', border: '1px solid #10B981', borderRadius: 10, padding: '12px 16px', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
          <i className="fa-solid fa-circle-check" style={{ color: '#065F46', fontSize: 18 }} />
          <span style={{ color: '#065F46' }}>{successMessage}</span>
        </div>
      )}

      <div style={{ display: 'flex', gap: 4, marginBottom: 16, borderBottom: '2px solid #E7E5E4' }}>
        <button onClick={() => setActiveTab('active')} style={{ padding: '8px 20px', border: 'none', background: 'none', cursor: 'pointer', fontWeight: 600, fontSize: 13, color: activeTab === 'active' ? '#D97706' : '#78716C', borderBottom: activeTab === 'active' ? '2px solid #D97706' : '2px solid transparent', marginBottom: -2 }}>
          <i className="fa-solid fa-clock" style={{ marginRight: 6 }} /> Active Bills ({activeBills.length})
        </button>
        <button onClick={() => setActiveTab('paid')} style={{ padding: '8px 20px', border: 'none', background: 'none', cursor: 'pointer', fontWeight: 600, fontSize: 13, color: activeTab === 'paid' ? '#D97706' : '#78716C', borderBottom: activeTab === 'paid' ? '2px solid #D97706' : '2px solid transparent', marginBottom: -2 }}>
          <i className="fa-solid fa-check-circle" style={{ marginRight: 6 }} /> Paid Bills ({paidBills.length})
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 420px', gap: 16 }}>
        <div>
          {activeTab === 'active' && activeBills.length === 0 && (
            <div className="empty-state"><i className="fa-solid fa-bed" style={{ fontSize: 48, opacity: 0.3 }} /><p>No active room bills</p></div>
          )}
          {activeTab === 'paid' && paidBills.length === 0 && (
            <div className="empty-state"><i className="fa-solid fa-check-circle" style={{ fontSize: 48, opacity: 0.3 }} /><p>No paid bills yet</p></div>
          )}
          {activeTab === 'active' && activeBills.length > 0 && (
            <div>
              {activeBills.map(bill => (
                <div key={bill.id} className="bill-card" onClick={() => openBill(bill)} style={selectedBill?.id === bill.id ? { borderColor: '#F59E0B', background: '#FFFBEB', boxShadow: '0 4px 12px rgba(245,158,11,0.15)' } : {}}>
                  <div className="bill-table">{bill.room_number || 'N/A'}</div>
                  <div className="bill-info">
                    <div style={{ fontWeight: 700 }}>{bill.guest_name || 'No guest'}</div>
                    <div style={{ fontSize: 11, color: '#78716C' }}>{bill.check_in?.slice(0,10) || '—'} → {bill.check_out?.slice(0,10) || '—'}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="bill-total">{fmt(bill.total_amount)}</div>
                    {bill.paid_amount > 0 && <div style={{ fontSize: 11, color: '#10B981' }}>Paid: {fmt(bill.paid_amount)}</div>}
                    {getStatusBadge(bill.status)}
                  </div>
                  <i className="fa-solid fa-chevron-right" style={{ color: '#D97706' }} />
                </div>
              ))}
            </div>
          )}
          {activeTab === 'paid' && paidBills.length > 0 && (
            <div>
              {paidBills.slice(0, 20).map(bill => (
                <div key={bill.id} className="bill-card" style={{ opacity: 0.8, cursor: 'default' }}>
                  <div className="bill-table">{bill.room_number || 'N/A'}</div>
                  <div className="bill-info">
                    <div style={{ fontWeight: 700 }}>{bill.guest_name || 'No guest'}</div>
                    <div style={{ fontSize: 11, color: '#78716C' }}>{bill.paid_at ? new Date(bill.paid_at).toLocaleDateString() : bill.created_at?.slice(0,10)}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="bill-total">{fmt(bill.total_amount)}</div>
                    <span className="badge badge-green">Paid</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {selectedBill && (
          <div className="card" style={{ position: 'sticky', top: 76 }}>
            <div style={{ padding: '14px 16px', borderBottom: '1px solid #E7E5E4', background: '#FFFBEB', borderRadius: '12px 12px 0 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div><div style={{ fontWeight: 800, fontSize: 16 }}>Room {selectedBill.room_number || 'N/A'}</div><div style={{ fontSize: 12, color: '#78716C' }}>{selectedBill.guest_name || 'No guest'}</div></div>
                <div style={{ textAlign: 'right' }}><div style={{ fontSize: 20, fontWeight: 800, color: '#D97706' }}>{fmt(selectedBill.total_amount)}</div>{selectedBill.paid_amount > 0 && <div style={{ fontSize: 11, color: '#10B981' }}>Paid: {fmt(selectedBill.paid_amount)}</div>}</div>
              </div>
            </div>
            <div style={{ padding: '16px' }}>
              <div style={{ background: '#FAFAF9', borderRadius: 10, padding: 12, marginBottom: 16 }}>
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 12 }}>
                  <div><span style={{ color: '#78716C' }}>Check-in:</span> <strong>{selectedBill.check_in?.slice(0,10) || '—'}</strong></div>
                  <div><span style={{ color: '#78716C' }}>Check-out:</span> <strong>{selectedBill.check_out?.slice(0,10) || '—'}</strong></div>
                  <div><span style={{ color: '#78716C' }}>Nights:</span> <strong>{selectedBill.nights || 1}</strong></div>
                </div>
              </div>

              <div style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #F5F5F4' }}><span>Room Charge</span><span style={{ fontWeight: 700 }}>{fmt(selectedBill.room_charge || 0)}</span></div>
                {selectedBill.extra_charges_list?.length > 0 && (<><div style={{ padding: '8px 0', color: '#78716C', fontSize: 12, fontWeight: 600 }}>Extra Charges</div>
                  {selectedBill.extra_charges_list.map(charge => (<div key={charge.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0 6px 16px', borderBottom: '1px solid #F5F5F4' }}><span>{charge.description}</span><div><span style={{ fontWeight: 700 }}>{fmt(charge.amount)}</span>{selectedBill.status !== 'paid' && <button onClick={() => removeCharge(charge.id)} style={{ background: 'none', border: 'none', color: '#EF4444', marginLeft: 10, cursor: 'pointer' }}><i className="fa-solid fa-trash" /></button>}</div></div>))}
                </>)}
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderTop: '2px solid #E7E5E4', marginTop: 8 }}><span style={{ fontWeight: 700 }}>TOTAL</span><span style={{ fontWeight: 800, fontSize: 16, color: '#D97706' }}>{fmt(selectedBill.total_amount)}</span></div>
                {selectedBill.tax_amount > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', color: '#78716C', fontSize: 11 }}><span>incl. VAT</span><span>{fmt(selectedBill.tax_amount)}</span></div>}
                {selectedBill.deposit_deducted > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', color: '#10B981' }}><span>Deposit Deducted (auto)</span><span style={{ fontWeight: 700 }}>-{fmt(selectedBill.deposit_deducted)}</span></div>}
                {selectedBill.paid_amount > (selectedBill.deposit_deducted || 0) && <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', color: '#10B981' }}><span>Additional Paid</span><span style={{ fontWeight: 700 }}>-{fmt(selectedBill.paid_amount - (selectedBill.deposit_deducted || 0))}</span></div>}
                {(selectedBill.total_amount - (selectedBill.paid_amount || 0)) > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', background: '#FEF3C7', borderRadius: 8, marginTop: 8 }}><span style={{ fontWeight: 700 }}>Balance Due</span><span style={{ fontWeight: 800, fontSize: 18, color: '#D97706' }}>{fmt(selectedBill.total_amount - (selectedBill.paid_amount || 0))}</span></div>}
              </div>

              {selectedBill.status !== 'paid' && (
                <div style={{ marginBottom: 16 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#78716C', display: 'block', marginBottom: 6 }}>Add Extra Charge</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input className="form-input" placeholder="Description" value={extraCharge.description} onChange={e => setExtraCharge({ ...extraCharge, description: e.target.value })} style={{ flex: 2 }} />
                    <input className="form-input" placeholder="Amount" type="number" value={extraCharge.amount} onChange={e => setExtraCharge({ ...extraCharge, amount: e.target.value })} style={{ width: 100 }} />
                    <button className="btn btn-primary" onClick={addExtraCharge}><i className="fa-solid fa-plus" /> Add</button>
                  </div>
                </div>
              )}

              {selectedBill.status !== 'paid' && (selectedBill.total_amount || 0) > (selectedBill.paid_amount || 0) && (
                <>
                  <div style={{ marginBottom: 12 }}><label style={{ fontSize: 12, fontWeight: 700, color: '#78716C', display: 'block', marginBottom: 6 }}>Payment Method</label>
                    <div style={{ display: 'flex', gap: 8 }}>{['cash', 'mpesa', 'card'].map(m => (<button key={m} className={`btn btn-sm ${payMethod === m ? 'btn-primary' : 'btn-outline'}`} onClick={() => setPayMethod(m)} style={{ flex: 1 }}><i className={`fa-solid ${m === 'cash' ? 'fa-money-bill' : m === 'mpesa' ? 'fa-mobile-screen' : 'fa-credit-card'}`} /> {m.toUpperCase()}</button>))}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input type="number" className="form-input" placeholder="Amount to pay" value={paymentAmount} onChange={e => setPaymentAmount(e.target.value)} />
                    <button className="btn btn-success" onClick={processPayment} disabled={processing}>{processing ? <span className="spinner" style={{ width: 14, height: 14 }} /> : <><i className="fa-solid fa-check" /> Pay {fmt(Number(paymentAmount))}</>}</button>
                  </div>
                </>
              )}

              {selectedBill.status === 'paid' && (
                <div style={{ textAlign: 'center', padding: 16, background: '#D1FAE5', borderRadius: 10 }}>
                  <i className="fa-solid fa-check-circle" style={{ fontSize: 24, color: '#065F46', marginBottom: 8 }} />
                  <div style={{ fontWeight: 700, color: '#065F46' }}>Bill Fully Paid</div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}