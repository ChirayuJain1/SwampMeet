const db = require('../config/db');

// Shared SQL for selecting a full listing row
const LISTING_SELECT = `
  SELECT
    l.listing_id,
    l.title,
    l.description,
    l.price,
    l.listing_status,
    l.condition_label,
    l.rejection_reasons,
    l.created_at,
    l.updated_at,
    c.category_name,
    ct.course_label,
    u.email_address  AS seller_email,
    u.display_name   AS seller_name,
    u.user_id        AS seller_id,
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
`;

const formatRow = (row) => ({
  id: String(row.listing_id),
  title: row.title,
  description: row.description,
  price: parseFloat(row.price),
  category: row.category_name,
  images: [row.file_path || null],
  sellerId: String(row.seller_id),
  sellerName: row.seller_name || row.seller_email,
  sellerEmail: row.seller_email,
  condition: row.condition_label || 'Used',
  courseCode: row.course_label || undefined,
  status: row.listing_status,
  rejectionReasons: row.rejection_reasons ? row.rejection_reasons.split(',') : [],
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const enrichListingsWithImages = async (listings) => {
  if (!listings.length) return listings;
  const listingIds = listings.map((listing) => listing.id);
  const placeholders = listingIds.map(() => '?').join(',');
  const [rows] = await db.execute(
    `SELECT listing_id, file_path
     FROM listing_photos
     WHERE listing_id IN (${placeholders})
     ORDER BY photo_id ASC`,
    listingIds
  );

  const imagesByListingId = rows.reduce((acc, row) => {
    const key = String(row.listing_id);
    if (!acc[key]) acc[key] = [];
    acc[key].push(row.file_path);
    return acc;
  }, {});

  return listings.map((listing) => ({
    ...listing,
    images: imagesByListingId[listing.id]?.length ? imagesByListingId[listing.id] : [null],
  }));
};

// Look up or create a category by name, return category_id
const resolveCategoryId = async (categoryName) => {
  const [rows] = await db.execute(
    'SELECT category_id FROM categories WHERE category_name = ?',
    [categoryName]
  );
  if (rows.length > 0) return rows[0].category_id;
  const [result] = await db.execute(
    'INSERT INTO categories (category_name) VALUES (?)',
    [categoryName]
  );
  return result.insertId;
};

// Look up or create a course tag by label, return course_tag_id
const resolveCourseTagId = async (courseLabel) => {
  if (!courseLabel || !courseLabel.trim()) return null;
  const label = courseLabel.trim();
  const [rows] = await db.execute(
    'SELECT course_tag_id FROM course_tags WHERE course_label = ?',
    [label]
  );
  if (rows.length > 0) return rows[0].course_tag_id;
  const [result] = await db.execute(
    'INSERT INTO course_tags (course_label) VALUES (?)',
    [label]
  );
  return result.insertId;
};

const getListingById = async (id) => {
  const [rows] = await db.execute(`${LISTING_SELECT} WHERE l.listing_id = ?`, [id]);
  if (!rows[0]) return null;
  const [listing] = await enrichListingsWithImages([formatRow(rows[0])]);
  return listing;
};

const getAllListings = async () => {
  const [rows] = await db.execute(`${LISTING_SELECT} ORDER BY l.listing_id DESC`);
  return enrichListingsWithImages(rows.map(formatRow));
};

const getListingsBySeller = async (sellerId) => {
  const [rows] = await db.execute(
    `${LISTING_SELECT} WHERE l.seller_id = ? ORDER BY l.created_at DESC`,
    [sellerId]
  );
  return enrichListingsWithImages(rows.map(formatRow));
};

/** Full listing rows for a user's wishlist (single query, wishlist save order). */
const getListingsForWishlistUser = async (userId) => {
  const [rows] = await db.execute(
    `${LISTING_SELECT}
     INNER JOIN wishlists w ON w.listing_id = l.listing_id AND w.user_id = ?
     ORDER BY w.date_saved DESC`,
    [userId]
  );
  return enrichListingsWithImages(rows.map(formatRow));
};

const createListing = async ({ sellerId, title, description, price, category, condition, courseCode, imageUrl, imageUrls }) => {
  const categoryId = await resolveCategoryId(category);
  const courseTagId = await resolveCourseTagId(courseCode);

  const [result] = await db.execute(
    `INSERT INTO listings
      (seller_id, category_id, course_tag_id, title, description, price, condition_label, listing_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
    [sellerId, categoryId, courseTagId, title, description, price, condition]
  );

  const listingId = result.insertId;
  const normalizedImageUrls = Array.isArray(imageUrls)
    ? imageUrls.filter(Boolean).slice(0, 5)
    : (imageUrl ? [imageUrl] : []);

  for (const url of normalizedImageUrls) {
    await db.execute('INSERT INTO listing_photos (listing_id, file_path) VALUES (?, ?)', [listingId, url]);
  }

  return getListingById(listingId);
};

const updateListing = async (id, { title, description, price, category, condition, courseCode, imageUrl, imageUrls, priceOnly = false }) => {
  if (priceOnly) {
    await db.execute(
      'UPDATE listings SET price = ? WHERE listing_id = ?',
      [price, id]
    );
    return getListingById(id);
  }

  const categoryId = await resolveCategoryId(category);
  const courseTagId = await resolveCourseTagId(courseCode);

  await db.execute(
    `UPDATE listings
     SET title = ?, description = ?, price = ?, category_id = ?,
         course_tag_id = ?, condition_label = ?, listing_status = 'pending',
         rejection_reasons = NULL
     WHERE listing_id = ?`,
    [title, description, price, categoryId, courseTagId, condition, id]
  );

  const normalizedImageUrls = Array.isArray(imageUrls)
    ? imageUrls.filter(Boolean).slice(0, 5)
    : (imageUrl ? [imageUrl] : []);

  if (Array.isArray(imageUrls) || imageUrl) {
    await db.execute('DELETE FROM listing_photos WHERE listing_id = ?', [id]);
    for (const url of normalizedImageUrls) {
      await db.execute(
        'INSERT INTO listing_photos (listing_id, file_path) VALUES (?, ?)',
        [id, url]
      );
    }
  }

  return getListingById(id);
};

const updateListingStatus = async (id, status, rejectionReasons) => {
  const reasons = Array.isArray(rejectionReasons) && rejectionReasons.length > 0
    ? rejectionReasons.filter(Boolean).join(',')
    : null;

  await db.execute(
    'UPDATE listings SET listing_status = ?, rejection_reasons = ? WHERE listing_id = ?',
    [status, reasons, id]
  );

  return getListingById(id);
};

const deleteListing = async (id) => {
  // Remove soft-delete records for this listing (table may not exist on older deployments).
  await db.execute('DELETE FROM deleted_conversations WHERE listing_id = ?', [id])
    .catch((error) => {
      if (error.code !== 'ER_NO_SUCH_TABLE') throw error;
    });
  // Remove messages about this listing before deleting it (FK constraint)
  await db.execute('DELETE FROM messages WHERE listing_id = ?', [id]);
  // listing_photos and wishlists cascade automatically
  await db.execute('DELETE FROM listings WHERE listing_id = ?', [id]);
};

module.exports = {
  getListingById,
  getAllListings,
  getListingsBySeller,
  getListingsForWishlistUser,
  createListing,
  updateListing,
  updateListingStatus,
  deleteListing,
};
