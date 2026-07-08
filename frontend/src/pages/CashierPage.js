// frontend/src/pages/CashierPage.js
import React, { useState, useEffect, useCallback } from 'react';
import api from '../hooks/useApi';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import OrderHistoryModal from '../components/OrderHistoryModal';

function fmt(n) { return `KES ${Number(n || 0).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; }

const logoSrc = '/logo.jpeg';

function generateReceiptId(billId, timestamp) {
  const base = `SAI${timestamp.getFullYear()}${String(timestamp.getMonth()+1).padStart(2,'0')}${String(timestamp.getDate()).padStart(2,'0')}-${billId}`;
  let checksum = 0;
  for (let i = 0; i < base.length; i++) { checksum = (checksum + base.charCodeAt(i)) % 100; }
  return `${base}-${String(checksum).padStart(2,'0')}`;
}

function generateReceiptHTML({ bill, items, payment, cashier, change, waiterName, tax }) {
  const now = new Date();
  const receiptNo = generateReceiptId(bill.id, now);
  const thankYouMessages = [
    "Thank you for dining with us!", "Asante sana! Karibu tena!",
    "We appreciate your visit!", "Have a wonderful day!",
    "Thank you! Come again!", "Twende! Karibu tena Sai Lounge!",
    "Hakuna Matata! See you soon!"
  ];
  const randomMessage = thankYouMessages[Math.floor(Math.random() * thankYouMessages.length)];
  const logoWatermark = logoSrc
    ? `<img src="${logoSrc}" style="width:120px;height:120px;border-radius:50%;object-fit:cover;opacity:0.08;position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);pointer-events:none;" />`
    : '<div style="font-size:80px;opacity:0.08;position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);pointer-events:none;">🍹</div>';
  const logoHTML = logoSrc
    ? `<img src="${logoSrc}" alt="Sai Lounge" style="width:45px;height:45px;border-radius:50%;object-fit:cover;border:2px solid #F59E0B"/>`
    : `<div style="font-size:24px">🍹</div>`;

  const combinedItemsMap = new Map();
  items.forEach(item => {
    const key = item.item_name;
    if (combinedItemsMap.has(key)) {
      const existing = combinedItemsMap.get(key);
      existing.quantity += item.quantity;
      if (item.notes && !existing.notes) existing.notes = item.notes;
      else if (item.notes && existing.notes && existing.notes !== item.notes)
        existing.notes = existing.notes + ' | ' + item.notes;
    } else {
      combinedItemsMap.set(key, { item_name: item.item_name, quantity: item.quantity, unit_price: item.unit_price, notes: item.notes });
    }
  });
  const combinedItems = Array.from(combinedItemsMap.values());
  const calculatedTotal = combinedItems.reduce((sum, i) => sum + (i.quantity * i.unit_price), 0);
  const netOfDiscount = calculatedTotal - (bill.discount || 0);
  const taxEnabled = !!(tax && tax.enabled);
  const taxLabel = (tax && tax.label) || 'VAT';
  const taxRate = Number(tax?.rate || 0);
  // Prices already include VAT — extract the VAT portion, don't add a new charge.
  const vatAmount = taxEnabled ? Math.round(netOfDiscount * (taxRate / (100 + taxRate)) * 100) / 100 : 0;
  const finalTotal = netOfDiscount;

  const itemsHTML = combinedItems.map(i => `
    <tr style="border-bottom:1px solid #eee">
      <td style="padding:3px 0;font-size:9px">${i.item_name.length > 20 ? i.item_name.substring(0, 18) + '..' : i.item_name}</td>
      <td style="padding:3px 4px;text-align:center;font-size:9px">${i.quantity}</td>
      <td style="padding:3px 0;text-align:right;font-size:9px">${(i.quantity * i.unit_price).toLocaleString('en-KE',{minimumFractionDigits:2})}</td>
    </tr>
    ${i.notes ? `<tr><td colspan="3" style="font-size:7px;color:#888;padding-bottom:2px;padding-left:8px">✎ ${i.notes.substring(0, 35)}</td></tr>` : ''}
  `).join('');

  const paymentRows = [
    payment.method === 'cash' || payment.method === 'split' ? `<tr><td style="padding:2px 0">Cash</td><td style="text-align:right">${(payment.cash||0).toLocaleString('en-KE',{minimumFractionDigits:2})}</td></tr>` : '',
    payment.method === 'mpesa' || payment.method === 'split' ? `<tr><td style="padding:2px 0">M-Pesa</td><td style="text-align:right">${(payment.mpesa||0).toLocaleString('en-KE',{minimumFractionDigits:2})}</td></tr>` : '',
    payment.method === 'card' || payment.method === 'split' ? `<tr><td style="padding:2px 0">Card/PDQ</td><td style="text-align:right">${(payment.card||0).toLocaleString('en-KE',{minimumFractionDigits:2})}</td></tr>` : '',
  ].filter(Boolean).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Receipt ${receiptNo}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@100..900&display=swap" rel="stylesheet">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Geist', sans-serif; font-size: 9.5px; background: white; color: #1a1a1a; padding: 0; margin: 0; }
  .receipt { width: 80mm; max-width: 80mm; margin: 0 auto; padding: 5px 6px; position: relative; background: white; }
  .watermark-container { position: absolute; top: 0; left: 0; right: 0; bottom: 0; pointer-events: none; overflow: hidden; z-index: 0; }
  .content { position: relative; z-index: 1; }
  .header { text-align: center; padding-bottom: 4px; border-bottom: 1px dashed #ccc; margin-bottom: 5px; }
  .logo { margin-bottom: 3px; }
  .biz-name { font-size: 15px; font-weight: 900; font-family: 'Geist', sans-serif; }
  .biz-name span { color: #D97706; }
  .biz-sub { font-size: 7.5px; color: #666; }
  .info-grid { display: flex; justify-content: space-between; background: #FAFAF9; padding: 5px 6px; margin: 5px 0; border-radius: 4px; font-size: 8px; }
  .info-item { text-align: center; flex: 1; }
  .info-label { font-weight: 700; color: #78716C; font-size: 7px; text-transform: uppercase; margin-bottom: 2px; }
  .info-value { font-weight: 600; font-size: 9px; }
  .divider { border: none; border-top: 1px dashed #ccc; margin: 4px 0; }
  .divider-solid { border: none; border-top: 1px solid #1a1a1a; margin: 4px 0; }
  .section-label { font-size: 7.5px; font-weight: 700; letter-spacing: 0.5px; text-transform: uppercase; color: #888; margin-bottom: 2px; }
  table { width: 100%; border-collapse: collapse; margin: 2px 0; }
  .totals-table { width: 100%; border-collapse: collapse; margin: 2px 0; }
  .totals-table td { padding: 2px 0; font-size: 9px; }
  .grand-total { font-size: 11px; font-weight: 900; }
  .change-box { background: #f0fff4; border: 1px solid #10B981; border-radius: 4px; padding: 4px 8px; margin: 5px 0; text-align: center; }
  .change-label { font-size: 7px; color: #065F46; text-transform: uppercase; }
  .change-amount { font-size: 13px; font-weight: 900; color: #065F46; }
  .thankyou-box { background: #1C1917; color: #F59E0B; text-align: center; padding: 5px; margin: 6px 0; border-radius: 6px; font-size: 8px; font-weight: 700; }
  .footer { text-align: center; padding-top: 5px; border-top: 1px dashed #ccc; margin-top: 5px; font-size: 7px; color: #666; }
  .security { font-size: 6px; text-align: center; color: #999; margin-top: 3px; }
  .waiter-signature { text-align: right; font-size: 7px; margin-top: 5px; padding-top: 3px; border-top: 1px dotted #ccc; }
  @media print { body { margin: 0; padding: 0; } .no-print { display: none; } @page { margin: 0; size: 80mm auto; } }
</style>
</head>
<body>
<div class="receipt">
  <div class="watermark-container">${logoWatermark}</div>
  <div class="content">
    <div class="header">
      <div class="logo">${logoHTML}</div>
      <div class="biz-name">Sai <span>Lounge</span></div>
      <div class="biz-sub">Taveta · 0117615242</div>
    </div>
    <div class="info-grid">
      <div class="info-item"><div class="info-label">Receipt #</div><div class="info-value">${receiptNo.slice(-12)}</div></div>
      <div class="info-item"><div class="info-label">Date</div><div class="info-value">${now.toLocaleString('en-KE',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</div></div>
    </div>
    <div class="info-grid">
      <div class="info-item"><div class="info-label">Table</div><div class="info-value">${bill.table_number || '—'}</div></div>
      <div class="info-item"><div class="info-label">Served By</div><div class="info-value">${waiterName || '—'}</div></div>
      <div class="info-item"><div class="info-label">Cashier</div><div class="info-value">${cashier?.name?.split(' ')[0] || '—'}</div></div>
    </div>
    <div class="divider"></div>
    <div class="section-label">ITEMS</div>
    <table style="width:100%">
      <thead><tr style="border-bottom:1px solid #ddd"><th style="text-align:left;font-size:7.5px;padding:2px 0">Item</th><th style="text-align:center;font-size:7.5px;padding:2px">Qty</th><th style="text-align:right;font-size:7.5px;padding:2px 0">KES</th><tr></thead>
      <tbody>${itemsHTML}</tbody>
    </table>
    <div class="divider-solid"></div>
    <table class="totals-table">
      <tr><td style="padding:2px 0">Subtotal</td><td style="text-align:right">${fmt(calculatedTotal)}</td></tr>
      ${bill.discount > 0 ? `<tr><td style="color:#059669">Discount</td><td style="text-align:right;color:#059669">-${fmt(bill.discount)}</td></tr>` : ''}
      <tr style="border-top:1px dashed #ccc"><td class="grand-total">TOTAL</td><td class="grand-total" style="text-align:right;color:#D97706">${fmt(finalTotal)}</td></tr>
      ${taxEnabled ? `<tr><td style="font-size:7.5px;color:#999;padding-top:2px">Incl. ${taxLabel} (${taxRate}%)</td><td style="font-size:7.5px;color:#999;text-align:right;padding-top:2px">${fmt(vatAmount)}</td></tr>` : ''}
    </table>
    <div class="divider"></div>
    <table class="totals-table">${paymentRows}<tr style="font-weight:700"><td>Amount Paid${taxEnabled ? ' (incl. ' + taxLabel + ')' : ''}</td><td style="text-align:right">${fmt(payment.cash + payment.mpesa + payment.card)}</td></tr></table>
    ${change > 0 ? `<div class="change-box"><div class="change-label">CHANGE DUE</div><div class="change-amount">${fmt(change)}</div></div>` : ''}
    <div style="text-align:center;margin:4px 0"><span style="background:#1C1917;color:#F59E0B;font-size:7px;font-weight:700;padding:2px 8px;border-radius:12px">${payment.method === 'mpesa' ? '📱 M-PESA' : payment.method === 'card' ? '💳 CARD' : payment.method === 'split' ? '🔀 SPLIT' : '💵 CASH'}</span></div>
    <div class="thankyou-box">🙏 ${randomMessage} 🙏</div>
    <div class="waiter-signature">___________________<br>Waiter Signature</div>
    <div class="footer"><strong>Sai Lounge - Premium Dining Experience</strong><br><span style="font-size:6px">${receiptNo} · ${now.toLocaleDateString('en-KE')}</span></div>
    <div class="security">VERIFIED · KRA APPROVED</div>
  </div>
</div>
<div class="no-print" style="text-align:center;padding:10px;font-family:'Geist',sans-serif">
  <button onclick="window.print()" style="background:#F59E0B;color:#1C1917;border:none;padding:8px 20px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;margin-right:8px">🖨️ Print Receipt</button>
  <button onclick="window.close()" style="background:#f5f5f4;color:#555;border:1px solid #ddd;padding:8px 16px;border-radius:8px;font-size:12px;cursor:pointer">Close</button>
</div>
</body>
</html>`;
}

export default function CashierPage() {
  const toast = useToast();
  const { user } = useAuth();
  const [bills, setBills] = useState([]);
  const [selected, setSelected] = useState(null);
  const [billDetail, setBillDetail] = useState(null);
  const [payMethod, setPayMethod] = useState('cash');
  const [cashAmt, setCashAmt] = useState('');
  const [mpesaAmt, setMpesaAmt] = useState('');
  const [cardAmt, setCardAmt] = useState('');
  const [discount, setDiscount] = useState(0);
  const [discountLabel, setDiscountLabel] = useState('');
  const [promotions, setPromotions] = useState([]);
  const [processing, setProcessing] = useState(false);
  const [success, setSuccess] = useState(false);
  const [successData, setSuccessData] = useState(null);
  const [search, setSearch] = useState('');
  const [activeShift, setActiveShift] = useState(null);
  const [openFloat, setOpenFloat] = useState('');
  const [closingModal, setClosingModal] = useState(false);
  const [closingData, setClosingData] = useState({ cash:'', mpesa:'', card:'', notes:'' });
  const [refreshing, setRefreshing] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [shiftSummary, setShiftSummary] = useState(null);
  const [showOrderHistory, setShowOrderHistory] = useState(false);
  const [taxSettings, setTaxSettings] = useState({ tax_enabled: 0, tax_rate: 16, tax_label: 'VAT' });

  const loadTaxSettings = useCallback(async () => {
    try {
      const { data } = await api.get('/settings/business');
      setTaxSettings({
        tax_enabled: data?.tax_enabled ?? 0,
        tax_rate: data?.tax_rate ?? 16,
        tax_label: data?.tax_label || 'VAT',
      });
    } catch (e) { /* fall back to defaults (tax disabled) */ }
  }, []);

  const load = useCallback(async () => {
    try {
      const [bRes, pRes] = await Promise.all([api.get('/bills'), api.get('/promotions')]);
      setBills(bRes.data);
      setPromotions(pRes.data.promotions || []);
    } catch(e) { console.error(e); }
  }, []);

  const loadShift = useCallback(async () => {
    try {
      const { data } = await api.get('/dashboard/stats');
      setActiveShift(data.activeShift);
    } catch(e) {}
  }, []);

  useEffect(() => {
    load();
    loadShift();
    loadTaxSettings();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load, loadShift, loadTaxSettings]);

  const autoApplyDiscount = useCallback((subtotal, activePromos) => {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    for (const p of activePromos) {
      if (!p.active) continue;
      if (p.start_time && p.end_time) {
        if (timeStr < p.start_time || timeStr > p.end_time) continue;
      }
      if (p.type === 'percentage' || p.type === 'happy_hour') {
        const d = Math.round(subtotal * (p.value / 100) * 100) / 100;
        return { amount: d, label: `${p.name} (${p.value}% off)` };
      }
      if (p.type === 'fixed') {
        return { amount: Math.min(p.value, subtotal), label: `${p.name} (KES ${p.value} off)` };
      }
    }
    return null;
  }, []);

  const refreshBillTotal = async () => {
    if (!selected) return;
    setRefreshing(true);
    try {
      await api.put(`/bills/${selected.id}/refresh`);
      const refreshed = await api.get(`/bills/${selected.id}`);
      setBillDetail(refreshed.data);
      const newTotal = refreshed.data.items
        ? refreshed.data.items.reduce((sum, i) => sum + (i.quantity * i.unit_price), 0)
        : refreshed.data.total;
      const newNet = Math.max(0, newTotal - discount);
      if (payMethod === 'cash') setCashAmt(String(newNet));
    } catch(e) {
      console.error('Refresh error:', e);
      toast.error('Could not refresh bill total');
    } finally {
      setRefreshing(false);
    }
  };

  const openBill = async (bill) => {
    setSelected(bill);
    setSuccess(false);
    setPaymentError('');
    setPayMethod('cash');
    setCashAmt('');
    setMpesaAmt('');
    setCardAmt('');
    setDiscount(0);
    setDiscountLabel('');
    try {
      const { data } = await api.get(`/bills/${bill.id}`);
      setBillDetail(data);
      const subtotal = data.items
        ? data.items.reduce((sum, i) => sum + (i.quantity * i.unit_price), 0)
        : data.total;
      const auto = autoApplyDiscount(subtotal, promotions);
      if (auto) {
        setDiscount(auto.amount);
        setDiscountLabel(auto.label);
        setCashAmt(String(Math.max(0, subtotal - auto.amount)));
      } else {
        setCashAmt(String(data.total));
      }
    } catch(e) { console.error(e); }
  };

  const preTaxTotal = billDetail ? Math.max(0, (() => {
    if (billDetail.items) {
      return billDetail.items.reduce((sum, i) => sum + (i.quantity * i.unit_price), 0) - discount;
    }
    return billDetail.total - discount;
  })()) : 0;

  // Prices already include VAT — extract the VAT portion, don't add a new charge on top.
  const vatAmount = taxSettings.tax_enabled
    ? Math.round(preTaxTotal * (Number(taxSettings.tax_rate) / (100 + Number(taxSettings.tax_rate))) * 100) / 100
    : 0;
  const exclVatTotal = preTaxTotal - vatAmount;

  const netTotal = preTaxTotal;

  const totalPaid = (() => {
    if (payMethod === 'cash') return Number(cashAmt) || 0;
    if (payMethod === 'mpesa') return Number(mpesaAmt) || 0;
    if (payMethod === 'card') return Number(cardAmt) || 0;
    if (payMethod === 'split') return (Number(cashAmt)||0) + (Number(mpesaAmt)||0) + (Number(cardAmt)||0);
    return 0;
  })();

  const change = payMethod === 'cash'
    ? Math.max(0, (Number(cashAmt)||0) - netTotal)
    : payMethod === 'split'
      ? Math.max(0, totalPaid - netTotal)
      : 0;

  const isUnderpaid = totalPaid > 0 && totalPaid < netTotal;




  const printReceipt = (data) => {
    const html = generateReceiptHTML(data || successData);
    const win = window.open('', '_blank', 'width=380,height=600,toolbar=0,menubar=0');
    if (win) { win.document.write(html); win.document.close(); setTimeout(() => win.print(), 500); }
  };

  const processPayment = async () => {
    setPaymentError('');

    if (payMethod === 'cash' && (Number(cashAmt)||0) <= 0) {
      setPaymentError('Please enter the cash amount received.');
      return;
    }
    if (payMethod === 'mpesa' && (Number(mpesaAmt)||0) <= 0) {
      setPaymentError('Please enter the M-Pesa amount.');
      return;
    }
    if (payMethod === 'card' && (Number(cardAmt)||0) <= 0) {
      setPaymentError('Please enter the card/PDQ amount.');
      return;
    }
    if (payMethod === 'split') {
      const splitTotal = (Number(cashAmt)||0) + (Number(mpesaAmt)||0) + (Number(cardAmt)||0);
      if (splitTotal < netTotal) {
        setPaymentError(`Split total ${fmt(splitTotal)} is less than bill total ${fmt(netTotal)}. Please check amounts.`);
        return;
      }
    }

    setProcessing(true);
    try {
      const paymentInfo = {
        payment_method: payMethod,
        cash_amount:  payMethod === 'cash'  ? Number(cashAmt)||0  : payMethod === 'split' ? Number(cashAmt)||0  : 0,
        mpesa_amount: payMethod === 'mpesa' ? Number(mpesaAmt)||netTotal : payMethod === 'split' ? Number(mpesaAmt)||0 : 0,
        card_amount:  payMethod === 'card'  ? Number(cardAmt)||netTotal  : payMethod === 'split' ? Number(cardAmt)||0  : 0,
        cashier_id: user.id,
        discount,
      };
      await api.post(`/bills/${selected.id}/pay`, paymentInfo);

      const receiptData = {
        bill: { ...billDetail, discount },
        items: billDetail.items || [],
        payment: { method: payMethod, cash: paymentInfo.cash_amount, mpesa: paymentInfo.mpesa_amount, card: paymentInfo.card_amount },
        cashier: user,
        change,
        waiterName: billDetail.waiter_name,
        tax: { enabled: !!taxSettings.tax_enabled, label: taxSettings.tax_label, rate: taxSettings.tax_rate, amount: vatAmount }
      };
      setSuccessData(receiptData);
      setSuccess(true);
      printReceipt(receiptData);
      load();
      setTimeout(() => { setSelected(null); setBillDetail(null); setSuccess(false); setSuccessData(null); }, 7000);
    } catch(e) {
      setPaymentError('Payment error: ' + (e.response?.data?.error || e.message));
    } finally {
      setProcessing(false);
    }
  };

  const openShift = async () => {
    if (!openFloat && openFloat !== 0) return toast.warning('Enter an opening float (enter 0 if none).');
    try {
      await api.post('/shifts/open', { opening_float: Number(openFloat)||0 });
      setOpenFloat('');
      loadShift();
    } catch(e) { toast.error('Error: ' + e.response?.data?.error); }
  };

  const loadShiftSummary = async () => {
    try {
      const { data } = await api.get('/dashboard/stats');
      setShiftSummary(data);
    } catch(e) {}
  };

  const closeShift = async () => {
    try {
      await api.put(`/shifts/${activeShift.id}/close`, {
        closing_cash: Number(closingData.cash)||0,
        closing_mpesa: Number(closingData.mpesa)||0,
        closing_card: Number(closingData.card)||0,
        notes: closingData.notes
      });
      setClosingModal(false);
      setShiftSummary(null);
      setActiveShift(null);
      loadShift();
    } catch(e) { toast.error('Error: ' + e.response?.data?.error); }
  };

  const applyDiscountPreset = (pct) => {
    if (!billDetail) return;
    const subtotal = billDetail.items
      ? billDetail.items.reduce((sum, i) => sum + (i.quantity * i.unit_price), 0)
      : billDetail.total;
    const d = Math.round(subtotal * (pct / 100) * 100) / 100;
    setDiscount(d);
    setDiscountLabel(`${pct}% discount`);
  };

  const filtered = bills.filter(b =>
    !search ||
    String(b.table_number).includes(search) ||
    b.waiter_name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      {/* Order History Button - Prominent at the top */}
      <div style={{ 
        marginBottom: 16, 
        display: 'flex', 
        justifyContent: 'flex-end',
        width: '100%'
      }}>
        <button 
          className="btn btn-primary" 
          onClick={() => setShowOrderHistory(true)} 
          style={{ 
            background: '#8B5CF6', 
            borderColor: '#8B5CF6',
            padding: '10px 20px',
            fontWeight: 600,
            fontSize: '14px'
          }}
        >
          <i className="fa-solid fa-history" style={{ marginRight: 8 }} /> View Order History
        </button>
      </div>

      <div className="page-header">
        <h2>
          <i className="fa-solid fa-cash-register" style={{marginRight:8,color:'#F59E0B'}} />Cashier
        </h2>
        <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}>
          {activeShift
            ? <>
                <span className="badge badge-green">
                  <i className="fa-solid fa-circle" style={{fontSize:8,marginRight:4}} />
                  Shift Open
                </span>
                <button className="btn btn-sm btn-danger" onClick={()=>{ loadShiftSummary(); setClosingModal(true); }}>
                  <i className="fa-solid fa-door-closed" /> Close Shift
                </button>
              </>
            : <>
                <input className="form-input" style={{width:140}} type="number" placeholder="Opening float" value={openFloat} onChange={e=>setOpenFloat(e.target.value)} />
                <button className="btn btn-sm btn-success" onClick={openShift}>
                  <i className="fa-solid fa-door-open" /> Open Shift
                </button>
              </>
          }
          <button className="btn btn-sm btn-outline" onClick={load}>
            <i className="fa-solid fa-rotate" />
          </button>
        </div>
      </div>

      <div className="cashier-container" style={{ 
        display: 'flex', 
        gap: 20, 
        flexWrap: 'wrap',
        flexDirection: 'row'
      }}>
        {/* Bills list - Left side */}
        <div style={{ flex: 1, minWidth: '280px' }}>
          <div style={{display:'flex',gap:8,marginBottom:12,flexWrap:'wrap'}}>
            <div className="search-bar" style={{flex:1}}>
              <i className="fa-solid fa-magnifying-glass" />
              <input placeholder="Search by table or waiter..." value={search} onChange={e=>setSearch(e.target.value)} />
            </div>
            {selected && (
              <button className="btn btn-sm btn-outline" onClick={refreshBillTotal} disabled={refreshing}>
                <i className="fa-solid fa-calculator" /> {refreshing ? '...' : 'Recalc'}
              </button>
            )}
          </div>

          {filtered.length === 0
            ? <div className="empty-state"><i className="fa-solid fa-receipt" /><p>No pending bills</p></div>
            : <div className="bills-list" style={{maxHeight:'calc(100vh - 250px)', overflowY:'auto'}}>
                {filtered.map(bill => (
                  <div key={bill.id} className="bill-card"
                    style={selected?.id===bill.id?{borderColor:'#F59E0B',background:'#FFFBEB'}:{}}
                    onClick={() => openBill(bill)}
                  >
                    <div className="bill-table">{bill.table_number}</div>
                    <div className="bill-info">
                      <div style={{fontSize:14,fontWeight:700}}>Table {bill.table_number}</div>
                      <div style={{fontSize:12,color:'#78716C'}}>
                        <i className="fa-solid fa-user" style={{marginRight:4}} />{bill.waiter_name||'—'}
                      </div>
                    </div>
                    <div style={{textAlign:'right'}}>
                      <div className="bill-total">{fmt(bill.total)}</div>
                      <span className="badge badge-amber" style={{marginTop:4}}>Unpaid</span>
                    </div>
                    <i className="fa-solid fa-chevron-right" style={{color:'#D97706'}} />
                  </div>
                ))}
              </div>
          }
        </div>

        {/* Payment panel - Right side */}
        <div style={{ width: '420px', minWidth: '300px' }}>
          {!selected && (
            <div className="card" style={{padding:48,textAlign:'center'}}>
              <i className="fa-solid fa-hand-pointer" style={{fontSize:44,color:'#D1D5DB',marginBottom:12,display:'block'}} />
              <p style={{color:'#78716C'}}>Select a bill to process payment</p>
            </div>
          )}

          {selected && success && successData && (
            <div className="card" style={{padding:40,textAlign:'center'}}>
              <i className="fa-solid fa-circle-check" style={{fontSize:60,color:'#10B981',marginBottom:16}} />
              <h3>Payment Complete!</h3>
              {change > 0 && (
                <div style={{background:'#D1FAE5',borderRadius:12,padding:16,marginTop:16}}>
                  <div style={{fontSize:12,color:'#065F46'}}>CHANGE DUE</div>
                  <div style={{fontSize:28,fontWeight:800,color:'#065F46'}}>{fmt(change)}</div>
                </div>
              )}
              <button className="btn btn-outline" style={{marginTop:16}} onClick={()=>printReceipt(successData)}>
                <i className="fa-solid fa-print" /> Reprint
              </button>
            </div>
          )}

          {selected && !success && billDetail && (
            <div className="card" style={{maxHeight:'calc(100vh - 200px)', overflowY:'auto'}}>
              <div style={{padding:16,borderBottom:'1px solid #E7E5E4',background:'#FFFBEB'}}>
                <div style={{display:'flex',justifyContent:'space-between',flexWrap:'wrap'}}>
                  <div>
                    <div style={{fontWeight:800,fontSize:18}}>Table {billDetail.table_number}</div>
                    <div style={{fontSize:12,color:'#78716C'}}>Waiter: {billDetail.waiter_name||'—'}</div>
                  </div>
                  <div style={{textAlign:'right'}}>
                    <div style={{fontWeight:900,fontSize:26,color:'#D97706'}}>{fmt(netTotal)}</div>
                    {discount > 0 && <div style={{fontSize:11,color:'#10B981'}}>Saved: −{fmt(discount)}</div>}
                    {taxSettings.tax_enabled > 0 && <div style={{fontSize:11,color:'#78716C'}}>incl. {taxSettings.tax_label} ({taxSettings.tax_rate}%): {fmt(vatAmount)}</div>}
                  </div>
                </div>
              </div>

              <div style={{padding:12,maxHeight:200,overflowY:'auto'}}>
                {billDetail.items?.map((item,i)=>(
                  <div key={i} style={{display:'flex',justifyContent:'space-between',padding:'6px 0',borderBottom:'1px solid #F5F5F4'}}>
                    <span>{item.quantity}× {item.item_name}</span>
                    <span style={{fontWeight:700}}>{fmt(item.quantity * item.unit_price)}</span>
                  </div>
                ))}
              </div>

              <div style={{padding:16}}>
                {discountLabel && (
                  <div style={{background:'#D1FAE5',borderRadius:8,padding:8,marginBottom:12,display:'flex',justifyContent:'space-between'}}>
                    <span><strong>Promo:</strong> {discountLabel}</span>
                    <button style={{background:'none',border:'none',cursor:'pointer',color:'#065F46'}} onClick={()=>{setDiscount(0);setDiscountLabel('');}}>✕</button>
                  </div>
                )}

                {taxSettings.tax_enabled > 0 && (
                  <div style={{background:'#FAFAF9',border:'1px solid #E7E5E4',borderRadius:8,padding:10,marginBottom:12,fontSize:12}}>
                    <div style={{display:'flex',justifyContent:'space-between',color:'#78716C'}}><span>Total (excl. VAT)</span><span>{fmt(exclVatTotal)}</span></div>
                    <div style={{display:'flex',justifyContent:'space-between',color:'#78716C'}}><span>{taxSettings.tax_label} ({taxSettings.tax_rate}%) — included</span><span>{fmt(vatAmount)}</span></div>
                    <div style={{display:'flex',justifyContent:'space-between',fontWeight:700,marginTop:4,paddingTop:4,borderTop:'1px solid #E7E5E4'}}><span>Total Payable</span><span>{fmt(netTotal)}</span></div>
                  </div>
                )}

                <div style={{marginBottom:12}}>
                  <label style={{fontSize:12,fontWeight:700,color:'#78716C'}}>Discount (KES)</label>
                  <div style={{display:'flex',gap:6,marginTop:4}}>
                    <input type="number" className="form-input" style={{flex:1}}
                      value={discount}
                      onChange={e=>{setDiscount(Number(e.target.value)||0); setDiscountLabel('Manual');}}
                    />
                    <div style={{display:'flex',gap:4}}>
                      {[10,15,20,50].map(pct => (
                        <button key={pct} className="btn btn-sm btn-outline" onClick={() => applyDiscountPreset(pct)}>{pct}%</button>
                      ))}
                    </div>
                  </div>
                </div>

                <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:8,marginBottom:12}}>
                  {[
                    {id:'cash', icon:'fa-money-bill-wave', label:'Cash', color:'#10B981'},
                    {id:'mpesa',icon:'fa-mobile-screen', label:'M-Pesa', color:'#059669'},
                    {id:'card', icon:'fa-credit-card', label:'Card', color:'#3B82F6'},
                    {id:'split',icon:'fa-divide', label:'Split', color:'#8B5CF6'},
                  ].map(m=>(
                    <div key={m.id} onClick={()=>{
                      setPayMethod(m.id);
                      setPaymentError('');
                      if (m.id === 'mpesa') setMpesaAmt(String(netTotal));
                    }} style={{
                      border:`2px solid ${payMethod===m.id?m.color:'#E7E5E4'}`,
                      background: payMethod===m.id ? `${m.color}15` : '#FAFAF9',
                      borderRadius:8, padding:'10px 4px', cursor:'pointer', textAlign:'center'
                    }}>
                      <i className={`fa-solid ${m.icon}`} style={{fontSize:18,color:payMethod===m.id?m.color:'#C0BBBB'}} />
                      <div style={{fontSize:10,fontWeight:700}}>{m.label}</div>
                    </div>
                  ))}
                </div>

                {(payMethod==='cash'||payMethod==='split') && (
                  <div className="form-group">
                    <label className="form-label">Cash Received</label>
                    <input type="number" className="form-input" value={cashAmt} onChange={e=>setCashAmt(e.target.value)} placeholder={fmt(netTotal)} />
                    {change > 0 && <div style={{marginTop:8,padding:10,background:'#D1FAE5',borderRadius:8}}>Change Due: {fmt(change)}</div>}
                  </div>
                )}

                {payMethod==='mpesa' && (
                  <div className="form-group">
                    <label className="form-label">M-Pesa Amount</label>
                    <div style={{padding:'10px 12px',background:'#F0FDF4',border:'1px solid #BBF7D0',borderRadius:8,fontWeight:700,fontSize:16,color:'#065F46'}}>
                      {fmt(netTotal)}
                    </div>
                    <div style={{fontSize:11,color:'#78716C',marginTop:6}}>
                      <i className="fa-solid fa-circle-info" style={{marginRight:4}}/>
                      Confirm the customer has paid this amount via M-Pesa, then complete the sale.
                    </div>
                  </div>
                )}

                {payMethod==='split' && (
                  <div className="form-group">
                    <label className="form-label">M-Pesa Amount</label>
                    <input type="number" className="form-input" value={mpesaAmt} onChange={e=>setMpesaAmt(e.target.value)} />
                  </div>
                )}

                {(payMethod==='card'||payMethod==='split') && (
                  <div className="form-group">
                    <label className="form-label">Card Amount</label>
                    <input type="number" className="form-input" value={cardAmt} onChange={e=>setCardAmt(e.target.value)} />
                  </div>
                )}

                {paymentError && <div style={{background:'#FEE2E2',padding:10,borderRadius:8,marginBottom:10,fontSize:12,color:'#991B1B'}}>{paymentError}</div>}

                <button className="btn btn-success btn-full" onClick={processPayment} disabled={processing} style={{padding:12,fontWeight:700}}>
                  {processing ? <><span className="spinner"/> Processing…</> : <>Pay {fmt(netTotal)}</>}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {showOrderHistory && <OrderHistoryModal onClose={() => setShowOrderHistory(false)} role="cashier" />}

      {/* Close Shift Modal */}
      {closingModal && (
        <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&setClosingModal(false)}>
          <div className="modal" style={{maxWidth:500}}>
            <div className="modal-header">
              <span className="modal-title">Close Shift</span>
              <button className="modal-close" onClick={()=>setClosingModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              {shiftSummary && (
                <div style={{background:'#F0FDF4',borderRadius:10,padding:14,marginBottom:16}}>
                  <div style={{fontWeight:700}}>Shift Summary</div>
                  <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginTop:8}}>
                    <div>Sales: {fmt(shiftSummary.today?.total_sales||0)}</div>
                    <div>Orders: {shiftSummary.today?.order_count||0}</div>
                  </div>
                </div>
              )}
              <div className="form-group">
                <label className="form-label">Cash in Till</label>
                <input type="number" className="form-input" value={closingData.cash} onChange={e=>setClosingData({...closingData,cash:e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">M-Pesa Total</label>
                <input type="number" className="form-input" value={closingData.mpesa} onChange={e=>setClosingData({...closingData,mpesa:e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Card Total</label>
                <input type="number" className="form-input" value={closingData.card} onChange={e=>setClosingData({...closingData,card:e.target.value})} />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-outline" onClick={()=>setClosingModal(false)}>Cancel</button>
              <button className="btn btn-danger" onClick={closeShift}>Close Shift</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}