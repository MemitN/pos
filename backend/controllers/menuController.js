const { query, run } = require('../models/database');

// Determine if happy hour is currently active, based on the actual promotion
// configured in Settings (type='happy_hour'), using SERVER time (the backend
// process runs in Africa/Nairobi — see server.js), not the client's device clock.
async function getActiveHappyHour() {
  const [promo] = await query(`SELECT * FROM promotions WHERE type='happy_hour' AND active=1 LIMIT 1`);
  if (!promo) return null;
  if (!promo.start_time || !promo.end_time) return promo; // no time window = always on while active

  const now = new Date();
  const nowStr = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
  const inWindow = promo.start_time <= promo.end_time
    ? (nowStr >= promo.start_time && nowStr <= promo.end_time)
    : (nowStr >= promo.start_time || nowStr <= promo.end_time); // handles overnight windows e.g. 22:00-02:00
  return inWindow ? promo : null;
}

const getCategories = async (req, res) => {
  try {
    const cats = await query('SELECT * FROM menu_categories ORDER BY sort_order,name');
    res.json(cats);
  } catch(err) { res.status(500).json({ error: err.message }); }
};

const createCategory = async (req, res) => {
  try {
    const { name, icon='🍽️', department='kitchen', sort_order } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ error: 'Category name is required' });
    if (!['kitchen','bar'].includes(department)) return res.status(400).json({ error: 'Department must be kitchen or bar' });
    let order = sort_order;
    if (order === undefined || order === null || order === '') {
      const rows = await query('SELECT COALESCE(MAX(sort_order),0) as maxOrder FROM menu_categories');
      order = (rows[0]?.maxOrder || 0) + 1;
    }
    const { lastId } = await run('INSERT INTO menu_categories (name, icon, department, sort_order) VALUES (?,?,?,?)', [name.trim(), icon||'🍽️', department, order]);
    const cats = await query('SELECT * FROM menu_categories WHERE id=?', [lastId]);
    res.json(cats[0]);
  } catch(err) { res.status(500).json({ error: err.message }); }
};

const updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, icon, department, sort_order } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ error: 'Category name is required' });
    if (department && !['kitchen','bar'].includes(department)) return res.status(400).json({ error: 'Department must be kitchen or bar' });
    const existing = await query('SELECT * FROM menu_categories WHERE id=?', [id]);
    if (!existing[0]) return res.status(404).json({ error: 'Category not found' });
    await run('UPDATE menu_categories SET name=?, icon=?, department=?, sort_order=? WHERE id=?', [
      name.trim(),
      icon || existing[0].icon,
      department || existing[0].department,
      (sort_order === undefined || sort_order === null || sort_order === '') ? existing[0].sort_order : sort_order,
      id
    ]);
    const cats = await query('SELECT * FROM menu_categories WHERE id=?', [id]);
    res.json(cats[0]);
  } catch(err) { res.status(500).json({ error: err.message }); }
};

const deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const items = await query('SELECT COUNT(*) as cnt FROM menu_items WHERE category_id=? AND available=1', [id]);
    if ((items[0]?.cnt || 0) > 0) {
      return res.status(400).json({ error: `Cannot delete - ${items[0].cnt} menu item(s) still use this category. Move or remove those items first.` });
    }
    await run('DELETE FROM menu_categories WHERE id=?', [id]);
    res.json({ success: true });
  } catch(err) { res.status(500).json({ error: err.message }); }
};

const reorderCategories = async (req, res) => {
  try {
    const { order } = req.body; // array of category ids in desired order
    if (!Array.isArray(order)) return res.status(400).json({ error: 'order must be an array of category ids' });
    for (let i = 0; i < order.length; i++) {
      await run('UPDATE menu_categories SET sort_order=? WHERE id=?', [i + 1, order[i]]);
    }
    const cats = await query('SELECT * FROM menu_categories ORDER BY sort_order,name');
    res.json(cats);
  } catch(err) { res.status(500).json({ error: err.message }); }
};

const getMenuItems = async (req, res) => {
  try {
    const items = await query(`SELECT mi.*, mc.name as category_name, mc.icon as category_icon, mc.department FROM menu_items mi JOIN menu_categories mc ON mc.id = mi.category_id ORDER BY mc.sort_order, mi.name`);
    const activeHappyHour = await getActiveHappyHour();
    const enriched = items.map(item => ({
      ...item,
      effective_price: activeHappyHour && item.happy_hour_price ? item.happy_hour_price : item.price,
    }));
    res.json({ items: enriched, happy_hour_active: !!activeHappyHour, happy_hour: activeHappyHour });
  } catch(err) { res.status(500).json({ error: err.message }); }
};

const createMenuItem = async (req, res) => {
  try {
    const { category_id, name, price, happy_hour_price, description, available=1, image_url, image_emoji='🍽️', unit='serving' } = req.body;
    const { lastId } = await run('INSERT INTO menu_items (category_id, name, price, happy_hour_price, description, available, image_url, image_emoji, unit) VALUES (?,?,?,?,?,?,?,?,?)', [category_id, name, price, happy_hour_price||null, description, available, image_url||null, image_emoji, unit]);
    const items = await query('SELECT mi.*, mc.name as category_name, mc.department FROM menu_items mi JOIN menu_categories mc ON mc.id=mi.category_id WHERE mi.id=?', [lastId]);
    res.json(items[0]);
  } catch(err) { res.status(500).json({ error: err.message }); }
};

const updateMenuItem = async (req, res) => {
  try {
    const { id } = req.params;
    const { category_id, name, price, happy_hour_price, description, available, image_url, image_emoji, unit } = req.body;
    await run('UPDATE menu_items SET category_id=?, name=?, price=?, happy_hour_price=?, description=?, available=?, image_url=?, image_emoji=?, unit=? WHERE id=?', [category_id, name, price, happy_hour_price||null, description, available, image_url||null, image_emoji||'🍽️', unit||'serving', id]);
    res.json({ success: true });
  } catch(err) { res.status(500).json({ error: err.message }); }
};

const deleteMenuItem = async (req, res) => {
  try {
    await run('UPDATE menu_items SET available=0 WHERE id=?', [req.params.id]);
    res.json({ success: true });
  } catch(err) { res.status(500).json({ error: err.message }); }
};

module.exports = { getCategories, createCategory, updateCategory, deleteCategory, reorderCategories, getMenuItems, createMenuItem, updateMenuItem, deleteMenuItem };
