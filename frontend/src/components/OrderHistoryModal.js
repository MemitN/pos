// frontend/src/components/OrderHistoryModal.js
import React, { useState, useEffect } from 'react';
import api from '../hooks/useApi';

function fmt(n) { return `KES ${Number(n || 0).toLocaleString()}`; }

export default function OrderHistoryModal({ onClose, role = 'kitchen' }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  });
  const [to, setTo] = useState(new Date().toISOString().split('T')[0]);

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ from, to });
      if (filter !== 'all') params.append('status', filter);
      const { data } = await api.get(`/orders/history?${params}`);
      setOrders(data.orders || []);
      console.log('Orders loaded:', data.orders?.length);
    } catch(e) { 
      console.error('Failed to load order history:', e);
      alert('Error loading order history: ' + (e.response?.data?.error || e.message));
    }
    setLoading(false);
  };

  useEffect(() => { 
    load(); 
  }, [from, to, filter]);

  const statusBadge = (status) => {
    const config = {
      active: { class: 'badge-blue', text: 'Active' },
      sent: { class: 'badge-amber', text: 'Sent to Kitchen' },
      preparing: { class: 'badge-purple', text: 'Preparing' },
      done: { class: 'badge-green', text: 'Ready' },
      paid: { class: 'badge-success', text: 'Paid' },
      cancelled: { class: 'badge-red', text: 'Cancelled' }
    };
    const c = config[status] || { class: 'badge-gray', text: status };
    return <span className={`badge ${c.class}`}>{c.text}</span>;
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg" style={{ maxWidth: 950, maxHeight: '90vh', overflowY: 'auto' }}>
        <div className="modal-header">
          <span className="modal-title">
            <i className={`fa-solid ${role === 'kitchen' ? 'fa-utensils' : 'fa-cash-register'}`} style={{ marginRight: 8, color: '#F59E0B' }} />
            {role === 'kitchen' ? 'Kitchen Order History' : 'Cashier Order History'}
          </span>
          <button className="modal-close" onClick={onClose}>
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
        <div className="modal-body">
          {/* Filters */}
          <div style={{ 
            display: 'flex', 
            gap: 12, 
            marginBottom: 20, 
            flexWrap: 'wrap', 
            alignItems: 'flex-end',
            paddingBottom: 12,
            borderBottom: '1px solid #E7E5E4'
          }}>
            <div>
              <label style={{ fontSize: 12, color: '#78716C', display: 'block', marginBottom: 4 }}>From Date</label>
              <input 
                type="date" 
                className="form-input" 
                value={from} 
                onChange={e => setFrom(e.target.value)} 
                style={{ width: 140 }} 
              />
            </div>
            <div>
              <label style={{ fontSize: 12, color: '#78716C', display: 'block', marginBottom: 4 }}>To Date</label>
              <input 
                type="date" 
                className="form-input" 
                value={to} 
                onChange={e => setTo(e.target.value)} 
                style={{ width: 140 }} 
              />
            </div>
            <div>
              <label style={{ fontSize: 12, color: '#78716C', display: 'block', marginBottom: 4 }}>Status</label>
              <select 
                className="form-input" 
                value={filter} 
                onChange={e => setFilter(e.target.value)} 
                style={{ width: 140 }}
              >
                <option value="all">All Orders</option>
                <option value="sent">Sent to Kitchen</option>
                <option value="preparing">Preparing</option>
                <option value="done">Ready</option>
                <option value="paid">Paid</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <button className="btn btn-sm btn-primary" onClick={load}>
              <i className="fa-solid fa-search" /> Search
            </button>
            <div style={{ marginLeft: 'auto', fontSize: 12, color: '#78716C' }}>
              {orders.length} order{orders.length !== 1 ? 's' : ''} found
            </div>
          </div>

          {loading ? (
            <div className="loading" style={{ padding: 60 }}>
              <div className="spinner" />
              <p>Loading orders...</p>
            </div>
          ) : orders.length === 0 ? (
            <div className="empty-state" style={{ padding: 60 }}>
              <i className="fa-solid fa-history" style={{ fontSize: 48, opacity: 0.3, marginBottom: 12 }} />
              <p>No orders found in this period</p>
              <button className="btn btn-sm btn-outline" onClick={load} style={{ marginTop: 12 }}>
                <i className="fa-solid fa-rotate" /> Refresh
              </button>
            </div>
          ) : (
            <div style={{ overflowX: 'auto', maxHeight: 500, overflowY: 'auto' }}>
              <table className="data-table" style={{ width: '100%', fontSize: 13 }}>
                <thead>
                  <tr style={{ position: 'sticky', top: 0, background: '#FAFAF9', zIndex: 1 }}>
                    <th style={{ padding: '10px 12px' }}>Order #</th>
                    <th style={{ padding: '10px 12px' }}>Table</th>
                    <th style={{ padding: '10px 12px' }}>Waiter</th>
                    <th style={{ padding: '10px 12px' }}>Items</th>
                    <th style={{ padding: '10px 12px', textAlign: 'right' }}>Total</th>
                    <th style={{ padding: '10px 12px' }}>Status</th>
                    <th style={{ padding: '10px 12px' }}>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map(order => {
                    const totalAmount = order.items?.reduce((sum, i) => sum + (i.quantity * (i.unit_price || 0)), 0) || order.calculated_total || 0;
                    
                    return (
                      <tr key={order.id} style={{ borderBottom: '1px solid #F5F5F4' }}>
                        <td style={{ padding: '10px 12px', fontWeight: 700, color: '#F59E0B' }}>#{order.id}</td>
                        <td style={{ padding: '10px 12px' }}>{order.table_number ? `Table ${order.table_number}` : '—'}</td>
                        <td style={{ padding: '10px 12px' }}>{order.waiter_name || '—'}</td>
                        <td style={{ padding: '10px 12px', maxWidth: 250 }}>
                          <div style={{ fontSize: 12 }}>
                            {order.items?.slice(0, 3).map((item, i) => (
                              <div key={i} style={{ marginBottom: 2 }}>• {item.quantity}× {item.item_name}</div>
                            ))}
                            {order.items?.length > 3 && (
                              <div style={{ color: '#78716C', fontSize: 11, marginTop: 2 }}>+{order.items.length - 3} more</div>
                            )}
                          </div>
                        </td>
                        <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 600, color: '#D97706' }}>{fmt(totalAmount)}</td>
                        <td style={{ padding: '10px 12px' }}>{statusBadge(order.status)}</td>
                        <td style={{ padding: '10px 12px', fontSize: 12, whiteSpace: 'nowrap' }}>
                          {new Date(order.created_at).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' })}
                          <div style={{ fontSize: 10, color: '#78716C' }}>
                            {new Date(order.created_at).toLocaleDateString('en-KE', { month: 'short', day: 'numeric' })}
                          </div>
                        </td>
                       </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}