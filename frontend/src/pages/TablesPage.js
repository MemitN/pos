// frontend/src/pages/TablesPage.js
import React, { useState, useEffect, useCallback } from 'react';
import api from '../hooks/useApi';
import { useToast } from '../components/Toast';
import { useConfirm } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';

const STATUS_MAP = {
  free: { label: 'Free', icon: 'fa-circle-check', color: '#10B981', bg: '#D1FAE5' },
  occupied: { label: 'Occupied', icon: 'fa-utensils', color: '#D97706', bg: '#FEF3C7' },
  billing: { label: 'Billing', icon: 'fa-circle-exclamation', color: '#EF4444', bg: '#FEE2E2' },
};

const ROOM_STATUS_MAP = {
  available: { label: 'Available', icon: 'fa-circle-check', color: '#10B981', bg: '#D1FAE5' },
  occupied: { label: 'Occupied', icon: 'fa-bed', color: '#D97706', bg: '#FEF3C7' },
  checkout: { label: 'Checkout', icon: 'fa-circle-exclamation', color: '#EF4444', bg: '#FEE2E2' },
  maintenance: { label: 'Maintenance', icon: 'fa-wrench', color: '#9CA3AF', bg: '#F5F5F4' },
};

function fmt(n) { return `KES ${Number(n || 0).toLocaleString()}`; }

export default function TablesPage({ onSelectTable, initialView = 'tables' }) {
  const toast = useToast();
  const confirm = useConfirm();
  const { user } = useAuth();
  const [tables, setTables] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [view, setView] = useState(initialView);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [manageModal, setManageModal] = useState(null);
  const [manageForm, setManageForm] = useState({ number: '', name: '', capacity: 4, type: 'standard', rate_per_night: 0 });
  const [checkInModal, setCheckInModal] = useState(null);
  const [checkInForm, setCheckInForm] = useState({ 
    guest_name: '', guest_phone: '', guest_email: '', guest_id_number: '', 
    check_in: '', check_out: '', deposit_paid: 0, notes: '' 
  });
  const [checkoutConfirm, setCheckoutConfirm] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  
  // Merge Bill States
  const [mergeMode, setMergeMode] = useState(false);
  const [selectedTables, setSelectedTables] = useState([]);
  const [merging, setMerging] = useState(false);
  const [mergePreview, setMergePreview] = useState(null);

  // Load tables with cache-busting
  const loadTables = useCallback(async () => {
    try {
      const timestamp = Date.now();
      console.log(`🔄 Loading tables with timestamp: ${timestamp}`);
      const response = await api.get(`/tables?_=${timestamp}`);
      console.log('✅ Tables loaded:', response.data);
      return response.data;
    } catch(e) { 
      console.error('Load tables error:', e);
      return [];
    }
  }, []);

  // Load rooms with cache-busting
  const loadRooms = useCallback(async () => {
    try {
      const timestamp = Date.now();
      const response = await api.get(`/rooms?_=${timestamp}`);
      return response.data;
    } catch(e) { 
      console.error('Load rooms error:', e);
      return [];
    }
  }, []);

  // Main load function
  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [tablesData, roomsData] = await Promise.all([loadTables(), loadRooms()]);
      setTables(tablesData);
      setRooms(roomsData);
    } catch(e) { 
      console.error('Load error:', e);
    }
    finally { setLoading(false); }
  }, [loadTables, loadRooms]);

  // Refresh when refreshTrigger changes
  useEffect(() => { 
    load(); 
  }, [load, refreshTrigger]);

  const forceRefresh = () => {
    console.log('🔄 Force refreshing data...');
    setRefreshTrigger(prev => prev + 1);
  };

  // Merge Bill Functions
  const toggleMergeSelect = (table) => {
    if (table.status !== 'occupied' && table.status !== 'billing') {
      toast.warning('Only occupied or billing tables can be merged');
      return;
    }
    setSelectedTables(prev => {
      const exists = prev.find(t => t.id === table.id);
      if (exists) {
        return prev.filter(t => t.id !== table.id);
      } else {
        return [...prev, table];
      }
    });
  };

  const previewMerge = async () => {
    if (selectedTables.length < 2) {
      toast.warning('Select at least 2 tables to merge');
      return;
    }
    try {
      const tableIds = selectedTables.map(t => t.id);
      const { data } = await api.post('/bills/merge-preview', { table_ids: tableIds });
      setMergePreview(data);
    } catch(e) {
      toast.error('Error previewing merge: ' + (e.response?.data?.error || e.message));
    }
  };

  const confirmMerge = async () => {
    if (selectedTables.length < 2) return;
    setMerging(true);
    try {
      const tableIds = selectedTables.map(t => t.id);
      await api.post('/bills/merge', { table_ids: tableIds });
      toast.success(`Successfully merged ${selectedTables.length} tables!`);
      cancelMerge();
    } catch(e) {
      toast.error('Error merging bills: ' + (e.response?.data?.error || e.message));
    } finally {
      setMerging(false);
    }
  };

  const cancelMerge = () => {
    setMergeMode(false);
    setSelectedTables([]);
    setMergePreview(null);
  };

  const filteredTables = tables.filter(t => filter === 'all' || t.status === filter);
  const counts = {
    all: tables.length,
    free: tables.filter(t=>t.status==='free').length,
    occupied: tables.filter(t=>t.status==='occupied').length,
    billing: tables.filter(t=>t.status==='billing').length,
  };

  const roomCounts = {
    all: rooms.length,
    available: rooms.filter(r=>r.status==='available').length,
    occupied: rooms.filter(r=>r.status==='occupied').length,
    checkout: rooms.filter(r=>r.status==='checkout').length,
    maintenance: rooms.filter(r=>r.status==='maintenance').length,
  };

  const openCheckIn = (room) => {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const formatDateTime = (date) => {
      return date.toISOString().slice(0, 16);
    };
    
    setCheckInForm({
      guest_name: '', guest_phone: '', guest_email: '', guest_id_number: '',
      check_in: formatDateTime(now), 
      check_out: formatDateTime(tomorrow), 
      deposit_paid: 0, notes: ''
    });
    setCheckInModal(room);
  };

  const handleCheckIn = async () => {
    if (!checkInForm.guest_name) {
      toast.warning('Guest name is required');
      return;
    }
    if (!checkInForm.guest_id_number || !checkInForm.guest_id_number.trim()) {
      toast.warning('ID / Passport number is required for check-in');
      return;
    }
    try {
      await api.post(`/rooms/${checkInModal.id}/checkin`, checkInForm);
      setCheckInModal(null);
      forceRefresh();
      toast.success('Guest checked in successfully!');
    } catch(e) {
      toast.error('Error: ' + (e.response?.data?.error || e.message));
    }
  };

  const handleCheckOut = async (room) => {
    try {
      const { data } = await api.post(`/rooms/${room.id}/checkout`);
      setCheckoutConfirm(null);
      forceRefresh();
      const depositLine = data.deposit_deducted > 0 ? `\nDeposit Deducted: ${fmt(data.deposit_deducted)}` : '';
      const balanceLine = `\nBalance Due: ${fmt(data.balance_due ?? data.total_amount ?? 0)}`;
      toast.success(`Bill created!\n\nBill Number: ${data.bill_number}\nRoom Charge: ${fmt(data.room_charge || 0)}${depositLine}${balanceLine}\n\nGo to Room Bills page to process payment.`);
    } catch(e) {
      toast.error('Error: ' + (e.response?.data?.error || e.message));
    }
  };

  const handleAdd = async () => {
    if (!manageForm.number) {
      toast.warning('Number is required');
      return;
    }
    try {
      if (manageModal === 'table') {
        await api.post('/tables', { number: manageForm.number, name: manageForm.name, capacity: manageForm.capacity });
        toast.success('Table added successfully!');
      } else {
        await api.post('/rooms', { number: manageForm.number, name: manageForm.name, type: manageForm.type, rate_per_night: manageForm.rate_per_night });
        toast.success('Room added successfully!');
      }
      setManageModal(null);
      setManageForm({ number: '', name: '', capacity: 4, type: 'standard', rate_per_night: 0 });
      forceRefresh();
    } catch(e) {
      toast.error('Error: ' + (e.response?.data?.error || e.message));
    }
  };

  // Fixed: Separate validation for tables and rooms
  const handleEdit = async () => {
    if (!manageForm.number) {
      toast.warning('Table/room number is required');
      return;
    }
    
    try {
      if (manageModal === 'table') {
        // TABLE VALIDATION - Check capacity
        const newCapacity = parseInt(manageForm.capacity);
        if (isNaN(newCapacity) || newCapacity < 1) {
          toast.warning('Capacity must be a valid number greater than 0');
          return;
        }
        
        const updateData = {
          number: parseInt(manageForm.number),
          name: manageForm.name || null,
          capacity: newCapacity,
          status: manageForm.status
        };
        
        console.log('📝 Sending table update:', updateData);
        const response = await api.put(`/tables/${manageForm.id}`, updateData);
        console.log('✅ Table update response:', response.data);
        toast.success(`Table updated successfully! Capacity is now ${response.data?.capacity} seats.`);
        
      } else {
        // ROOM VALIDATION - No capacity check!
        const updateData = {
          number: manageForm.number,
          name: manageForm.name || null,
          type: manageForm.type,
          rate_per_night: parseFloat(manageForm.rate_per_night) || 0,
          status: manageForm.status
        };
        
        console.log('📝 Sending room update:', updateData);
        const response = await api.put(`/rooms/${manageForm.id}`, updateData);
        console.log('✅ Room update response:', response.data);
        toast.success(`Room updated successfully! Rate: KES ${response.data?.rate_per_night}/night`);
      }
      
      setManageModal(null);
      setManageForm({ number: '', name: '', capacity: 4, type: 'standard', rate_per_night: 0 });
      forceRefresh();
      setTimeout(() => forceRefresh(), 100);
      
    } catch(e) {
      console.error('❌ Save error:', e);
      toast.error('Error: ' + (e.response?.data?.error || e.message));
    }
  };

  const deleteRoom = async (roomId, roomNumber) => {
    const ok = await confirm(`Are you sure you want to permanently delete Room ${roomNumber}?\nThis action CANNOT be undone!`, { title: 'Permanent Delete', danger: true, confirmLabel: 'Delete', icon: 'fa-trash' });
    if (!ok) {
      return;
    }
    
    setDeleteLoading(true);
    try {
      await api.delete(`/rooms/${roomId}`);
      toast.success(`Room ${roomNumber} deleted successfully!`);
      forceRefresh();
    } catch(e) {
      const errorMsg = e.response?.data?.error || e.message;
      toast.error(`Cannot delete Room ${roomNumber}:\n\n${errorMsg}`);
    } finally {
      setDeleteLoading(false);
    }
  };

  const deleteTable = async (tableId, tableNumber) => {
    const ok = await confirm(`Are you sure you want to permanently delete Table ${tableNumber}?\nThis action CANNOT be undone!`, { title: 'Permanent Delete', danger: true, confirmLabel: 'Delete', icon: 'fa-trash' });
    if (!ok) {
      return;
    }
    
    setDeleteLoading(true);
    try {
      await api.delete(`/tables/${tableId}`);
      toast.success(`Table ${tableNumber} deleted successfully!`);
      forceRefresh();
    } catch(e) {
      const errorMsg = e.response?.data?.error || e.message;
      toast.error(`Cannot delete Table ${tableNumber}:\n\n${errorMsg}`);
    } finally {
      setDeleteLoading(false);
    }
  };

  const openEdit = (type, item) => {
    console.log('✏️ Opening edit for:', type, item);
    if (type === 'table') {
      setManageForm({
        id: item.id,
        number: item.number,
        name: item.name || '',
        capacity: item.capacity || 4,
        status: item.status
      });
      setManageModal('table');
    } else {
      setManageForm({
        id: item.id,
        number: item.number,
        name: item.name || '',
        type: item.type || 'standard',
        rate_per_night: item.rate_per_night || 0,
        status: item.status
      });
      setManageModal('room');
    }
  };

  if (loading) return <div className="loading"><div className="spinner"/><p>Loading...</p></div>;

  return (
    <div>
      <div className="page-header">
        <h2>
          <i className={`fa-solid ${view === 'tables' ? 'fa-table-cells' : 'fa-hotel'}`} style={{marginRight:8,color:'#F59E0B'}} />
          {view === 'tables' ? 'Restaurant Tables' : 'Guest Rooms'}
        </h2>
        <div style={{display:'flex',gap:6}}>
          {view === 'tables' && (
            <button 
              className={`btn btn-sm ${mergeMode ? 'btn-primary' : 'btn-outline'}`} 
              onClick={() => mergeMode ? cancelMerge() : setMergeMode(true)}
              style={{ background: mergeMode ? '#8B5CF6' : undefined, borderColor: '#8B5CF6', color: mergeMode ? 'white' : '#8B5CF6' }}
            >
              <i className="fa-solid fa-layer-group" /> {mergeMode ? 'Exit Merge Mode' : 'Merge Bills'}
            </button>
          )}
          <button className={`btn btn-sm ${view==='tables'?'btn-secondary':'btn-outline'}`} onClick={() => { setView('tables'); cancelMerge(); }}>
            <i className="fa-solid fa-table" /> Tables
          </button>
          <button className={`btn btn-sm ${view==='rooms'?'btn-secondary':'btn-outline'}`} onClick={() => { setView('rooms'); cancelMerge(); }}>
            <i className="fa-solid fa-bed" /> Rooms
          </button>
          <button className="btn btn-sm btn-outline" onClick={forceRefresh}>
            <i className="fa-solid fa-rotate" /> Refresh
          </button>
        </div>
      </div>

      {view === 'tables' ? (
        <>
          <div style={{display:'flex',gap:8,marginBottom:16,flexWrap:'wrap'}}>
            {['all','free','occupied','billing'].map(f => (
              <button key={f} className={`cat-tab ${filter===f?'active':''}`} onClick={() => setFilter(f)}>
                {f === 'all' ? 'All' : f.charAt(0).toUpperCase()+f.slice(1)}
                <span style={{background: filter===f?'rgba(0,0,0,0.15)':'#E7E5E4', borderRadius:10, padding:'1px 7px', fontSize:11, fontWeight:700}}>{counts[f]}</span>
              </button>
            ))}
          </div>

          <div className="tables-grid">
            {filteredTables.map(table => (
              <div 
                key={table.id} 
                className={`table-card ${table.status}`} 
                onClick={() => { 
                  if (mergeMode) { 
                    toggleMergeSelect(table); 
                  } else { 
                    onSelectTable(table); 
                  } 
                }} 
                style={{ 
                  cursor: 'pointer', 
                  border: mergeMode && selectedTables.find(t => t.id === table.id) ? '3px solid #8B5CF6' : undefined,
                  opacity: mergeMode && table.status !== 'occupied' && table.status !== 'billing' ? 0.4 : 1,
                  position: 'relative' 
                }}
              >
                {mergeMode && selectedTables.find(t => t.id === table.id) && (
                  <div style={{ position: 'absolute', top: -10, right: -10, background: '#8B5CF6', color: 'white', borderRadius: '50%', width: '24px', height: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 'bold', zIndex: 10 }}>
                    {selectedTables.findIndex(t => t.id === table.id) + 1}
                  </div>
                )}
                <i className={`fa-solid ${STATUS_MAP[table.status]?.icon}`} style={{color: STATUS_MAP[table.status]?.color, fontSize:14, marginBottom:4}} />
                <div className="table-number">{table.number}</div>
                {table.name && <div style={{fontSize:10, color:'#78716C'}}>{table.name}</div>}
                <div className="table-status" style={{color: STATUS_MAP[table.status]?.color}}>{STATUS_MAP[table.status]?.label}</div>
                <div className="table-info"><i className="fa-solid fa-user" /> <strong style={{color: '#D97706', fontSize: 14}}>{table.capacity || 4}</strong> seats</div>
                {!mergeMode && (user?.role === 'admin' || user?.role === 'management') && (
                  <div style={{ position: 'absolute', bottom: 8, right: 8, display: 'flex', gap: 4 }}>
                    <button className="btn btn-sm btn-outline" style={{ padding: '2px 6px', fontSize: 10, background: 'white' }} onClick={(e) => { e.stopPropagation(); openEdit('table', table); }}>
                      <i className="fa-solid fa-pen" style={{ fontSize: 10 }} />
                    </button>
                    <button className="btn btn-sm btn-danger" style={{ padding: '2px 6px', fontSize: 10 }} onClick={(e) => { e.stopPropagation(); deleteTable(table.id, table.number); }} disabled={deleteLoading}>
                      <i className="fa-solid fa-trash" style={{ fontSize: 10 }} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Merge Preview Modal */}
          {mergePreview && (
            <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setMergePreview(null)}>
              <div className="modal" style={{ maxWidth: 500 }}>
                <div className="modal-header">
                  <span className="modal-title">
                    <i className="fa-solid fa-layer-group" style={{ marginRight: 8, color: '#8B5CF6' }} />
                    Merge Preview
                  </span>
                  <button className="modal-close" onClick={() => setMergePreview(null)}><i className="fa-solid fa-xmark" /></button>
                </div>
                <div className="modal-body">
                  <p><strong>Tables to merge:</strong> {mergePreview.tables?.map(t => t.number).join(', ')}</p>
                  <p><strong>Total items:</strong> {mergePreview.items?.length}</p>
                  <p><strong>Total amount:</strong> {fmt(mergePreview.total)}</p>
                  <div style={{ maxHeight: 200, overflowY: 'auto', marginTop: 12 }}>
                    {mergePreview.items?.map((item, i) => (
                      <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid #E7E5E4' }}>
                        <span>{item.quantity}× {item.name}</span>
                        <span style={{ fontWeight: 700 }}>{fmt(item.total)}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="modal-footer">
                  <button className="btn btn-outline" onClick={() => setMergePreview(null)}>Cancel</button>
                  <button className="btn btn-primary" onClick={confirmMerge} disabled={merging} style={{ background: '#8B5CF6' }}>
                    {merging ? 'Merging...' : 'Confirm Merge'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {mergeMode && selectedTables.length >= 2 && (
            <div style={{ position: 'fixed', bottom: 20, right: 20, zIndex: 100 }}>
              <button className="btn btn-primary" onClick={previewMerge} style={{ background: '#8B5CF6', padding: '12px 24px', fontSize: 14, boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
                <i className="fa-solid fa-layer-group" /> Merge {selectedTables.length} Tables
              </button>
            </div>
          )}

          {(user?.role === 'admin' || user?.role === 'management') && !mergeMode && (
            <button className="btn btn-sm btn-primary" style={{marginTop:16}} onClick={() => { setManageForm({ number: '', name: '', capacity: 4 }); setManageModal('table'); }}>
              <i className="fa-solid fa-plus" /> Add Table
            </button>
          )}

          <div style={{display:'flex',gap:16,marginTop:16,flexWrap:'wrap'}}>
            {Object.entries(STATUS_MAP).map(([k,v]) => (
              <div key={k} style={{display:'flex',alignItems:'center',gap:6,fontSize:12}}>
                <i className={`fa-solid ${v.icon}`} style={{color:v.color}} />
                <span style={{color:'#78716C'}}>{v.label}: {counts[k]||0}</span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <div style={{display:'flex',gap:8,marginBottom:16,flexWrap:'wrap'}}>
            {['all','available','occupied','checkout','maintenance'].map(f => (
              <button key={f} className={`cat-tab ${filter===f?'active':''}`} onClick={() => setFilter(f)}>
                {f === 'all' ? 'All' : f.charAt(0).toUpperCase()+f.slice(1)}
                <span style={{background: filter===f?'rgba(0,0,0,0.15)':'#E7E5E4', borderRadius:10, padding:'1px 7px', fontSize:11, fontWeight:700}}>{roomCounts[f]}</span>
              </button>
            ))}
          </div>

          <div className="rooms-grid" style={{display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(240px, 1fr))', gap:12}}>
            {rooms.filter(r => filter === 'all' || r.status === filter).map(room => (
              <div key={room.id} className={`room-card ${room.status}`} style={{ border: `2px solid ${ROOM_STATUS_MAP[room.status]?.color || '#E7E5E4'}`, borderRadius: 12, padding: 16, transition: 'all 0.15s', background: ROOM_STATUS_MAP[room.status]?.bg || 'white', position: 'relative' }}>
                <div style={{display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:8}}>
                  <i className={`fa-solid ${ROOM_STATUS_MAP[room.status]?.icon}`} style={{color: ROOM_STATUS_MAP[room.status]?.color, fontSize:18}} />
                  <div style={{display:'flex', gap:4}}>
                    {(user?.role === 'admin' || user?.role === 'management') && (
                      <>
                        <button className="btn btn-sm btn-outline" style={{padding:'2px 6px', fontSize:10}} onClick={(e) => { e.stopPropagation(); openEdit('room', room); }}>
                          <i className="fa-solid fa-pen" style={{fontSize:10}} />
                        </button>
                        <button className="btn btn-sm btn-danger" style={{padding:'2px 6px', fontSize:10}} onClick={(e) => { e.stopPropagation(); deleteRoom(room.id, room.number); }} disabled={deleteLoading}>
                          <i className="fa-solid fa-trash" style={{fontSize:10}} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <div style={{fontFamily:'Poppins', fontSize:22, fontWeight:800}}>{room.number}</div>
                {room.name && <div style={{fontSize:12, color:'#78716C', marginTop:2}}>{room.name}</div>}
                <div style={{fontSize:11, fontWeight:600, textTransform:'uppercase', letterSpacing:'0.5px', marginTop:4, color: ROOM_STATUS_MAP[room.status]?.color}}>{ROOM_STATUS_MAP[room.status]?.label}</div>
                <div style={{fontSize:12, fontWeight:700, color:'#D97706', marginTop:6}}>{fmt(room.rate_per_night || 0)}/night</div>
                {room.status === 'occupied' && room.guest_name && (
                  <div style={{marginTop:10, paddingTop:8, borderTop:'1px solid #F5F5F4'}}>
                    <div style={{fontSize:11, color:'#78716C'}}><i className="fa-solid fa-user" style={{marginRight:4}} /> {room.guest_name}</div>
                  </div>
                )}
                <div style={{marginTop:12, display:'flex', gap:6}}>
                  {room.status === 'available' && (
                    <button className="btn btn-sm btn-primary" style={{flex:1}} onClick={(e) => { e.stopPropagation(); openCheckIn(room); }}>
                      <i className="fa-solid fa-sign-in-alt" /> Check In
                    </button>
                  )}
                  {room.status === 'occupied' && (
                    <button className="btn btn-sm btn-success" style={{flex:1}} onClick={(e) => { e.stopPropagation(); setCheckoutConfirm(room); }}>
                      <i className="fa-solid fa-sign-out-alt" /> Check Out
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* ADD ROOM BUTTON */}
          {(user?.role === 'admin' || user?.role === 'management') && (
            <button 
              className="btn btn-sm btn-primary" 
              style={{marginTop:16}} 
              onClick={() => { 
                setManageForm({ number: '', name: '', type: 'standard', rate_per_night: 0 }); 
                setManageModal('room'); 
              }}
            >
              <i className="fa-solid fa-plus" /> Add Room
            </button>
          )}
        </>
      )}

      {/* Edit Modal */}
      {manageModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setManageModal(null)}>
          <div className="modal" style={{ maxWidth: 450 }}>
            <div className="modal-header">
              <span className="modal-title">
                <i className={`fa-solid ${manageModal === 'table' ? 'fa-table' : 'fa-bed'}`} style={{marginRight:8, color:'#F59E0B'}} />
                {manageForm.id ? 'Edit' : 'Add New'} {manageModal === 'table' ? 'Table' : 'Room'}
              </span>
              <button className="modal-close" onClick={() => setManageModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">{manageModal === 'table' ? 'Table Number' : 'Room Number'} *</label>
                <input className="form-input" value={manageForm.number} onChange={e => setManageForm({ ...manageForm, number: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Name (optional)</label>
                <input className="form-input" value={manageForm.name || ''} onChange={e => setManageForm({ ...manageForm, name: e.target.value })} />
              </div>
              {manageModal === 'table' && (
                <>
                  <div className="form-group">
                    <label className="form-label">Capacity (seats)</label>
                    <input type="number" className="form-input" value={manageForm.capacity} onChange={e => setManageForm({ ...manageForm, capacity: parseInt(e.target.value) || 4 })} min="1" max="20" />
                    <small style={{color: '#78716C', fontSize: 11}}>Current capacity: {manageForm.capacity} seats</small>
                  </div>
                  {manageForm.id && (
                    <div className="form-group">
                      <label className="form-label">Status</label>
                      <select className="form-select" value={manageForm.status} onChange={e => setManageForm({ ...manageForm, status: e.target.value })}>
                        <option value="free">Free</option>
                        <option value="occupied">Occupied</option>
                        <option value="billing">Billing</option>
                      </select>
                    </div>
                  )}
                </>
              )}
              {manageModal === 'room' && (
                <>
                  <div className="form-group">
                    <label className="form-label">Room Type</label>
                    <select className="form-select" value={manageForm.type} onChange={e => setManageForm({ ...manageForm, type: e.target.value })}>
                      <option value="standard">Standard</option>
                      <option value="deluxe">Deluxe</option>
                      <option value="suite">Suite</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Rate per Night (KES)</label>
                    <input type="number" className="form-input" value={manageForm.rate_per_night} onChange={e => setManageForm({ ...manageForm, rate_per_night: parseInt(e.target.value) || 0 })} />
                  </div>
                  {manageForm.id && (
                    <div className="form-group">
                      <label className="form-label">Status</label>
                      <select className="form-select" value={manageForm.status} onChange={e => setManageForm({ ...manageForm, status: e.target.value })}>
                        <option value="available">Available</option>
                        <option value="occupied">Occupied</option>
                        <option value="maintenance">Maintenance</option>
                      </select>
                    </div>
                  )}
                </>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-outline" onClick={() => setManageModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={manageForm.id ? handleEdit : handleAdd}>
                <i className="fa-solid fa-check" /> {manageForm.id ? 'Save Changes' : 'Add'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Check-In Modal */}
      {checkInModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setCheckInModal(null)}>
          <div className="modal" style={{ maxWidth: 600 }}>
            <div className="modal-header">
              <span className="modal-title"><i className="fa-solid fa-sign-in-alt" style={{marginRight:8, color:'#F59E0B'}} />Check In - Room {checkInModal.number}</span>
              <button className="modal-close" onClick={() => setCheckInModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Guest Name *</label>
                <input className="form-input" value={checkInForm.guest_name} onChange={e => setCheckInForm({...checkInForm, guest_name: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Phone Number</label>
                <input className="form-input" value={checkInForm.guest_phone} onChange={e => setCheckInForm({...checkInForm, guest_phone: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">ID / Passport Number *</label>
                <input className="form-input" value={checkInForm.guest_id_number} onChange={e => setCheckInForm({...checkInForm, guest_id_number: e.target.value})} placeholder="Required for check-in" />
              </div>
              <div className="form-group">
                <label className="form-label">Check In Date</label>
                <input type="datetime-local" className="form-input" value={checkInForm.check_in} onChange={e => setCheckInForm({...checkInForm, check_in: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Check Out Date</label>
                <input type="datetime-local" className="form-input" value={checkInForm.check_out} onChange={e => setCheckInForm({...checkInForm, check_out: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Deposit Paid (KES)</label>
                <input type="number" className="form-input" value={checkInForm.deposit_paid} onChange={e => setCheckInForm({...checkInForm, deposit_paid: parseInt(e.target.value) || 0})} />
              </div>
              <div className="form-group">
                <label className="form-label">Notes</label>
                <textarea className="form-textarea" rows={2} value={checkInForm.notes} onChange={e => setCheckInForm({...checkInForm, notes: e.target.value})} />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-outline" onClick={() => setCheckInModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleCheckIn}>Confirm Check In</button>
            </div>
          </div>
        </div>
      )}

      {/* Checkout Modal */}
      {checkoutConfirm && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setCheckoutConfirm(null)}>
          <div className="modal" style={{maxWidth:400}}>
            <div className="modal-header">
              <span className="modal-title">Check Out - Room {checkoutConfirm.number}</span>
              <button className="modal-close" onClick={() => setCheckoutConfirm(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="modal-body">
              <p>Confirm check out for <strong>{checkoutConfirm.guest_name || 'Guest'}</strong>?</p>
              <p>A bill will be generated with room charges.</p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-outline" onClick={() => setCheckoutConfirm(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={() => handleCheckOut(checkoutConfirm)}>Confirm Check Out</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}