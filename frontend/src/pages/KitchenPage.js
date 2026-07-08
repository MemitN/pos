// frontend/src/pages/KitchenPage.js
import React, { useState, useEffect, useCallback } from 'react';
import api from '../hooks/useApi';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import OrderHistoryModal from '../components/OrderHistoryModal';

function elapsed(t) {
  const mins = Math.floor((Date.now() - new Date(t)) / 60000);
  return mins;
}

export default function KitchenPage() {
  const toast = useToast();
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [showHistory, setShowHistory] = useState(false);

  const role = user?.role;
  const isBarAttendant = role === 'bar_attendant';
  const isKitchen = role === 'kitchen';

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/orders/kitchen');
      let filteredData = data;
      if (isBarAttendant) {
        filteredData = data.filter(order => order.department === 'bar');
      }
      setOrders(filteredData);
    } catch(e) { console.error(e); }
    finally { setLoading(false); }
  }, [isBarAttendant]);

  useEffect(() => { 
    load(); 
    const t = setInterval(load, 8000); 
    return () => clearInterval(t); 
  }, [load]);

  const updateStatus = async (orderId, itemId, status) => {
    try {
      await api.put(`/orders/${orderId}/kitchen-status`, { item_id: itemId, status });
      load();
    } catch(e) { toast.error('Error: ' + e.message); }
  };

  const markAllDone = async (order) => {
    for (const item of order.items) {
      if (item.kitchen_status !== 'done') {
        await updateStatus(order.order_id, item.id, 'done');
      }
    }
  };

  const grouped = {};
  orders.forEach(item => {
    const key = item.order_id;
    if (!grouped[key]) grouped[key] = { ...item, items: [] };
    grouped[key].items.push(item);
  });

  const filteredOrders = Object.values(grouped).filter(o => {
    if (filter === 'all') return true;
    return o.items.some(i => i.kitchen_status === filter);
  });

  const getTitle = () => {
    if (isBarAttendant) return 'Bar Display';
    if (isKitchen) return 'Kitchen Display';
    return 'Kitchen & Bar Display';
  };

  if (loading) return <div className="loading"><div className="spinner"/><p>Loading...</p></div>;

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
          onClick={() => setShowHistory(true)} 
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
          <i className="fa-solid fa-fire-burner" style={{marginRight:8,color:'#F59E0B'}} />{getTitle()}
        </h2>
        <div style={{display:'flex',gap:6,alignItems:'center',flexWrap:'wrap'}}>
          {['pending','preparing','done','all'].map(f => (
            <button key={f} className={`btn btn-sm ${filter===f?'btn-secondary':'btn-outline'}`} onClick={()=>setFilter(f)}>
              {f === 'all' ? 'All' : f.charAt(0).toUpperCase()+f.slice(1)}
            </button>
          ))}
          <button className="btn btn-sm btn-outline" onClick={load}>
            <i className="fa-solid fa-rotate" /> Refresh
          </button>
        </div>
      </div>

      {filteredOrders.length === 0 && (
        <div className="empty-state" style={{marginTop:60}}>
          <i className="fa-solid fa-check-circle" style={{color:'#10B981',fontSize:48}} />
          <p>No {filter !== 'all' ? filter : ''} orders right now</p>
        </div>
      )}

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
        gap: 16
      }}>
        {filteredOrders.map(order => {
          const mins = elapsed(order.sent_at || order.created_at);
          const urgency = mins > 20 ? 'urgent' : mins > 10 ? 'warning' : 'ok';
          const allDone = order.items.every(i => i.kitchen_status === 'done');
          const anyPreparing = order.items.some(i => i.kitchen_status === 'preparing');
          const pendingCount = order.items.filter(i => i.kitchen_status === 'pending').length;
          const preparingCount = order.items.filter(i => i.kitchen_status === 'preparing').length;
          const doneCount = order.items.filter(i => i.kitchen_status === 'done').length;

          return (
            <div key={order.order_id} style={{
              borderRadius: 12,
              overflow: 'hidden',
              boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
              border: '1px solid #E7E5E4',
              background: 'white'
            }}>
              <div style={{
                padding: '12px 16px',
                fontWeight: 700,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 8,
                background: allDone ? '#D1FAE5' : anyPreparing ? '#DBEAFE' : '#FEF3C7'
              }}>
                <div>
                  <span style={{fontWeight:800,fontSize:18}}>
                    {order.table_number ? `Table ${order.table_number}` : 'Order'}
                  </span>
                  <div style={{fontSize:11,opacity:0.7}}>{order.waiter_name}</div>
                  {isBarAttendant && order.department === 'bar' && (
                    <span className="badge badge-purple" style={{marginTop:4, fontSize:10}}>🍸 Bar Order</span>
                  )}
                  <div style={{display:'flex',gap:4,marginTop:4,flexWrap:'wrap'}}>
                    {pendingCount > 0 && <span style={{fontSize:10,color:'#92400E'}}>⏳ {pendingCount}</span>}
                    {preparingCount > 0 && <span style={{fontSize:10,color:'#1E40AF'}}>🔪 {preparingCount}</span>}
                    {doneCount > 0 && <span style={{fontSize:10,color:'#065F46'}}>✓ {doneCount}</span>}
                  </div>
                </div>
                <div style={{textAlign:'right'}}>
                  <div style={{
                    fontSize: 11,
                    padding: '2px 8px',
                    borderRadius: 20,
                    background: urgency === 'urgent' ? '#FEE2E2' : urgency === 'warning' ? '#FEF3C7' : '#D1FAE5',
                    color: urgency === 'urgent' ? '#EF4444' : urgency === 'warning' ? '#D97706' : '#10B981'
                  }}>{mins}m ago</div>
                  {allDone && <span className="badge badge-green" style={{marginTop:4, display: 'inline-block'}}>✓ Done</span>}
                </div>
              </div>

              {order.items.map(item => (
                <div key={item.item_id} style={{
                  padding: '10px 16px',
                  borderBottom: '1px solid #F5F5F4',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 8
                }}>
                  <div style={{flex:1}}>
                    <span style={{fontWeight:700,marginRight:6}}>×{item.quantity}</span>
                    {item.item_name}
                    {item.notes && <div style={{fontSize:11,color:'#78716C',marginTop:2}}>📝 {item.notes}</div>}
                  </div>
                  <div style={{display:'flex',gap:6}}>
                    {item.kitchen_status === 'pending' && (
                      <button className="btn btn-sm btn-primary" onClick={() => updateStatus(order.order_id, item.id, 'preparing')}>
                        <i className="fa-solid fa-fire" /> Start
                      </button>
                    )}
                    {item.kitchen_status === 'preparing' && (
                      <button className="btn btn-sm btn-success" onClick={() => updateStatus(order.order_id, item.id, 'done')}>
                        <i className="fa-solid fa-check" /> Done
                      </button>
                    )}
                    {item.kitchen_status === 'done' && (
                      <span className="badge badge-green"><i className="fa-solid fa-check" /> Ready</span>
                    )}
                  </div>
                </div>
              ))}

              {!allDone && (
                <div style={{padding:'8px 16px',borderTop:'1px solid #F5F5F4'}}>
                  <button className="btn btn-sm btn-success btn-full" onClick={() => markAllDone(order)}>
                    <i className="fa-solid fa-check-double" /> Mark All Done
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {showHistory && <OrderHistoryModal onClose={() => setShowHistory(false)} role="kitchen" />}
    </div>
  );
}