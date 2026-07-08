const { query, run } = require('../models/database');

// Get all tables
const getTables = async (req, res) => {
  try {
    const tables = await query("SELECT * FROM restaurant_tables WHERE type='table' ORDER BY number");
    res.json(tables);
  } catch(err) { 
    console.error('Get tables error:', err);
    res.status(500).json({ error: err.message }); 
  }
};

// Get all rooms
const getRooms = async (req, res) => {
  try {
    const rooms = await query("SELECT * FROM rooms ORDER BY number");
    res.json(rooms);
  } catch(err) { 
    res.status(500).json({ error: err.message }); 
  }
};

// Create new table
const createTable = async (req, res) => {
  try {
    const { number, name, capacity, status = 'free' } = req.body;
    if (!number) return res.status(400).json({ error: 'Table number required' });
    
    const existing = await query("SELECT id FROM restaurant_tables WHERE number = ? AND type='table'", [number]);
    if (existing.length) {
      return res.status(409).json({ error: `Table number ${number} already exists` });
    }
    
    const { lastId } = await run(
      "INSERT INTO restaurant_tables (number, name, capacity, status, type) VALUES (?, ?, ?, ?, 'table')",
      [number, name || null, capacity || 4, status]
    );
    const table = await query("SELECT * FROM restaurant_tables WHERE id = ?", [lastId]);
    res.json(table[0]);
  } catch(err) { 
    console.error('Create table error:', err);
    res.status(500).json({ error: err.message }); 
  }
};

// UPDATE TABLE - FIXED VERSION
const updateTable = async (req, res) => {
  try {
    const { id } = req.params;
    const { number, name, capacity, status } = req.body;
    
    console.log('========================================');
    console.log('📝 UPDATE RECEIVED for table ID:', id);
    console.log('Received capacity:', capacity, 'type:', typeof capacity);
    
    // Check if table exists
    const existing = await query("SELECT * FROM restaurant_tables WHERE id = ?", [id]);
    if (!existing.length) {
      return res.status(404).json({ error: 'Table not found' });
    }
    
    console.log('Current capacity in DB:', existing[0].capacity);
    
    // Update each field individually to ensure they work
    if (number !== undefined && number !== null) {
      await run("UPDATE restaurant_tables SET number = ? WHERE id = ?", [parseInt(number), id]);
      console.log('Updated number to:', number);
    }
    
    if (name !== undefined) {
      await run("UPDATE restaurant_tables SET name = ? WHERE id = ?", [name === '' ? null : name, id]);
      console.log('Updated name to:', name);
    }
    
    if (capacity !== undefined && capacity !== null) {
      const newCapacity = parseInt(capacity);
      await run("UPDATE restaurant_tables SET capacity = ? WHERE id = ?", [newCapacity, id]);
      console.log('Updated capacity to:', newCapacity);
    }
    
    if (status !== undefined && status !== null) {
      await run("UPDATE restaurant_tables SET status = ? WHERE id = ?", [status, id]);
      console.log('Updated status to:', status);
    }
    
    // Get the updated table
    const updated = await query("SELECT * FROM restaurant_tables WHERE id = ?", [id]);
    console.log('✅ Final table data after update:', updated[0]);
    console.log('========================================');
    
    res.json(updated[0]);
  } catch(err) { 
    console.error('❌ Update error:', err);
    res.status(500).json({ error: err.message }); 
  }
};

// Delete table
const deleteTable = async (req, res) => {
  try {
    const { id } = req.params;
    await run("DELETE FROM restaurant_tables WHERE id = ? AND type='table'", [id]);
    res.json({ success: true });
  } catch(err) { 
    res.status(500).json({ error: err.message }); 
  }
};

// Create new room
const createRoom = async (req, res) => {
  try {
    const { number, name, type, rate_per_night, status = 'available' } = req.body;
    if (!number) return res.status(400).json({ error: 'Room number required' });
    
    const existing = await query("SELECT id FROM rooms WHERE number = ?", [number]);
    if (existing.length) {
      return res.status(409).json({ error: `Room number ${number} already exists` });
    }
    
    const { lastId } = await run(
      "INSERT INTO rooms (number, name, type, rate_per_night, status) VALUES (?, ?, ?, ?, ?)",
      [number, name || null, type || 'standard', rate_per_night || 0, status]
    );
    const room = await query("SELECT * FROM rooms WHERE id = ?", [lastId]);
    res.json(room[0]);
  } catch(err) { 
    res.status(500).json({ error: err.message }); 
  }
};

// Update room
const updateRoom = async (req, res) => {
  try {
    const { id } = req.params;
    const { number, name, type, rate_per_night, status } = req.body;
    
    const existing = await query("SELECT * FROM rooms WHERE id = ?", [id]);
    if (!existing.length) {
      return res.status(404).json({ error: 'Room not found' });
    }
    
    if (number !== undefined && number !== null) {
      await run("UPDATE rooms SET number = ? WHERE id = ?", [number, id]);
    }
    if (name !== undefined) {
      await run("UPDATE rooms SET name = ? WHERE id = ?", [name === '' ? null : name, id]);
    }
    if (type !== undefined) {
      await run("UPDATE rooms SET type = ? WHERE id = ?", [type, id]);
    }
    if (rate_per_night !== undefined) {
      await run("UPDATE rooms SET rate_per_night = ? WHERE id = ?", [parseFloat(rate_per_night) || 0, id]);
    }
    if (status !== undefined) {
      await run("UPDATE rooms SET status = ? WHERE id = ?", [status, id]);
    }
    
    const updated = await query("SELECT * FROM rooms WHERE id = ?", [id]);
    res.json(updated[0]);
  } catch(err) { 
    res.status(500).json({ error: err.message }); 
  }
};

// Delete room
const deleteRoom = async (req, res) => {
  try {
    const { id } = req.params;
    await run("DELETE FROM rooms WHERE id = ?", [id]);
    res.json({ success: true });
  } catch(err) { 
    res.status(500).json({ error: err.message }); 
  }
};

// Guest check-in
const checkIn = async (req, res) => {
  try {
    const { id } = req.params;
    const { guest_name, guest_phone, guest_email, guest_id_number, check_in, check_out, deposit_paid, notes } = req.body;
    
    if (!guest_name) {
      return res.status(400).json({ error: 'Guest name is required' });
    }
    if (!guest_id_number || !String(guest_id_number).trim()) {
      return res.status(400).json({ error: 'Guest ID/Passport number is required for check-in' });
    }
    
    const checkInDate = check_in || new Date().toISOString();
    const checkOutDate = check_out || new Date(Date.now() + 86400000).toISOString();
    
    await run(
      `UPDATE rooms SET 
        status='occupied', 
        guest_name=?, guest_phone=?, guest_email=?, guest_id_number=?, 
        check_in=?, check_out=?, deposit_paid=?, notes=?
      WHERE id=?`,
      [guest_name, guest_phone || null, guest_email || null, guest_id_number || null, 
       checkInDate, checkOutDate, deposit_paid || 0, notes || null, id]
    );
    
    const room = await query("SELECT * FROM rooms WHERE id=?", [id]);
    res.json(room[0]);
  } catch(err) { 
    res.status(500).json({ error: err.message }); 
  }
};

// Guest check-out
const checkOut = async (req, res) => {
  try {
    const { id } = req.params;
    const room = await query("SELECT * FROM rooms WHERE id=?", [id]);
    if (!room.length) return res.status(404).json({ error: 'Room not found' });
    
    const roomData = room[0];
    
    if (roomData.status !== 'occupied') {
      return res.status(400).json({ error: 'Room is not occupied' });
    }
    
    const checkInDate = roomData.check_in ? new Date(roomData.check_in) : new Date();
    const checkOutDate = roomData.check_out ? new Date(roomData.check_out) : new Date();
    const nights = Math.max(1, Math.ceil((checkOutDate - checkInDate) / (1000 * 3600 * 24)));
    const room_charge = (roomData.rate_per_night || 0) * nights;

    // ── VAT breakdown (room rate is VAT-inclusive, same as food/drink bills) ──
    const [settings] = await query('SELECT tax_enabled, tax_rate FROM business_settings WHERE id=1');
    const taxEnabled = !!(settings?.tax_enabled);
    const taxRate = Number(settings?.tax_rate) || 0;
    const tax_amount = taxEnabled ? Math.round(room_charge * (taxRate / (100 + taxRate)) * 100) / 100 : 0;

    // ── Automatically deduct any deposit already paid at check-in ──────────
    const depositPaid = Number(roomData.deposit_paid) || 0;
    const deposit_deducted = Math.min(depositPaid, room_charge);
    const balanceDue = Math.max(0, room_charge - deposit_deducted);
    const billStatus = balanceDue <= 0 ? 'paid' : (deposit_deducted > 0 ? 'partial' : 'pending');
    
    const billNumber = `RM-${Date.now()}-${roomData.id}`;
    
    const { lastId } = await run(
      `INSERT INTO room_bills 
        (room_id, bill_number, guest_name, guest_phone, guest_id_number, check_in, check_out, nights, room_charge, tax_amount, deposit_deducted, paid_amount, total_amount, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [roomData.id, billNumber, roomData.guest_name, roomData.guest_phone, roomData.guest_id_number,
       roomData.check_in, roomData.check_out, nights, room_charge, tax_amount, deposit_deducted, deposit_deducted, room_charge, billStatus]
    );
    
    await run(
      `UPDATE rooms SET 
        status='available', 
        guest_name=NULL, guest_phone=NULL, guest_email=NULL, guest_id_number=NULL, 
        check_in=NULL, check_out=NULL, deposit_paid=0, notes=NULL 
      WHERE id=?`,
      [id]
    );
    
    const bill = await query("SELECT * FROM room_bills WHERE id=?", [lastId]);
    res.json({ ...bill[0], balance_due: balanceDue });
  } catch(err) { 
    res.status(500).json({ error: err.message }); 
  }
};

// Room Bills functions
const getRoomBills = async (req, res) => {
  try {
    const bills = await query(`
      SELECT rb.*, r.number as room_number, r.name as room_name 
      FROM room_bills rb 
      LEFT JOIN rooms r ON r.id = rb.room_id 
      ORDER BY rb.created_at DESC
    `);
    res.json(bills);
  } catch(err) { 
    res.status(500).json({ error: err.message }); 
  }
};

const getRoomBill = async (req, res) => {
  try {
    const { id } = req.params;
    const bills = await query(`
      SELECT rb.*, r.number as room_number, r.name as room_name 
      FROM room_bills rb 
      LEFT JOIN rooms r ON r.id = rb.room_id 
      WHERE rb.id = ?
    `, [id]);
    
    if (!bills.length) return res.status(404).json({ error: 'Bill not found' });
    
    const extraCharges = await query("SELECT * FROM room_extra_charges WHERE room_bill_id = ? ORDER BY created_at DESC", [id]);
    res.json({ ...bills[0], extra_charges_list: extraCharges });
  } catch(err) { 
    res.status(500).json({ error: err.message }); 
  }
};

// Full history of room stays — every completed bill (checked-out guest),
// regardless of payment status, plus past reservation outcomes (cancelled /
// no-show) for a complete picture of room activity over time.
const getRoomHistory = async (req, res) => {
  try {
    const { from, to, room_id, search } = req.query;

    let conditions = ['1=1'];
    const params = [];
    if (from) { conditions.push('date(rb.check_in) >= ?'); params.push(from); }
    if (to) { conditions.push('date(rb.check_out) <= ?'); params.push(to); }
    if (room_id) { conditions.push('rb.room_id = ?'); params.push(room_id); }
    if (search) {
      conditions.push('(rb.guest_name LIKE ? OR rb.guest_id_number LIKE ? OR r.number LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const stays = await query(`
      SELECT rb.*, r.number as room_number, r.name as room_name, r.type as room_type
      FROM room_bills rb
      LEFT JOIN rooms r ON r.id = rb.room_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY rb.check_out DESC, rb.created_at DESC
    `, params);

    const pastReservations = await query(`
      SELECT rv.*, r.number as room_number, r.name as room_name
      FROM room_reservations rv
      LEFT JOIN rooms r ON r.id = rv.room_id
      WHERE rv.status IN ('cancelled','no_show')
      ORDER BY rv.updated_at DESC
      LIMIT 50
    `);

    const summary = await query(`
      SELECT
        COUNT(*) as total_stays,
        COALESCE(SUM(rb.room_charge),0) as total_room_revenue,
        COALESCE(SUM(rb.extra_charges),0) as total_extra_revenue,
        COALESCE(SUM(rb.total_amount),0) as total_revenue,
        COALESCE(AVG(rb.nights),0) as avg_nights
      FROM room_bills rb
      LEFT JOIN rooms r ON r.id = rb.room_id
      WHERE ${conditions.join(' AND ')}
    `, params);

    res.json({ stays, pastReservations, summary: summary[0] || {} });
  } catch(err) {
    res.status(500).json({ error: err.message });
  }
};

const addExtraCharge = async (req, res) => {
  try {
    const { billId } = req.params;
    const { description, amount } = req.body;
    
    if (!description || !amount) return res.status(400).json({ error: 'Description and amount required' });
    
    await run(
      "INSERT INTO room_extra_charges (room_bill_id, description, amount) VALUES (?, ?, ?)",
      [billId, description, amount]
    );
    
    await run(
      "UPDATE room_bills SET extra_charges = COALESCE(extra_charges, 0) + ?, total_amount = room_charge + COALESCE(extra_charges, 0) + ? WHERE id = ?",
      [amount, amount, billId]
    );

    const [settings] = await query('SELECT tax_enabled, tax_rate FROM business_settings WHERE id=1');
    if (settings?.tax_enabled) {
      const taxRate = Number(settings.tax_rate) || 0;
      await run(
        "UPDATE room_bills SET tax_amount = ROUND(total_amount * (? / (100.0 + ?)), 2) WHERE id = ?",
        [taxRate, taxRate, billId]
      );
    }
    
    const bill = await query("SELECT * FROM room_bills WHERE id=?", [billId]);
    res.json(bill[0]);
  } catch(err) { 
    res.status(500).json({ error: err.message }); 
  }
};

const removeExtraCharge = async (req, res) => {
  try {
    const { chargeId } = req.params;
    const charge = await query("SELECT * FROM room_extra_charges WHERE id=?", [chargeId]);
    if (!charge.length) return res.status(404).json({ error: 'Charge not found' });
    
    await run("DELETE FROM room_extra_charges WHERE id=?", [chargeId]);
    await run(
      "UPDATE room_bills SET extra_charges = COALESCE(extra_charges, 0) - ?, total_amount = room_charge + COALESCE(extra_charges, 0) - ? WHERE id = ?",
      [charge[0].amount, charge[0].amount, charge[0].room_bill_id]
    );

    const [settings] = await query('SELECT tax_enabled, tax_rate FROM business_settings WHERE id=1');
    if (settings?.tax_enabled) {
      const taxRate = Number(settings.tax_rate) || 0;
      await run(
        "UPDATE room_bills SET tax_amount = ROUND(total_amount * (? / (100.0 + ?)), 2) WHERE id = ?",
        [taxRate, taxRate, charge[0].room_bill_id]
      );
    }
    
    res.json({ success: true });
  } catch(err) { 
    res.status(500).json({ error: err.message }); 
  }
};

const processRoomPayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { payment_method, amount_paid, cashier_id } = req.body;
    
    const bill = await query("SELECT * FROM room_bills WHERE id=?", [id]);
    if (!bill.length) return res.status(404).json({ error: 'Bill not found' });
    
    const balance = bill[0].total_amount - (bill[0].paid_amount || 0);
    if (amount_paid > balance) {
      return res.status(400).json({ error: `Amount exceeds balance of ${balance}` });
    }
    
    const newPaid = (bill[0].paid_amount || 0) + amount_paid;
    const status = newPaid >= bill[0].total_amount ? 'paid' : 'partial';
    
    await run(
      `UPDATE room_bills SET 
        paid_amount = ?, status = ?, payment_method = ?, cashier_id = ?, paid_at = datetime('now', '+3 hours')
       WHERE id = ?`,
      [newPaid, status, payment_method, cashier_id, id]
    );
    
    const updated = await query("SELECT * FROM room_bills WHERE id=?", [id]);
    res.json({ 
      success: true, 
      bill: updated[0],
      change: amount_paid - Math.min(balance, amount_paid)
    });
  } catch(err) { 
    res.status(500).json({ error: err.message }); 
  }
};

const chargeToRoom = async (req, res) => {
  try {
    const { roomId } = req.params;
    const { order_id, bill_id, amount, description } = req.body;
    
    await run(
      "INSERT INTO room_orders (room_id, order_id, bill_id, amount, description) VALUES (?, ?, ?, ?, ?)",
      [roomId, order_id, bill_id, amount, description || null]
    );
    
    if (bill_id) {
      await run(
        "INSERT INTO room_extra_charges (room_bill_id, description, amount) VALUES (?, ?, ?)",
        [bill_id, description || 'Food/Beverage charge', amount]
      );
      await run(
        "UPDATE room_bills SET extra_charges = COALESCE(extra_charges, 0) + ?, total_amount = room_charge + COALESCE(extra_charges, 0) + ? WHERE id = ?",
        [amount, amount, bill_id]
      );
    }
    
    res.json({ success: true });
  } catch(err) { 
    res.status(500).json({ error: err.message }); 
  }
};

module.exports = {
  getTables,
  getRooms,
  createTable,
  updateTable,
  deleteTable,
  createRoom,
  updateRoom,
  deleteRoom,
  checkIn,
  checkOut,
  getRoomBills,
  getRoomBill,
  getRoomHistory,
  addExtraCharge,
  removeExtraCharge,
  processRoomPayment,
  chargeToRoom
};