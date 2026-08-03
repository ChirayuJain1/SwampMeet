const db = require('../config/db');

const mockCategories = [
  { category_id: 1, category_name: 'Books' },
  { category_id: 2, category_name: 'Electronics' },
  { category_id: 3, category_name: 'Furniture' }
];

const getCategoriesMock = async () => {
  return mockCategories;
};

const getCategoriesDb = async () => {
  const [rows] = await db.execute(`
    SELECT
      category_id,
      category_name
    FROM categories
    ORDER BY category_name ASC
  `);

  return rows;
};

const getCategories = async () => {
  if (process.env.USE_MOCK_DATA === 'true') {
    return getCategoriesMock();
  }

  return getCategoriesDb();
};

module.exports = {
  getCategories,
};