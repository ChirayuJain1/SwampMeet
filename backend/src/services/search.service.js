const db = require('../config/db');

const enrichRowsWithImages = async (rows) => {
  if (!rows.length) return rows;

  const listingIds = rows.map((row) => row.listing_id);
  const placeholders = listingIds.map(() => '?').join(',');
  const [imageRows] = await db.execute(
    `SELECT listing_id, file_path
     FROM listing_photos
     WHERE listing_id IN (${placeholders})
     ORDER BY photo_id ASC`,
    listingIds
  );

  const imagesByListingId = imageRows.reduce((acc, row) => {
    const key = String(row.listing_id);
    if (!acc[key]) acc[key] = [];
    acc[key].push(row.file_path);
    return acc;
  }, {});

  return rows.map((row) => ({
    ...row,
    image_paths: imagesByListingId[String(row.listing_id)] || [],
  }));
};

const searchDb = async (q, category) => {
  let sql = `
    SELECT
      l.listing_id,
      l.title,
      l.description,
      l.price,
      l.listing_status,
      l.location,
      l.condition_label,
      l.created_at,
      c.category_name,
      ct.course_label,
      u.user_id        AS seller_id,
      u.email_address  AS seller_email,
      u.display_name   AS seller_name,
      lp.file_path
    FROM listings l
    JOIN categories c ON l.category_id = c.category_id
    LEFT JOIN course_tags ct ON l.course_tag_id = ct.course_tag_id
    JOIN users u ON l.seller_id = u.user_id
    LEFT JOIN listing_photos lp
      ON lp.photo_id = (
        SELECT MIN(lp2.photo_id)
        FROM listing_photos lp2
        WHERE lp2.listing_id = l.listing_id
      )
    WHERE l.listing_status = 'approved'
  `;

  const params = [];

  if (q && q.trim() !== '') {
    const keyword = `%${q.trim()}%`;
    const courseKeyword = `%${q.trim().toLowerCase().replace(/ /g, '')}%`;
    sql += `
      AND (
        l.title LIKE ?
        OR l.description LIKE ?
        OR REPLACE(LOWER(ct.course_label), ' ', '') LIKE ?
        OR c.category_name LIKE ?
      )
    `;
    params.push(keyword, keyword, courseKeyword, keyword);
  }

  if (category && category.trim() !== '') {
    sql += ` AND c.category_name = ?`;
    params.push(category.trim());
  }

  if (q && q.trim() !== '') {
    const keyword = `%${q.trim()}%`;
    const courseKeyword = `%${q.trim().toLowerCase().replace(/ /g, '')}%`;
    sql += `
      ORDER BY
        CASE
          WHEN l.title LIKE ? THEN 1
          WHEN l.description LIKE ? THEN 2
          WHEN REPLACE(LOWER(ct.course_label), ' ', '') LIKE ? THEN 3
          WHEN c.category_name LIKE ? THEN 4
          ELSE 5
        END,
        l.listing_id DESC
    `;
    params.push(keyword, keyword, courseKeyword, keyword);
  } else {
    sql += ` ORDER BY l.listing_id DESC`;
  }

  const [rows] = await db.execute(sql, params);
  return rows;
};

const searchService = async (q, category) => {
  const rows = await searchDb(q, category);
  return enrichRowsWithImages(rows);
};

module.exports = searchService;