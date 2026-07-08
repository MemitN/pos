import React, { useState, useEffect, useCallback } from 'react';
import api from '../hooks/useApi';

const fmt = n => `KES ${Number(n || 0).toLocaleString('en-KE', { minimumFractionDigits: 0 })}`;
const fmtDate = d => d ? new Date(d).toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const fmtDateTime = d => d ? new Date(d).toLocaleString('en-KE', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

const STATUS_COLOR = { paid: '#10B981', partial: '#F59E0B', pending: '#78716C' };
const STATUS_BG    = { paid: '#F0FDF4', partial: '#FFFBEB', pending: '#FAFAF9' };

export default function RoomHistoryPage() {
  const [stays, setStays] = useState([]);
  const [pastReservations, setPastReservations] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [tab, setTab] = useState('stays'); // 'stays' | 'cancelled'
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (from) params.from = from;
      if (to) params.to = to;
      const { data } = await api.get('/room-history', { params });
      setStays(data.stays || []);
      setPastReservations(data.pastReservations || []);
      setSummary(data.summary || {});
    } catch(e) { console.error(e); }
    finally { setLoading(false); }
  }, [search, from, to]);

  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16,flexWrap:'wrap',gap:10}}>
        <div>
          <h2 style={{margin:0,fontSize:20}}>Room History</h2>
          <div style={{fontSize:12,color:'#78716C'}}>Past stays, checkouts and reservation outcomes</div>
        </div>
      </div>

      {/* Summary cards */}
      <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:14,marginBottom:18}}>
        <div className="card" style={{padding:'14px 16px'}}>
          <div style={{fontSize:11,color:'#78716C'}}>Total Stays</div>
          <div style={{fontSize:22,fontWeight:800}}>{summary.total_stays || 0}</div>
        </div>
        <div className="card" style={{padding:'14px 16px'}}>
          <div style={{fontSize:11,color:'#78716C'}}>Room Revenue</div>
          <div style={{fontSize:22,fontWeight:800,color:'#D97706'}}>{fmt(summary.total_room_revenue)}</div>
        </div>
        <div className="card" style={{padding:'14px 16px'}}>
          <div style={{fontSize:11,color:'#78716C'}}>Extra Charges</div>
          <div style={{fontSize:22,fontWeight:800,color:'#8B5CF6'}}>{fmt(summary.total_extra_revenue)}</div>
        </div>
        <div className="card" style={{padding:'14px 16px'}}>
          <div style={{fontSize:11,color:'#78716C'}}>Avg. Nights / Stay</div>
          <div style={{fontSize:22,fontWeight:800}}>{Number(summary.avg_nights || 0).toFixed(1)}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{padding:14,marginBottom:14,display:'flex',gap:10,flexWrap:'wrap',alignItems:'end'}}>
        <div style={{flex:'1 1 200px'}}>
          <label className="form-label">Search guest, ID or room</label>
          <input className="form-input" value={search} onChange={e=>setSearch(e.target.value)} placeholder="e.g. Newton , R03, ID12345" />
        </div>
        <div>
          <label className="form-label">Check-in from</label>
          <input type="date" className="form-input" value={from} onChange={e=>setFrom(e.target.value)} />
        </div>
        <div>
          <label className="form-label">Check-out to</label>
          <input type="date" className="form-input" value={to} onChange={e=>setTo(e.target.value)} />
        </div>
        {(search || from || to) && (
          <button className="btn btn-outline btn-sm" onClick={()=>{setSearch('');setFrom('');setTo('');}}>Clear</button>
        )}
      </div>

      {/* Tabs */}
      <div style={{display:'flex',gap:4,marginBottom:14,borderBottom:'2px solid #F5F5F4'}}>
        <button onClick={()=>setTab('stays')} style={{padding:'8px 20px',border:'none',background:'none',cursor:'pointer',fontWeight:600,fontSize:13,color:tab==='stays'?'#D97706':'#78716C',borderBottom:tab==='stays'?'2px solid #D97706':'2px solid transparent',marginBottom:-2}}>
          <i className="fa-solid fa-bed" style={{marginRight:6}} /> Completed Stays ({stays.length})
        </button>
        <button onClick={()=>setTab('cancelled')} style={{padding:'8px 20px',border:'none',background:'none',cursor:'pointer',fontWeight:600,fontSize:13,color:tab==='cancelled'?'#D97706':'#78716C',borderBottom:tab==='cancelled'?'2px solid #D97706':'2px solid transparent',marginBottom:-2}}>
          <i className="fa-solid fa-calendar-xmark" style={{marginRight:6}} /> Cancelled / No-Show ({pastReservations.length})
        </button>
      </div>

      {loading ? (
        <div style={{textAlign:'center',padding:40,color:'#78716C'}}>Loading...</div>
      ) : tab === 'stays' ? (
        stays.length === 0 ? (
          <div className="empty-state"><i className="fa-solid fa-bed" /><p>No completed stays found</p></div>
        ) : (
          <div className="card" style={{overflow:'hidden'}}>
            <table style={{width:'100%',borderCollapse:'collapse'}}>
              <thead>
                <tr style={{background:'#FAFAF9',borderBottom:'2px solid #E7E5E4'}}>
                  {['Guest','Room','Check-in','Check-out','Nights','Total','Status',''].map(h => (
                    <th key={h} style={{padding:'10px 12px',textAlign:'left',fontSize:11,fontWeight:700,color:'#78716C',textTransform:'uppercase'}}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stays.map(s => (
                  <tr key={s.id} style={{borderBottom:'1px solid #F5F5F4',cursor:'pointer'}} onClick={()=>setSelected(s)}
                    onMouseEnter={e=>e.currentTarget.style.background='#FAFAF9'}
                    onMouseLeave={e=>e.currentTarget.style.background='white'}>
                    <td style={{padding:'10px 12px'}}>
                      <div style={{fontWeight:700,fontSize:13}}>{s.guest_name || 'No guest'}</div>
                      <div style={{fontSize:11,color:'#78716C'}}>{s.guest_id_number || '—'}</div>
                    </td>
                    <td style={{padding:'10px 12px'}}>
                      <div style={{fontWeight:700}}>{s.room_number}</div>
                      <div style={{fontSize:11,color:'#78716C'}}>{s.room_name}</div>
                    </td>
                    <td style={{padding:'10px 12px',fontSize:12,whiteSpace:'nowrap'}}>{fmtDate(s.check_in)}</td>
                    <td style={{padding:'10px 12px',fontSize:12,whiteSpace:'nowrap'}}>{fmtDate(s.check_out)}</td>
                    <td style={{padding:'10px 12px',textAlign:'center',fontWeight:700}}>{s.nights}</td>
                    <td style={{padding:'10px 12px',fontSize:12,fontWeight:700,color:'#D97706'}}>{fmt(s.total_amount)}</td>
                    <td style={{padding:'10px 12px'}}>
                      <span style={{background:STATUS_BG[s.status],color:STATUS_COLOR[s.status],border:`1px solid ${STATUS_COLOR[s.status]}40`,borderRadius:12,padding:'2px 10px',fontSize:11,fontWeight:700,whiteSpace:'nowrap'}}>
                        {s.status}
                      </span>
                    </td>
                    <td style={{padding:'10px 12px'}}><i className="fa-solid fa-chevron-right" style={{color:'#D97706'}} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        pastReservations.length === 0 ? (
          <div className="empty-state"><i className="fa-solid fa-calendar-xmark" /><p>No cancelled or no-show reservations</p></div>
        ) : (
          <div className="card" style={{overflow:'hidden'}}>
            <table style={{width:'100%',borderCollapse:'collapse'}}>
              <thead>
                <tr style={{background:'#FAFAF9',borderBottom:'2px solid #E7E5E4'}}>
                  {['Guest','Room','Check-in','Check-out','Status','Reason'].map(h => (
                    <th key={h} style={{padding:'10px 12px',textAlign:'left',fontSize:11,fontWeight:700,color:'#78716C',textTransform:'uppercase'}}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pastReservations.map(rv => (
                  <tr key={rv.id} style={{borderBottom:'1px solid #F5F5F4'}}>
                    <td style={{padding:'10px 12px'}}>
                      <div style={{fontWeight:700,fontSize:13}}>{rv.guest_name}</div>
                      <div style={{fontSize:11,color:'#78716C'}}>{rv.guest_phone || '—'}</div>
                    </td>
                    <td style={{padding:'10px 12px'}}>
                      <div style={{fontWeight:700}}>{rv.room_number}</div>
                      <div style={{fontSize:11,color:'#78716C'}}>{rv.room_name}</div>
                    </td>
                    <td style={{padding:'10px 12px',fontSize:12,whiteSpace:'nowrap'}}>{fmtDate(rv.check_in_date)}</td>
                    <td style={{padding:'10px 12px',fontSize:12,whiteSpace:'nowrap'}}>{fmtDate(rv.check_out_date)}</td>
                    <td style={{padding:'10px 12px'}}>
                      <span style={{background: rv.status==='no_show' ? '#FFF7ED' : '#FEF2F2',color: rv.status==='no_show' ? '#F97316' : '#EF4444',borderRadius:12,padding:'2px 10px',fontSize:11,fontWeight:700,whiteSpace:'nowrap'}}>
                        {rv.status.replace('_',' ')}
                      </span>
                    </td>
                    <td style={{padding:'10px 12px',fontSize:12,color:'#78716C'}}>{rv.cancellation_reason || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* Detail modal */}
      {selected && (
        <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&setSelected(null)}>
          <div className="modal" style={{maxWidth:520}}>
            <div className="modal-header">
              <span className="modal-title"><i className="fa-solid fa-bed" style={{marginRight:8,color:'#F59E0B'}} />Stay Details — Room {selected.room_number}</span>
              <button className="modal-close" onClick={()=>setSelected(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="modal-body">
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12,fontSize:13}}>
                <div><span style={{color:'#78716C'}}>Guest:</span> <strong>{selected.guest_name || '—'}</strong></div>
                <div><span style={{color:'#78716C'}}>ID/Passport:</span> <strong>{selected.guest_id_number || '—'}</strong></div>
                <div><span style={{color:'#78716C'}}>Phone:</span> <strong>{selected.guest_phone || '—'}</strong></div>
                <div><span style={{color:'#78716C'}}>Nights:</span> <strong>{selected.nights}</strong></div>
                <div><span style={{color:'#78716C'}}>Check-in:</span> <strong>{fmtDateTime(selected.check_in)}</strong></div>
                <div><span style={{color:'#78716C'}}>Check-out:</span> <strong>{fmtDateTime(selected.check_out)}</strong></div>
              </div>
              <div className="divider" style={{margin:'14px 0',borderTop:'1px solid #F5F5F4'}} />
              <div style={{fontSize:13}}>
                <div style={{display:'flex',justifyContent:'space-between',padding:'4px 0'}}><span>Room Charge</span><strong>{fmt(selected.room_charge)}</strong></div>
                {selected.extra_charges > 0 && <div style={{display:'flex',justifyContent:'space-between',padding:'4px 0'}}><span>Extra Charges</span><strong>{fmt(selected.extra_charges)}</strong></div>}
                {selected.tax_amount > 0 && <div style={{display:'flex',justifyContent:'space-between',padding:'4px 0',color:'#78716C',fontSize:12}}><span>incl. VAT</span><span>{fmt(selected.tax_amount)}</span></div>}
                <div style={{display:'flex',justifyContent:'space-between',padding:'8px 0',borderTop:'2px solid #E7E5E4',marginTop:6,fontWeight:800}}><span>TOTAL</span><span style={{color:'#D97706'}}>{fmt(selected.total_amount)}</span></div>
                {selected.deposit_deducted > 0 && <div style={{display:'flex',justifyContent:'space-between',padding:'4px 0',color:'#10B981'}}><span>Deposit Deducted</span><span>-{fmt(selected.deposit_deducted)}</span></div>}
                <div style={{display:'flex',justifyContent:'space-between',padding:'4px 0',color:'#10B981'}}><span>Total Paid</span><span>{fmt(selected.paid_amount)}</span></div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-outline" onClick={()=>setSelected(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
