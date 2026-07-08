// backend/controllers/ordersController.js - Complete fixed version

const { query, run } = require('../models/database');

// ==================== BASIC ORDER FUNCTIONS ====================

const getOrders = async (req, res) => {
  try {
    const orders = await query(`
      SELECT o.*, rt.number as table_number, u.name as waiter_name 
      FROM orders o 
      LEFT JOIN restaurant_tables rt ON rt.id = o.table_id 
      LEFT JOIN users u ON u.id = o.waiter_id 
      WHERE o.status NOT IN ('paid','cancelled') 
      ORDER BY o.created_at DESC
    `);
    res.json(orders);
  } catch(err) { 
    res.status(500).json({ error: err.message }); 
  }
};

const getOrderByTable = async (req, res) => {
  try {
    const { tableId } = req.params;
    
    const orders = await query(`
      SELECT o.*, rt.number as table_number 
      FROM orders o 
      LEFT JOIN restaurant_tables rt ON rt.id = o.table_id 
      WHERE o.table_id = ? AND o.status IN ('active', 'sent') 
      ORDER BY o.created_at DESC 
      LIMIT 1
    `, [tableId]);
    
    if (!orders.length) {
      return res.status(200).json(null);
    }
    
    const items = await query(`
      SELECT oi.*, mi.name as item_name, mi.image_emoji 
      FROM order_items oi 
      JOIN menu_items mi ON mi.id = oi.menu_item_id 
      WHERE oi.order_id = ?
    `, [orders[0].id]);
    
    res.json({ ...orders[0], items });
  } catch(err) { 
    console.error('getOrderByTable error:', err);
    res.status(500).json({ error: err.message }); 
  }
};

const createOrder = async (req, res) => {
  try {
    const { table_id, waiter_id, items, notes, order_type = 'dine_in' } = req.body;
    const { lastId } = await run(
      "INSERT INTO orders (table_id, waiter_id, notes, order_type, status) VALUES (?,?,?,?,'active')",
      [table_id, waiter_id, notes || null, order_type]
    );
    
    for (const item of items) {
      await run(
        "INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price, notes) VALUES (?,?,?,?,?)",
        [lastId, item.menu_item_id, item.quantity, item.unit_price, item.notes || null]
      );
    }
    
    if (table_id) {
      await run("UPDATE restaurant_tables SET status='occupied' WHERE id=?", [table_id]);
    }
    
    const order = await query("SELECT * FROM orders WHERE id=?", [lastId]);
    if (req.io) req.io.emit('order:created', order[0]);
    res.json(order[0]);
  } catch(err) { 
    res.status(500).json({ error: err.message }); 
  }
};

const updateOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { items } = req.body;
    
    if (items?.length) {
      for (const item of items) {
        if (item.orderItemId) {
          await run("UPDATE order_items SET quantity=?, notes=? WHERE id=?", 
            [item.quantity, item.notes || null, item.orderItemId]);
        } else {
          await run("INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price, notes) VALUES (?,?,?,?,?)",
            [id, item.menu_item_id, item.quantity, item.unit_price, item.notes || null]);
        }
      }
    }
    
    res.json({ success: true });
  } catch(err) { 
    res.status(500).json({ error: err.message }); 
  }
};

const sendToKitchen = async (req, res) => {
  try {
    const { id } = req.params;
    await run("UPDATE orders SET status='sent' WHERE id=?", [id]);
    await run("UPDATE order_items SET sent_at=datetime('now', '+3 hours') WHERE order_id=? AND sent_at IS NULL", [id]);
    
    const order = await query(`
      SELECT o.*, rt.number as table_number, u.name as waiter_name 
      FROM orders o 
      LEFT JOIN restaurant_tables rt ON rt.id = o.table_id 
      LEFT JOIN users u ON u.id = o.waiter_id 
      WHERE o.id=?
    `, [id]);
    
    const items = await query(`
      SELECT oi.*, mi.name as item_name 
      FROM order_items oi 
      JOIN menu_items mi ON mi.id = oi.menu_item_id 
      WHERE oi.order_id=?
    `, [id]);
    
    if (req.io) req.io.emit('order:sent', { ...order[0], items });
    res.json({ success: true });
  } catch(err) { 
    res.status(500).json({ error: err.message }); 
  }
};

const updateKitchenStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { item_id, status } = req.body;
    
    if (item_id) {
      await run("UPDATE order_items SET kitchen_status=? WHERE id=? AND order_id=?", 
        [status, item_id, id]);
    } else {
      await run("UPDATE order_items SET kitchen_status=? WHERE order_id=?", 
        [status, id]);
    }
    
    if (req.io) req.io.emit('kitchen:updated', { order_id: id, item_id, status });
    res.json({ success: true });
  } catch(err) { 
    res.status(500).json({ error: err.message }); 
  }
};

const getKitchenOrders = async (req, res) => {
  try {
    const items = await query(`
      SELECT oi.id as item_id, oi.order_id, oi.menu_item_id, oi.quantity, oi.notes, 
             oi.kitchen_status, oi.sent_at,
             mi.name as item_name, mi.image_emoji,
             rt.number as table_number, u.name as waiter_name, o.created_at,
             mc.name as category_name, mc.department
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      JOIN menu_items mi ON mi.id = oi.menu_item_id
      LEFT JOIN menu_categories mc ON mc.id = mi.category_id
      LEFT JOIN restaurant_tables rt ON rt.id = o.table_id
      LEFT JOIN users u ON u.id = o.waiter_id
      WHERE o.status IN ('sent', 'active') 
        AND oi.sent_at IS NOT NULL
      ORDER BY oi.sent_at ASC
    `);
    res.json(items);
  } catch(err) { 
    res.status(500).json({ error: err.message }); 
  }
};

// ==================== ORDER DETAILS ====================

const getOrderDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;
    const role = req.user?.role;

    const orders = await query(`
      SELECT o.*, rt.number as table_number, u.name as waiter_name,
             b.total as bill_total, b.payment_method, b.paid_at, b.discount
        FROM orders o
        LEFT JOIN restaurant_tables rt ON rt.id = o.table_id
        LEFT JOIN users u ON u.id = o.waiter_id
        LEFT JOIN bills b ON b.order_id = o.id
       WHERE o.id = ?
    `, [id]);

    if (!orders.length) return res.status(404).json({ error: 'Order not found' });

    if ((role === 'waiter' || role === 'bar_attendant') && orders[0].waiter_id !== userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const items = await query(`
      SELECT oi.*, mi.name as item_name, mi.image_emoji
      FROM order_items oi
      JOIN menu_items mi ON mi.id = oi.menu_item_id
      WHERE oi.order_id = ?
    `, [id]);

    res.json({ ...orders[0], items });
  } catch(err) { 
    res.status(500).json({ error: err.message }); 
  }
};

// ==================== ORDER HISTORY ====================

const getMyOrderHistory = async (req, res) => {
  try {
    const userId = req.user?.id;
    const role = req.user?.role;
    const { from, to, page = 1, limit = 50 } = req.query;
    
    const fromDate = from || new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
    const toDate = to || new Date().toISOString().split('T')[0];

    let whereClause = `date(o.created_at) BETWEEN ? AND ? AND o.status = 'paid'`;
    const params = [fromDate, toDate];

    if (role === 'waiter' || role === 'bar_attendant') {
      whereClause += ` AND o.waiter_id = ?`;
      params.push(userId);
    }

    const offset = (Number(page) - 1) * Number(limit);
    
    const orders = await query(`
      SELECT o.id, o.table_id, o.waiter_id, o.status, o.order_type, o.notes, 
             o.created_at, o.updated_at,
             rt.number as table_number,
             u.name as waiter_name,
             b.total as bill_total,
             b.payment_method,
             b.paid_at,
             COALESCE(SUM(oi.quantity * oi.unit_price), 0) as total_amount,
             COUNT(DISTINCT oi.id) as item_count
        FROM orders o
        LEFT JOIN restaurant_tables rt ON rt.id = o.table_id
        LEFT JOIN users u ON u.id = o.waiter_id
        LEFT JOIN order_items oi ON oi.order_id = o.id
        LEFT JOIN bills b ON b.order_id = o.id AND b.status = 'paid'
       WHERE ${whereClause}
       GROUP BY o.id
       ORDER BY o.created_at DESC
       LIMIT ? OFFSET ?
    `, [...params, Number(limit), offset]);

    for (const order of orders) {
      order.items = await query(`
        SELECT oi.*, mi.name as item_name, mi.image_emoji
        FROM order_items oi
        JOIN menu_items mi ON mi.id = oi.menu_item_id
        WHERE oi.order_id = ?
      `, [order.id]);
    }

    const totalResult = await query(`
      SELECT COUNT(DISTINCT o.id) as cnt 
      FROM orders o 
      WHERE ${whereClause}
    `, params);

    res.json({ 
      orders, 
      total: totalResult[0]?.cnt || 0, 
      page: Number(page), 
      limit: Number(limit), 
      from: fromDate, 
      to: toDate 
    });
  } catch(err) { 
    console.error('Order history error:', err);
    res.status(500).json({ error: err.message }); 
  }
};

// ==================== GENERAL ORDER HISTORY (No updated_at) ====================

const getOrderHistory = async (req, res) => {
  try {
    const { from, to, status, limit = 200 } = req.query;
    const fromDate = from || new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
    const toDate = to || new Date().toISOString().split('T')[0];
    
    let whereClause = `date(o.created_at) BETWEEN ? AND ?`;
    const params = [fromDate, toDate];
    
    if (status && status !== 'all') {
      whereClause += ` AND o.status = ?`;
      params.push(status);
    }
    
    const orders = await query(`
      SELECT o.*, 
             rt.number as table_number, 
             u.name as waiter_name,
             COUNT(DISTINCT oi.id) as item_count,
             COALESCE(SUM(oi.quantity * oi.unit_price), 0) as calculated_total
      FROM orders o
      LEFT JOIN restaurant_tables rt ON rt.id = o.table_id
      LEFT JOIN users u ON u.id = o.waiter_id
      LEFT JOIN order_items oi ON oi.order_id = o.id
      WHERE ${whereClause}
      GROUP BY o.id
      ORDER BY o.created_at DESC
      LIMIT ?
    `, [...params, parseInt(limit)]);
    
    for (const order of orders) {
      order.items = await query(`
        SELECT oi.*, mi.name as item_name, mi.image_emoji,
               oi.kitchen_status, oi.sent_at
        FROM order_items oi
        JOIN menu_items mi ON mi.id = oi.menu_item_id
        WHERE oi.order_id = ?
        ORDER BY oi.id DESC
      `, [order.id]);
    }
    
    res.json({ 
      orders, 
      from: fromDate, 
      to: toDate,
      total_orders: orders.length
    });
  } catch(err) {
    console.error('Order history error:', err);
    res.status(500).json({ error: err.message });
  }
};

// ==================== KITCHEN ORDER HISTORY ====================

const getKitchenOrderHistory = async (req, res) => {
  try {
    const { from, to, status, limit = 500 } = req.query;
    
    const fromDate = from || new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
    const toDate = to || new Date().toISOString().split('T')[0];
    
    let whereClause = `date(o.created_at) BETWEEN ? AND ? AND oi.sent_at IS NOT NULL`;
    const params = [fromDate, toDate];
    
    if (status && status !== 'all') {
      whereClause += ` AND oi.kitchen_status = ?`;
      params.push(status);
    }
    
    const kitchenOrders = await query(`
      SELECT oi.id as item_id, oi.order_id, oi.menu_item_id, oi.quantity, 
             oi.notes, oi.kitchen_status, oi.sent_at,
             mi.name as item_name,
             rt.number as table_number, 
             u.name as waiter_name,
             o.created_at as order_created_at
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      JOIN menu_items mi ON mi.id = oi.menu_item_id
      LEFT JOIN restaurant_tables rt ON rt.id = o.table_id
      LEFT JOIN users u ON u.id = o.waiter_id
      WHERE ${whereClause}
      ORDER BY oi.sent_at DESC
      LIMIT ?
    `, [...params, parseInt(limit)]);
    
    const ordersMap = new Map();
    for (const item of kitchenOrders) {
      if (!ordersMap.has(item.order_id)) {
        ordersMap.set(item.order_id, {
          order_id: item.order_id,
          table_number: item.table_number,
          waiter_name: item.waiter_name,
          created_at: item.order_created_at,
          items: []
        });
      }
      ordersMap.get(item.order_id).items.push(item);
    }
    
    const groupedOrders = Array.from(ordersMap.values())
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    
    const stats = {
      total_items: kitchenOrders.length,
      total_orders: groupedOrders.length,
      pending_count: kitchenOrders.filter(i => i.kitchen_status === 'pending').length,
      preparing_count: kitchenOrders.filter(i => i.kitchen_status === 'preparing').length,
      done_count: kitchenOrders.filter(i => i.kitchen_status === 'done').length
    };
    
    res.json({ 
      orders: groupedOrders, 
      stats,
      from: fromDate, 
      to: toDate 
    });
  } catch(err) {
    console.error('Kitchen order history error:', err);
    res.status(500).json({ error: err.message });
  }
};

// ==================== GET ORDER BY ID ====================

const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const orders = await query(`
      SELECT o.*, rt.number as table_number, u.name as waiter_name
      FROM orders o
      LEFT JOIN restaurant_tables rt ON rt.id = o.table_id
      LEFT JOIN users u ON u.id = o.waiter_id
      WHERE o.id = ?
    `, [id]);
    
    if (!orders.length) {
      return res.status(404).json({ error: 'Order not found' });
    }
    
    const order = orders[0];
    
    order.items = await query(`
      SELECT oi.*, mi.name as item_name, mi.image_emoji,
             oi.kitchen_status, oi.sent_at
      FROM order_items oi
      JOIN menu_items mi ON mi.id = oi.menu_item_id
      WHERE oi.order_id = ?
      ORDER BY oi.id DESC
    `, [id]);
    
    res.json(order);
  } catch(err) {
    console.error('Get order by ID error:', err);
    res.status(500).json({ error: err.message });
  }
};

// ==================== ACTIVE ORDERS SUMMARY ====================

const getActiveOrdersSummary = async (req, res) => {
  try {
    const statusCounts = await query(`
      SELECT status, COUNT(*) as count 
      FROM orders 
      WHERE status NOT IN ('paid', 'cancelled')
      GROUP BY status
    `);
    
    const pendingKitchen = await query(`
      SELECT COUNT(*) as count 
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE o.status IN ('sent', 'active') 
        AND oi.sent_at IS NOT NULL 
        AND oi.kitchen_status = 'pending'
    `);
    
    const ordersByTable = await query(`
      SELECT o.id, o.table_id, rt.number as table_number, o.status, o.created_at,
             COUNT(oi.id) as item_count,
             SUM(CASE WHEN oi.kitchen_status = 'pending' THEN 1 ELSE 0 END) as pending_items,
             SUM(CASE WHEN oi.kitchen_status = 'preparing' THEN 1 ELSE 0 END) as preparing_items,
             SUM(CASE WHEN oi.kitchen_status = 'done' THEN 1 ELSE 0 END) as done_items
      FROM orders o
      LEFT JOIN restaurant_tables rt ON rt.id = o.table_id
      LEFT JOIN order_items oi ON oi.order_id = o.id
      WHERE o.status NOT IN ('paid', 'cancelled')
      GROUP BY o.id
      ORDER BY o.created_at ASC
    `);
    
    res.json({
      status_counts: statusCounts,
      pending_kitchen_items: pendingKitchen[0]?.count || 0,
      orders_by_table: ordersByTable,
      total_active_orders: ordersByTable.length
    });
  } catch(err) {
    console.error('Active orders summary error:', err);
    res.status(500).json({ error: err.message });
  }
};

// ==================== EXPORT ALL FUNCTIONS ====================

module.exports = { 
  getOrders, 
  getMyOrderHistory,
  getOrderDetails,
  getOrderByTable, 
  createOrder, 
  updateOrder, 
  sendToKitchen, 
  updateKitchenStatus, 
  getKitchenOrders,
  getOrderHistory,
  getOrderById,
  getKitchenOrderHistory,
  getActiveOrdersSummary
};