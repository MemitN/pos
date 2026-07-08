// frontend/src/pages/ActiveOrdersPage.js
import React, { useState, useEffect, useCallback } from 'react';
import api from '../hooks/useApi';

export default function ActiveOrdersPage({ onSelectTable }) {
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/tables/with-orders');
      setTables(data);
    } catch(e) { 
      console.error('Load error:', e);
    }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    load();
    const interval = setInterval(load, 10000);
    return () => clearInterval(interval);
  }, [load]);

  const getStatusColor = (status) => {
    switch(status) {
      case 'free': return '#10B981';
      case 'occupied': return '#D97706';
      case 'billing': return '#EF4444';
      default: return '#78716C';
    }
  };

  if (loading) {
    return <div className="loading"><div className="spinner"/><p>Loading active orders...</p></div>;
  }

  if (tables.length === 0) {
    return (
      <div className="empty-state" style={{ marginTop: 60 }}>
        <i className="fa-solid fa-utensils" style={{ fontSize: 48, opacity: 0.3, marginBottom: 12 }} />
        <p>No active orders at the moment</p>
        <p style={{ fontSize: 12, color: '#78716C' }}>Go to All Tables page to start new orders</p>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <h2>
          <i className="fa-solid fa-utensils" style={{ marginRight: 8, color: '#F59E0B' }} />
          Active Orders
        </h2>
        <button className="btn btn-sm btn-outline" onClick={load}>
          <i className="fa-solid fa-rotate" /> Refresh
        </button>
      </div>

      <div className="tables-grid">
        {tables.map(table => (
          <div 
            key={table.id} 
            className={`table-card ${table.status}`}
            onClick={() => onSelectTable(table)}
            style={{ 
              cursor: 'pointer',
              border: `2px solid ${getStatusColor(table.status)}`,
              position: 'relative'
            }}
          >
            <i className={`fa-solid ${table.status === 'occupied' ? 'fa-utensils' : 'fa-receipt'}`} 
               style={{ color: getStatusColor(table.status), fontSize: 14, marginBottom: 4 }} />
            <div className="table-number">{table.number}</div>
            {table.name && <div style={{ fontSize: 10, color: '#78716C' }}>{table.name}</div>}
            <div className="table-status" style={{ color: getStatusColor(table.status) }}>
              {table.status === 'free' ? 'Free' : table.status === 'occupied' ? 'Occupied' : 'Billing'}
            </div>
            <div className="table-info">
              <i className="fa-solid fa-clipboard-list" /> {table.order_count} active order(s)
            </div>
            <div style={{ 
              position: 'absolute', 
              top: 8, 
              right: 8,
              background: '#F59E0B',
              color: '#1C1917',
              borderRadius: '12px',
              padding: '2px 8px',
              fontSize: '10px',
              fontWeight: 'bold'
            }}>
              Active
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}