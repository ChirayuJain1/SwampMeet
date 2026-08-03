-- Seed data for team10db
-- FOR LOCAL DEVELOPMENT ONLY — do not run this on production
-- Run schema.sql first, then run this file
-- Passwords: Student1! / Student2! / Admin123!
-- Student 1 (user_id 5): 3+ examples per feature (statuses, categories, course tags,
--   conditions, locations, messages, wishlist states, rejection reasons)

USE team10db;

SET FOREIGN_KEY_CHECKS = 0;

-- Categories
INSERT INTO `categories` (`category_id`, `category_name`, `category_description`) VALUES
  (1, 'Learning Materials', NULL),
  (2, 'Electronics', NULL),
  (3, 'Furniture', NULL),
  (5, 'Miscellaneous', NULL);

-- Course tags
INSERT INTO `course_tags` (`course_tag_id`, `course_label`) VALUES
  (1, 'CSC 648'),
  (2, 'CSC 413'),
  (3, 'MATH 226'),
  (4, 'PHYS 230'),
  (6, 'CSC 415');

-- Users (user_id 5, 6, 7 to match existing app defaults)
INSERT INTO `users` (`user_id`, `email_address`, `display_name`, `user_role`, `created_at`, `password_hash`) VALUES
  (5, 'student1@sfsu.edu', 'Student 1', 'member', '2026-04-09 06:16:14', '$2b$12$rY7994/oPT/5lkoAaIyA1.d7e127FbF1Dbg0e0X34St6Sfd4iTbxa'),
  (6, 'student2@sfsu.edu', 'Student 2', 'member', '2026-04-09 06:16:57', '$2b$12$ZrPzcNJh1dOHgNB5D1hxsuRjOwsQZRNNrt7f5I3namnp5A2OzKpa.'),
  (7, 'admin@sfsu.edu', 'Admin', 'admin', '2026-04-09 06:17:35', '$2b$12$7MvAzAKzZHjZ4tPC32nbaeadAmI8753xQbTWRqCuPLUEKDXcgnapy');

-- Listings across all statuses; Student 1 has pending/removed/PHYS 230 + messages + wishlist samples
INSERT INTO `listings` (`listing_id`, `seller_id`, `category_id`, `course_tag_id`, `title`, `description`, `price`, `listing_status`, `created_at`, `updated_at`, `condition_label`, `rejection_reasons`) VALUES
  (8, 6, 3, NULL, 'Quick-setup Desk', 'Clean listing for weekend study sessions. Includes basic accessories and honest condition notes.', 17.73, 'approved', '2026-04-10 19:40:00', '2026-04-11 04:10:00', 'Fair', NULL),
  (9, 6, 1, 6, 'Reliable Lab Kit', 'Clean listing for daily commute. Includes basic accessories and honest condition notes.', 9.81, 'sold', '2026-04-12 04:38:00', '2026-04-15 04:48:00', 'Like New', NULL),
  (10, 5, 1, 6, 'Modular Workbook', 'Clean listing for team projects. Includes basic accessories and honest condition notes.', 146.44, 'approved', '2026-04-10 22:37:00', '2026-04-11 01:31:00', 'Fair', NULL),
  (11, 5, 1, 6, 'Noise-safe Study Guide', 'Clean listing for finals week. Includes basic accessories and honest condition notes.', 33.64, 'approved', '2026-04-10 10:32:00', '2026-04-11 11:41:00', 'New', NULL),
  (12, 6, 5, NULL, 'Lightweight Semester Rental', 'Clean listing for capstone work. Includes basic accessories and honest condition notes.', 27.48, 'approved', '2026-04-11 21:19:00', '2026-04-12 05:50:00', 'New', NULL),
  (13, 5, 1, 1, 'Refreshed Exam Prep Notes', 'Clean listing for weekend study sessions. Includes basic accessories and honest condition notes.', 74.33, 'approved', '2026-04-10 19:27:00', '2026-04-11 13:36:00', 'Good', NULL),
  (14, 6, 5, NULL, 'Ergonomic Rental Package', 'Clean listing for capstone work. Includes basic accessories and honest condition notes.', 122.34, 'approved', '2026-04-13 07:29:00', '2026-04-13 09:45:00', 'New', NULL),
  (15, 5, 5, NULL, 'Compact Semester Rental', 'Clean listing for daily commute. Includes basic accessories and honest condition notes.', 27.19, 'approved', '2026-04-11 07:43:00', '2026-04-12 01:30:00', 'Fair', NULL),
  (16, 5, 3, NULL, 'Refreshed Desk', 'Clean listing for capstone work. Includes basic accessories and honest condition notes.', 133.76, 'approved', '2026-04-11 17:04:00', '2026-04-12 04:21:00', 'New', NULL),
  (17, 6, 2, NULL, 'Adjustable Headphones', 'Clean listing for dorm setup. Includes basic accessories and honest condition notes.', 121.59, 'approved', '2026-04-10 12:08:00', '2026-04-11 16:56:00', 'Like New', NULL),
  (18, 6, 2, NULL, 'Ergonomic Tablet Stand', 'Clean listing for remote classes. Includes basic accessories and honest condition notes.', 150.34, 'pending', '2026-04-12 21:55:00', '2026-04-12 21:55:00', 'Fair', NULL),
  (19, 5, 2, 1, 'Portable Headphones', 'Clean listing for coding lab nights. Includes basic accessories and honest condition notes.', 9.59, 'approved', '2026-04-11 19:00:00', '2026-04-12 02:48:00', 'New', NULL),
  (20, 5, 3, NULL, 'Quick-setup Storage Cart', 'Clean listing for remote classes. Includes basic accessories and honest condition notes.', 32.57, 'approved', '2026-04-10 16:08:00', '2026-04-11 00:12:00', 'Fair', NULL),
  (21, 6, 5, NULL, 'Noise-safe Rental Package', 'Clean listing for remote classes. Includes basic accessories and honest condition notes.', 59.11, 'approved', '2026-04-12 16:00:00', '2026-04-13 02:09:00', 'Good', NULL),
  (22, 5, 2, 2, 'Lightweight Tablet Stand', 'Clean listing for coding lab nights. Includes basic accessories and honest condition notes.', 103.42, 'approved', '2026-04-12 21:43:00', '2026-04-13 13:58:00', 'Good', NULL),
  (23, 6, 1, 1, 'Ergonomic Study Guide', 'Clean listing for dorm setup. Includes basic accessories and honest condition notes.', 146.19, 'approved', '2026-04-10 08:30:00', '2026-04-11 00:45:00', 'Fair', NULL),
  (24, 5, 3, NULL, 'Lightweight Chair', 'Clean listing for daily commute. Includes basic accessories and honest condition notes.', 47.50, 'approved', '2026-04-13 06:29:00', '2026-04-14 08:04:00', 'Fair', NULL),
  (25, 5, 1, 2, 'Compact Cheat Sheet Set', 'Clean listing for finals week. Includes basic accessories and honest condition notes.', 150.32, 'approved', '2026-04-11 07:43:00', '2026-04-11 21:48:00', 'Fair', NULL),
  (26, 6, 5, NULL, 'Premium Weekend Rental', 'Clean listing for dorm setup. Includes basic accessories and honest condition notes.', 131.85, 'approved', '2026-04-12 18:59:00', '2026-04-13 11:51:00', 'Fair', NULL),
  (27, 6, 1, 6, 'Refreshed Exam Prep Notes', 'Clean listing for dorm setup. Includes basic accessories and honest condition notes.', 100.96, 'pending', '2026-04-12 00:32:00', '2026-04-12 00:32:00', 'Fair', NULL),
  (28, 5, 1, NULL, 'Refreshed Workbook', 'Clean listing for remote classes. Includes basic accessories and honest condition notes.', 88.79, 'sold', '2026-04-11 02:20:00', '2026-04-11 18:58:00', 'Fair', NULL),
  (29, 5, 3, NULL, 'Quick-setup Desk', 'Clean listing for coding lab nights. Includes basic accessories and honest condition notes.', 116.53, 'rejected', '2026-04-12 23:39:00', '2026-04-15 19:28:00', 'Good', 'Incomplete information,Suspicious activity'),
  (30, 5, 1, 2, 'Compact Design Template Pack', 'Clean listing for team projects. Includes basic accessories and honest condition notes.', 33.70, 'approved', '2026-04-11 05:59:00', '2026-04-11 18:19:00', 'Good', NULL),
  (31, 5, 5, NULL, 'Ergonomic Equipment Rental', 'Clean listing for finals week. Includes basic accessories and honest condition notes.', 44.24, 'approved', '2026-04-11 09:58:00', '2026-04-11 14:45:00', 'Like New', NULL),
  (32, 5, 1, 2, 'Modular Lab Kit', 'Clean listing for weekend study sessions. Includes basic accessories and honest condition notes.', 80.43, 'approved', '2026-04-13 04:43:00', '2026-04-14 10:17:00', 'Fair', NULL),
  (33, 6, 2, NULL, 'Refreshed Keyboard', 'Clean listing for capstone work. Includes basic accessories and honest condition notes.', 18.54, 'approved', '2026-04-12 20:02:00', '2026-04-13 06:39:00', 'Fair', NULL),
  (34, 6, 2, NULL, 'Premium Speaker', 'Clean listing for team projects. Includes basic accessories and honest condition notes.', 23.25, 'approved', '2026-04-11 00:24:00', '2026-04-11 04:48:00', 'Fair', NULL),
  (35, 6, 5, NULL, 'Compact Rental Package', 'Clean listing for dorm setup. Includes basic accessories and honest condition notes.', 110.13, 'approved', '2026-04-12 04:44:00', '2026-04-13 05:50:00', 'Fair', NULL),
  (36, 6, 1, NULL, 'Refreshed Textbook', 'Clean listing for daily commute. Includes basic accessories and honest condition notes.', 35.28, 'approved', '2026-04-11 02:08:00', '2026-04-11 08:15:00', 'Good', NULL),
  (37, 5, 1, NULL, 'Budget Exam Prep Notes', 'Clean listing for remote classes. Includes basic accessories and honest condition notes.', 149.58, 'approved', '2026-04-11 22:59:00', '2026-04-12 05:37:00', 'Good', NULL),
  (38, 5, 1, 6, 'Refreshed Reference Book', 'Clean listing for team projects. Includes basic accessories and honest condition notes.', 8.08, 'approved', '2026-04-12 12:09:00', '2026-04-12 20:22:00', 'New', NULL),
  (39, 6, 1, 6, 'Noise-safe Study Guide', 'Clean listing for dorm setup. Includes basic accessories and honest condition notes.', 134.56, 'approved', '2026-04-12 23:26:00', '2026-04-13 03:23:00', 'Good', NULL),
  (40, 6, 3, NULL, 'Adjustable Bookshelf', 'Clean listing for daily commute. Includes basic accessories and honest condition notes.', 127.12, 'approved', '2026-04-11 13:17:00', '2026-04-11 17:27:00', 'New', NULL),
  (41, 5, 1, 3, 'Modular Lab Kit', 'Clean listing for dorm setup. Includes basic accessories and honest condition notes.', 88.40, 'rejected', '2026-04-11 12:30:00', '2026-04-14 07:59:00', 'Like New', 'Violates terms of service,Suspicious activity'),
  (42, 6, 3, NULL, 'Quick-setup Ottoman', 'Clean listing for remote classes. Includes basic accessories and honest condition notes.', 156.84, 'approved', '2026-04-12 12:45:00', '2026-04-12 17:12:00', 'Good', NULL),
  (43, 6, 1, 6, 'Adjustable Reference Book', 'Clean listing for remote classes. Includes basic accessories and honest condition notes.', 119.15, 'approved', '2026-04-10 13:13:00', '2026-04-11 05:47:00', 'Good', NULL),
  (44, 6, 1, 4, 'Lightweight Lab Kit', 'Clean listing for remote classes. Includes basic accessories and honest condition notes.', 151.59, 'approved', '2026-04-12 21:46:00', '2026-04-13 15:44:00', 'Fair', NULL),
  (45, 6, 3, NULL, 'Budget Storage Cart', 'Clean listing for weekend study sessions. Includes basic accessories and honest condition notes.', 28.93, 'approved', '2026-04-12 13:39:00', '2026-04-13 18:38:00', 'Good', NULL),
  (46, 6, 3, NULL, 'Quick-setup Desk', 'Clean listing for team projects. Includes basic accessories and honest condition notes.', 75.97, 'approved', '2026-04-11 19:28:00', '2026-04-11 21:59:00', 'Like New', NULL),
  (47, 6, 1, 1, 'Portable Study Guide', 'Clean listing for capstone work. Includes basic accessories and honest condition notes.', 85.85, 'approved', '2026-04-12 19:27:00', '2026-04-13 01:22:00', 'Like New', NULL),
  (48, 5, 3, NULL, 'Lightweight Storage Cart', 'Clean listing for team projects. Includes basic accessories and honest condition notes.', 93.51, 'approved', '2026-04-11 08:33:00', '2026-04-12 11:27:00', 'Fair', NULL),
  (49, 6, 3, NULL, 'Lightweight Lamp', 'Clean listing for remote classes. Includes basic accessories and honest condition notes.', 69.99, 'approved', '2026-04-11 12:32:00', '2026-04-12 15:11:00', 'Fair', NULL),
  (50, 5, 2, NULL, 'Compact Tablet Stand', 'Clean listing for weekend study sessions. Includes basic accessories and honest condition notes.', 59.21, 'sold', '2026-04-12 11:02:00', '2026-04-14 20:11:00', 'Good', NULL),
  (51, 6, 1, NULL, 'Lightweight Project Binder', 'Clean listing for capstone work. Includes basic accessories and honest condition notes.', 94.86, 'approved', '2026-04-11 04:46:00', '2026-04-11 16:59:00', 'Fair', NULL),
  (52, 5, 5, NULL, 'Refreshed Weekend Rental', 'Clean listing for finals week. Includes basic accessories and honest condition notes.', 26.01, 'sold', '2026-04-12 09:43:00', '2026-04-13 18:49:00', 'New', NULL),
  -- Student 1: fill missing statuses, course tag, and seller-removed workflow
  (53, 5, 2, 4, 'PHYS 230 Lab Sensor Kit', 'Calibrated force sensor and bracket set for PHYS 230. Includes USB cable and lab manual PDF.', 42.00, 'approved', '2026-04-14 08:00:00', '2026-04-14 12:00:00', 'Good', NULL),
  (54, 5, 1, NULL, 'Draft Operating Systems Reader', 'Annotated reader chapters — awaiting admin approval before marketplace publish.', 28.50, 'pending', '2026-04-15 07:30:00', '2026-04-15 07:30:00', 'Like New', NULL),
  (55, 5, 3, NULL, 'Archived Bookshelf (withdrawn)', 'Seller removed after moving dorms. Kept for dashboard removed-status testing.', 55.00, 'removed', '2026-04-10 14:00:00', '2026-04-16 09:00:00', 'Fair', NULL),
  -- Student 2: removed listing for Student 1 wishlist unavailable state
  (56, 6, 2, NULL, 'Withdrawn Bluetooth Speaker', 'Listing withdrawn — no longer selling on campus.', 35.00, 'removed', '2026-04-11 11:00:00', '2026-04-14 16:00:00', 'Good', NULL),
  -- Student 1: 3+ per status (pending/rejected/removed) and course tags (MATH 226, extra PHYS/CSC 648)
  (57, 5, 2, NULL, 'Pending USB-C Hub Bundle', 'Seven-port hub with power adapter — photos uploaded, awaiting admin review.', 19.99, 'pending', '2026-04-15 12:00:00', '2026-04-15 12:00:00', 'Good', NULL),
  (58, 5, 5, NULL, 'Pending Projector Rental', 'Weekend rental for club presentation; pickup near Student Center.', 45.00, 'pending', '2026-04-15 13:30:00', '2026-04-15 13:30:00', 'Fair', NULL),
  (59, 5, 2, 1, 'Rejected Gaming Mouse', 'Listing flagged for stock photos and duplicate title.', 24.00, 'rejected', '2026-04-14 20:00:00', '2026-04-16 08:00:00', 'Like New', 'Inappropriate content,Prohibited item'),
  (60, 5, 1, 3, 'Removed MATH 226 Formula Sheet', 'Withdrew after course ended — no longer needed on marketplace.', 12.00, 'removed', '2026-04-09 10:00:00', '2026-04-15 17:00:00', 'Good', NULL),
  (61, 5, 2, NULL, 'Removed Mini Fridge', 'Sold elsewhere; removed from SwampMeet.', 80.00, 'removed', '2026-04-08 14:00:00', '2026-04-14 11:00:00', 'Fair', NULL),
  (62, 5, 1, 3, 'MATH 226 Practice Midterm Pack', 'Two practice exams with worked solutions from Spring 2025.', 18.50, 'approved', '2026-04-13 09:00:00', '2026-04-14 10:00:00', 'Good', NULL),
  (63, 5, 1, 3, 'MATH 226 Graphing Calculator', 'TI-84 Plus CE, clear screen, includes USB cable.', 65.00, 'approved', '2026-04-12 15:00:00', '2026-04-13 09:00:00', 'Like New', NULL),
  (64, 5, 1, 1, 'CSC 648 Sprint Notes Binder', 'Printed user stories and wireframes from last semester capstone.', 22.00, 'approved', '2026-04-14 11:00:00', '2026-04-14 18:00:00', 'Fair', NULL),
  (65, 5, 2, 4, 'PHYS 230 Optics Kit', 'Lens set and bench clamps for optics lab module.', 38.00, 'approved', '2026-04-14 14:00:00', '2026-04-15 08:00:00', 'New', NULL),
  (66, 5, 1, 4, 'PHYS 230 Lab Manual', 'Loose-leaf manual with highlighted key experiments.', 15.00, 'approved', '2026-04-13 16:00:00', '2026-04-14 12:00:00', 'Fair', NULL),
  -- Student 2: extra sold/removed for Student 1 wishlist (3+ each unavailable type)
  (67, 6, 1, 2, 'Sold CSC 413 Textbook', 'Already picked up by buyer — thanks!', 55.00, 'sold', '2026-04-10 08:00:00', '2026-04-12 14:00:00', 'Good', NULL),
  (68, 6, 3, NULL, 'Sold Study Lamp', 'Transaction complete at Library meetup.', 22.00, 'sold', '2026-04-11 09:00:00', '2026-04-13 10:00:00', 'Fair', NULL),
  (69, 6, 5, NULL, 'Removed Camera Rental', 'Equipment returned to club — listing withdrawn.', 90.00, 'removed', '2026-04-09 12:00:00', '2026-04-14 09:00:00', 'Like New', NULL),
  (70, 6, 1, NULL, 'Removed Essay Anthology', 'Donated to library — no longer for sale.', 14.00, 'removed', '2026-04-08 16:00:00', '2026-04-13 15:00:00', 'Good', NULL);

-- Campus pickup locations (matches frontend CampusLocation options; Student 1 seller listings)
UPDATE `listings` SET `location` = 'Thornton Hall' WHERE `listing_id` IN (10, 13, 19, 53, 64, 57);
UPDATE `listings` SET `location` = 'Library' WHERE `listing_id` IN (11, 25, 30, 37, 38, 54, 62, 66);
UPDATE `listings` SET `location` = 'Science Building' WHERE `listing_id` IN (22, 32, 50, 65);
UPDATE `listings` SET `location` = 'Student Center' WHERE `listing_id` IN (15, 31, 52, 58);
UPDATE `listings` SET `location` = 'Fine Arts Building' WHERE `listing_id` IN (16, 20, 48, 55);
UPDATE `listings` SET `location` = 'Business Building' WHERE `listing_id` IN (24, 29, 59);
UPDATE `listings` SET `location` = 'Gym' WHERE `listing_id` IN (28, 41, 61);
UPDATE `listings` SET `location` = 'Cesar Chavez Student Center' WHERE `listing_id` = 63;
UPDATE `listings` SET `location` = 'Off-Campus' WHERE `listing_id` = 60;
-- Default for marketplace browse / listings without an explicit pickup spot
UPDATE `listings` SET `location` = 'SFSU Campus' WHERE `location` IS NULL;

-- Listing photos (163 rows; intentionally mixed 1–5 images per listing)
INSERT INTO `listing_photos` (`photo_id`, `listing_id`, `file_path`, `uploaded_at`) VALUES
  (8, 8, '/uploads/seed-listing-57.jpg', '2026-04-10 18:24:00'),
  (9, 8, '/uploads/seed-listing-8.jpg', '2026-04-10 19:31:00'),
  (10, 8, '/uploads/seed-listing-19.jpg', '2026-04-10 20:38:00'),
  (11, 8, '/uploads/seed-listing-30.jpg', '2026-04-10 21:45:00'),
  (12, 8, '/uploads/seed-listing-41.jpg', '2026-04-10 18:52:00'),
  (13, 9, '/uploads/seed-listing-4.jpg', '2026-04-10 18:27:00'),
  (14, 9, '/uploads/seed-listing-15.jpg', '2026-04-10 19:34:00'),
  (15, 9, '/uploads/seed-listing-26.jpg', '2026-04-10 20:41:00'),
  (16, 9, '/uploads/seed-listing-37.jpg', '2026-04-10 21:48:00'),
  (17, 10, '/uploads/seed-listing-11.jpg', '2026-04-10 18:30:00'),
  (18, 10, '/uploads/seed-listing-22.jpg', '2026-04-10 19:37:00'),
  (19, 10, '/uploads/seed-listing-33.jpg', '2026-04-10 20:44:00'),
  (20, 11, '/uploads/seed-listing-18.jpg', '2026-04-10 18:33:00'),
  (21, 11, '/uploads/seed-listing-29.jpg', '2026-04-10 19:40:00'),
  (22, 12, '/uploads/seed-listing-25.jpg', '2026-04-10 18:36:00'),
  (23, 13, '/uploads/seed-listing-32.jpg', '2026-04-10 18:39:00'),
  (24, 13, '/uploads/seed-listing-43.jpg', '2026-04-10 19:46:00'),
  (25, 13, '/uploads/seed-listing-54.jpg', '2026-04-10 20:53:00'),
  (26, 13, '/uploads/seed-listing-5.jpg', '2026-04-10 21:00:00'),
  (27, 13, '/uploads/seed-listing-16.jpg', '2026-04-10 18:07:00'),
  (28, 14, '/uploads/seed-listing-39.jpg', '2026-04-10 18:42:00'),
  (29, 14, '/uploads/seed-listing-50.jpg', '2026-04-10 19:49:00'),
  (30, 14, '/uploads/seed-listing-1.jpg', '2026-04-10 20:56:00'),
  (31, 14, '/uploads/seed-listing-12.jpg', '2026-04-10 21:03:00'),
  (32, 15, '/uploads/seed-listing-46.jpg', '2026-04-10 18:45:00'),
  (33, 15, '/uploads/seed-listing-57.jpg', '2026-04-10 19:52:00'),
  (34, 16, '/uploads/seed-listing-53.jpg', '2026-04-10 18:48:00'),
  (35, 16, '/uploads/seed-listing-4.jpg', '2026-04-10 19:55:00'),
  (36, 16, '/uploads/seed-listing-15.jpg', '2026-04-10 20:02:00'),
  (37, 17, '/uploads/seed-listing-60.jpg', '2026-04-10 18:51:00'),
  (38, 18, '/uploads/seed-listing-7.jpg', '2026-04-10 18:54:00'),
  (39, 18, '/uploads/seed-listing-18.jpg', '2026-04-10 19:01:00'),
  (40, 18, '/uploads/seed-listing-29.jpg', '2026-04-10 20:08:00'),
  (41, 18, '/uploads/seed-listing-40.jpg', '2026-04-10 21:15:00'),
  (42, 18, '/uploads/seed-listing-51.jpg', '2026-04-10 18:22:00'),
  (43, 19, '/uploads/seed-listing-14.jpg', '2026-04-10 18:57:00'),
  (44, 19, '/uploads/seed-listing-25.jpg', '2026-04-10 19:04:00'),
  (45, 19, '/uploads/seed-listing-36.jpg', '2026-04-10 20:11:00'),
  (46, 19, '/uploads/seed-listing-47.jpg', '2026-04-10 21:18:00'),
  (47, 20, '/uploads/seed-listing-21.jpg', '2026-04-10 18:00:00'),
  (48, 20, '/uploads/seed-listing-32.jpg', '2026-04-10 19:07:00'),
  (49, 20, '/uploads/seed-listing-43.jpg', '2026-04-10 20:14:00'),
  (50, 21, '/uploads/seed-listing-28.jpg', '2026-04-10 18:03:00'),
  (51, 21, '/uploads/seed-listing-39.jpg', '2026-04-10 19:10:00'),
  (52, 22, '/uploads/seed-listing-35.jpg', '2026-04-10 18:06:00'),
  (53, 23, '/uploads/seed-listing-42.jpg', '2026-04-11 18:09:00'),
  (54, 23, '/uploads/seed-listing-53.jpg', '2026-04-11 19:16:00'),
  (55, 23, '/uploads/seed-listing-4.jpg', '2026-04-11 20:23:00'),
  (56, 23, '/uploads/seed-listing-15.jpg', '2026-04-11 21:30:00'),
  (57, 23, '/uploads/seed-listing-26.jpg', '2026-04-11 18:37:00'),
  (58, 24, '/uploads/seed-listing-49.jpg', '2026-04-11 18:12:00'),
  (59, 24, '/uploads/seed-listing-60.jpg', '2026-04-11 19:19:00'),
  (60, 24, '/uploads/seed-listing-11.jpg', '2026-04-11 20:26:00'),
  (61, 24, '/uploads/seed-listing-22.jpg', '2026-04-11 21:33:00'),
  (62, 25, '/uploads/seed-listing-56.jpg', '2026-04-11 18:15:00'),
  (63, 25, '/uploads/seed-listing-7.jpg', '2026-04-11 19:22:00'),
  (64, 25, '/uploads/seed-listing-18.jpg', '2026-04-11 20:29:00'),
  (65, 26, '/uploads/seed-listing-3.jpg', '2026-04-11 18:18:00'),
  (66, 26, '/uploads/seed-listing-14.jpg', '2026-04-11 19:25:00'),
  (67, 27, '/uploads/seed-listing-10.jpg', '2026-04-11 18:21:00'),
  (68, 28, '/uploads/seed-listing-17.jpg', '2026-04-11 18:24:00'),
  (69, 28, '/uploads/seed-listing-28.jpg', '2026-04-11 19:31:00'),
  (70, 28, '/uploads/seed-listing-39.jpg', '2026-04-11 20:38:00'),
  (71, 28, '/uploads/seed-listing-50.jpg', '2026-04-11 21:45:00'),
  (72, 28, '/uploads/seed-listing-1.jpg', '2026-04-11 18:52:00'),
  (73, 29, '/uploads/seed-listing-24.jpg', '2026-04-11 18:27:00'),
  (74, 29, '/uploads/seed-listing-35.jpg', '2026-04-11 19:34:00'),
  (75, 29, '/uploads/seed-listing-46.jpg', '2026-04-11 20:41:00'),
  (76, 29, '/uploads/seed-listing-57.jpg', '2026-04-11 21:48:00'),
  (77, 30, '/uploads/seed-listing-31.jpg', '2026-04-11 18:30:00'),
  (78, 30, '/uploads/seed-listing-42.jpg', '2026-04-11 19:37:00'),
  (79, 30, '/uploads/seed-listing-53.jpg', '2026-04-11 20:44:00'),
  (80, 31, '/uploads/seed-listing-38.jpg', '2026-04-11 18:33:00'),
  (81, 31, '/uploads/seed-listing-49.jpg', '2026-04-11 19:40:00'),
  (82, 32, '/uploads/seed-listing-45.jpg', '2026-04-11 18:36:00'),
  (83, 33, '/uploads/seed-listing-52.jpg', '2026-04-11 18:39:00'),
  (84, 33, '/uploads/seed-listing-3.jpg', '2026-04-11 19:46:00'),
  (85, 33, '/uploads/seed-listing-14.jpg', '2026-04-11 20:53:00'),
  (86, 33, '/uploads/seed-listing-25.jpg', '2026-04-11 21:00:00'),
  (87, 33, '/uploads/seed-listing-36.jpg', '2026-04-11 18:07:00'),
  (88, 34, '/uploads/seed-listing-59.jpg', '2026-04-11 18:42:00'),
  (89, 34, '/uploads/seed-listing-10.jpg', '2026-04-11 19:49:00'),
  (90, 34, '/uploads/seed-listing-21.jpg', '2026-04-11 20:56:00'),
  (91, 34, '/uploads/seed-listing-32.jpg', '2026-04-11 21:03:00'),
  (92, 35, '/uploads/seed-listing-6.jpg', '2026-04-11 18:45:00'),
  (93, 35, '/uploads/seed-listing-17.jpg', '2026-04-11 19:52:00'),
  (94, 35, '/uploads/seed-listing-28.jpg', '2026-04-11 20:59:00'),
  (95, 36, '/uploads/seed-listing-13.jpg', '2026-04-11 18:48:00'),
  (96, 36, '/uploads/seed-listing-24.jpg', '2026-04-11 19:55:00'),
  (97, 37, '/uploads/seed-listing-20.jpg', '2026-04-11 18:51:00'),
  (98, 38, '/uploads/seed-listing-27.jpg', '2026-04-12 18:54:00'),
  (99, 38, '/uploads/seed-listing-38.jpg', '2026-04-12 19:01:00'),
  (100, 38, '/uploads/seed-listing-49.jpg', '2026-04-12 20:08:00'),
  (101, 38, '/uploads/seed-listing-60.jpg', '2026-04-12 21:15:00'),
  (102, 38, '/uploads/seed-listing-11.jpg', '2026-04-12 18:22:00'),
  (103, 39, '/uploads/seed-listing-34.jpg', '2026-04-12 18:57:00'),
  (104, 39, '/uploads/seed-listing-45.jpg', '2026-04-12 19:04:00'),
  (105, 39, '/uploads/seed-listing-56.jpg', '2026-04-12 20:11:00'),
  (106, 39, '/uploads/seed-listing-7.jpg', '2026-04-12 21:18:00'),
  (107, 40, '/uploads/seed-listing-41.jpg', '2026-04-12 18:00:00'),
  (108, 40, '/uploads/seed-listing-52.jpg', '2026-04-12 19:07:00'),
  (109, 40, '/uploads/seed-listing-3.jpg', '2026-04-12 20:14:00'),
  (110, 41, '/uploads/seed-listing-48.jpg', '2026-04-12 18:03:00'),
  (111, 41, '/uploads/seed-listing-59.jpg', '2026-04-12 19:10:00'),
  (112, 42, '/uploads/seed-listing-55.jpg', '2026-04-12 18:06:00'),
  (113, 43, '/uploads/seed-listing-2.jpg', '2026-04-12 18:09:00'),
  (114, 43, '/uploads/seed-listing-13.jpg', '2026-04-12 19:16:00'),
  (115, 43, '/uploads/seed-listing-24.jpg', '2026-04-12 20:23:00'),
  (116, 43, '/uploads/seed-listing-35.jpg', '2026-04-12 21:30:00'),
  (117, 43, '/uploads/seed-listing-46.jpg', '2026-04-12 18:37:00'),
  (118, 44, '/uploads/seed-listing-9.jpg', '2026-04-12 18:12:00'),
  (119, 44, '/uploads/seed-listing-20.jpg', '2026-04-12 19:19:00'),
  (120, 44, '/uploads/seed-listing-31.jpg', '2026-04-12 20:26:00'),
  (121, 44, '/uploads/seed-listing-42.jpg', '2026-04-12 21:33:00'),
  (122, 45, '/uploads/seed-listing-16.jpg', '2026-04-12 18:15:00'),
  (123, 45, '/uploads/seed-listing-27.jpg', '2026-04-12 19:22:00'),
  (124, 45, '/uploads/seed-listing-38.jpg', '2026-04-12 20:29:00'),
  (125, 46, '/uploads/seed-listing-23.jpg', '2026-04-12 18:18:00'),
  (126, 46, '/uploads/seed-listing-34.jpg', '2026-04-12 19:25:00'),
  (127, 47, '/uploads/seed-listing-30.jpg', '2026-04-12 18:21:00'),
  (128, 48, '/uploads/seed-listing-37.jpg', '2026-04-12 18:24:00'),
  (129, 48, '/uploads/seed-listing-48.jpg', '2026-04-12 19:31:00'),
  (130, 48, '/uploads/seed-listing-59.jpg', '2026-04-12 20:38:00'),
  (131, 48, '/uploads/seed-listing-10.jpg', '2026-04-12 21:45:00'),
  (132, 48, '/uploads/seed-listing-21.jpg', '2026-04-12 18:52:00'),
  (133, 49, '/uploads/seed-listing-44.jpg', '2026-04-12 18:27:00'),
  (134, 49, '/uploads/seed-listing-55.jpg', '2026-04-12 19:34:00'),
  (135, 49, '/uploads/seed-listing-6.jpg', '2026-04-12 20:41:00'),
  (136, 49, '/uploads/seed-listing-17.jpg', '2026-04-12 21:48:00'),
  (137, 50, '/uploads/seed-listing-51.jpg', '2026-04-12 18:30:00'),
  (138, 50, '/uploads/seed-listing-2.jpg', '2026-04-12 19:37:00'),
  (139, 50, '/uploads/seed-listing-13.jpg', '2026-04-12 20:44:00'),
  (140, 51, '/uploads/seed-listing-58.jpg', '2026-04-12 18:33:00'),
  (141, 51, '/uploads/seed-listing-9.jpg', '2026-04-12 19:40:00'),
  (142, 52, '/uploads/seed-listing-5.jpg', '2026-04-12 18:36:00'),
  (143, 53, '/uploads/seed-listing-40.jpg', '2026-04-14 08:05:00'),
  (144, 53, '/uploads/seed-listing-51.jpg', '2026-04-14 08:12:00'),
  (145, 54, '/uploads/seed-listing-12.jpg', '2026-04-15 07:35:00'),
  (146, 54, '/uploads/seed-listing-23.jpg', '2026-04-15 07:40:00'),
  (147, 54, '/uploads/seed-listing-34.jpg', '2026-04-15 07:45:00'),
  (148, 55, '/uploads/seed-listing-56.jpg', '2026-04-10 14:10:00'),
  (149, 56, '/uploads/seed-listing-9.jpg', '2026-04-11 11:05:00'),
  (150, 56, '/uploads/seed-listing-20.jpg', '2026-04-11 11:12:00'),
  (151, 57, '/uploads/seed-listing-1.jpg', '2026-04-15 12:05:00'),
  (152, 57, '/uploads/seed-listing-2.jpg', '2026-04-15 12:10:00'),
  (153, 58, '/uploads/seed-listing-3.jpg', '2026-04-15 13:35:00'),
  (154, 59, '/uploads/seed-listing-4.jpg', '2026-04-14 20:05:00'),
  (155, 59, '/uploads/seed-listing-5.jpg', '2026-04-14 20:10:00'),
  (156, 60, '/uploads/seed-listing-6.jpg', '2026-04-09 10:05:00'),
  (157, 61, '/uploads/seed-listing-7.jpg', '2026-04-08 14:05:00'),
  (158, 62, '/uploads/seed-listing-8.jpg', '2026-04-13 09:05:00'),
  (159, 62, '/uploads/seed-listing-9.jpg', '2026-04-13 09:10:00'),
  (160, 62, '/uploads/seed-listing-10.jpg', '2026-04-13 09:15:00'),
  (161, 63, '/uploads/seed-listing-11.jpg', '2026-04-12 15:05:00'),
  (162, 63, '/uploads/seed-listing-12.jpg', '2026-04-12 15:10:00'),
  (163, 64, '/uploads/seed-listing-13.jpg', '2026-04-14 11:05:00'),
  (164, 65, '/uploads/seed-listing-14.jpg', '2026-04-14 14:05:00'),
  (165, 65, '/uploads/seed-listing-15.jpg', '2026-04-14 14:10:00'),
  (166, 66, '/uploads/seed-listing-16.jpg', '2026-04-13 16:05:00'),
  (167, 67, '/uploads/seed-listing-17.jpg', '2026-04-10 08:05:00'),
  (168, 68, '/uploads/seed-listing-18.jpg', '2026-04-11 09:05:00'),
  (169, 69, '/uploads/seed-listing-19.jpg', '2026-04-09 12:05:00'),
  (170, 70, '/uploads/seed-listing-20.jpg', '2026-04-08 16:05:00');

-- Messages: member-to-member only (3+ buyer, seller, direct, deleted, sold-item threads)
INSERT INTO `messages` (`message_id`, `sender_id`, `receiver_id`, `listing_id`, `content`, `is_read`, `is_deleted`, `created_at`) VALUES
  -- Student 1 buyer → Student 2 (listing 17 headphones)
  (1, 5, 6, 17, 'Hi! Is this still available? Would you take $100?', 0, 0, '2026-04-14 10:00:00'),
  (2, 6, 5, 17, 'Still available — lowest I can do is $110.', 1, 0, '2026-04-14 10:15:00'),
  (3, 5, 6, 17, 'Deal — when can I pick up on campus?', 0, 0, '2026-04-14 10:22:00'),
  (13, 5, 6, 17, 'Actually ignore my last message — staying on budget.', 1, 1, '2026-04-14 09:50:00'),
  -- Student 2 buyer → Student 1 seller (listing 19)
  (4, 6, 5, 19, 'Interested in your headphones — any audio lag over Bluetooth?', 0, 0, '2026-04-14 11:00:00'),
  (5, 5, 6, 19, 'Barely used; no lag wired or wireless.', 1, 0, '2026-04-14 11:30:00'),
  (6, 6, 5, 19, 'Perfect — meet at the Library tomorrow?', 0, 0, '2026-04-14 12:00:00'),
  (7, 5, 6, 19, '3pm by the main entrance works for me.', 0, 0, '2026-04-14 12:05:00'),
  -- Sold listing 28 follow-up
  (8, 6, 5, 28, 'Thanks for the workbook — condition was exactly as described!', 1, 0, '2026-04-13 16:00:00'),
  (9, 5, 6, 28, 'Glad it helped for finals week!', 1, 0, '2026-04-13 16:10:00'),
  -- Direct messages (no listing)
  (10, 5, 6, NULL, 'Hey — do you still have extra CSC 648 notes from last semester?', 1, 0, '2026-04-12 09:00:00'),
  (11, 6, 5, NULL, 'I might — I will check my drive tonight and message you back.', 0, 0, '2026-04-12 18:00:00'),
  -- Student 1 buyer on rental + pending item from Student 2
  (12, 5, 6, 12, 'How long is the semester rental period?', 0, 0, '2026-04-15 08:00:00'),
  (15, 5, 6, 18, 'If this gets approved, I would like first dibs on the tablet stand.', 0, 0, '2026-04-15 09:30:00'),
  -- Inbound on Student 1 listing 16 (desk)
  (14, 6, 5, 16, 'Is the desk still available? I am 5 foot 10 — will it fit comfortably?', 0, 0, '2026-04-15 14:00:00'),
  -- Student 1 buyer thread on PHYS listing 44 (Student 2)
  (17, 5, 6, 44, 'Does the lab kit include the spring set for the pendulum lab?', 0, 0, '2026-04-15 11:00:00'),
  (18, 6, 5, 44, 'Yes — full spring set plus spare washers.', 1, 0, '2026-04-15 11:45:00'),
  -- Student 1 seller on new pending listing 54
  (19, 6, 5, 54, 'Saw your OS reader post — happy to trade for my design templates if interested.', 0, 0, '2026-04-15 10:00:00'),
  -- Seller thread: listing 22 (tablet stand) — 3+ messages
  (20, 6, 5, 22, 'Is the tablet stand still available for pickup today?', 0, 0, '2026-04-15 15:00:00'),
  (21, 5, 6, 22, 'Yes — I can meet at Science Building after 4pm.', 1, 0, '2026-04-15 15:20:00'),
  (22, 6, 5, 22, 'Perfect, I will bring exact cash.', 0, 0, '2026-04-15 15:25:00'),
  -- Seller thread: listing 53 (PHYS kit)
  (23, 6, 5, 53, 'Does the sensor kit work with Mac laptops?', 0, 0, '2026-04-15 16:00:00'),
  (24, 5, 6, 53, 'Yes — USB-C adapter included in the box.', 1, 0, '2026-04-15 16:15:00'),
  (25, 6, 5, 53, 'Great, reserving it for tomorrow.', 0, 0, '2026-04-15 16:20:00'),
  -- Buyer thread: listing 40 (bookshelf)
  (26, 5, 6, 40, 'Can you disassemble the bookshelf for car transport?', 0, 0, '2026-04-15 13:00:00'),
  (27, 6, 5, 40, 'Top two shelves come off easily — I will include the Allen key.', 1, 0, '2026-04-15 13:30:00'),
  (28, 5, 6, 40, 'Awesome — I can pick up Saturday morning.', 0, 0, '2026-04-15 13:45:00'),
  -- Buyer thread: listing 33 (keyboard)
  (29, 5, 6, 33, 'Any sticky keys on this keyboard?', 0, 0, '2026-04-15 14:30:00'),
  (30, 6, 5, 33, 'All keys tested — no stickiness, light shine on WASD only.', 1, 0, '2026-04-15 14:50:00'),
  (31, 5, 6, 33, 'Sold — meet at Thornton Hall?', 0, 0, '2026-04-15 15:00:00'),
  -- Direct messages (3+ distinct threads, no listing)
  (32, 5, 6, NULL, 'Are you going to the CSC 648 demo day next week?', 1, 0, '2026-04-13 08:00:00'),
  (33, 6, 5, NULL, 'Yes — our team presents at 2pm in HUM 587.', 0, 0, '2026-04-13 08:30:00'),
  (34, 5, 6, NULL, 'Nice — I will stop by after my MATH 226 final.', 1, 0, '2026-04-13 09:00:00'),
  (35, 6, 5, NULL, 'Reminder: club fundraiser table is Friday noon at Student Center.', 0, 0, '2026-04-14 07:00:00'),
  (36, 5, 6, NULL, 'Thanks — I will bring change for the bake sale.', 1, 0, '2026-04-14 07:15:00'),
  (37, 6, 5, NULL, 'Also selling extra lab goggles if you still need a pair.', 0, 0, '2026-04-14 12:00:00'),
  -- Soft-deleted messages from Student 1 (3+)
  (38, 5, 6, 12, 'Wrong thread — ignore this rental question.', 1, 1, '2026-04-15 07:50:00'),
  (39, 5, 6, NULL, 'Oops sent to wrong person — disregard.', 1, 1, '2026-04-14 06:00:00'),
  (40, 5, 6, 33, 'Scratch that offer — found one in the EE lab.', 1, 1, '2026-04-15 14:55:00'),
  -- Sold-item conversations (3+ for Student 1 as seller)
  (44, 6, 5, 50, 'Tablet stand works great on my desk — thanks!', 1, 0, '2026-04-14 21:00:00'),
  (45, 5, 6, 50, 'Happy to hear it — enjoy the semester!', 1, 0, '2026-04-14 21:10:00'),
  (46, 6, 5, 52, 'Weekend rental projector was perfect for our club event.', 1, 0, '2026-04-13 19:00:00'),
  (47, 5, 6, 52, 'Glad it helped — deposit returned as discussed.', 1, 0, '2026-04-13 19:15:00'),
  (48, 6, 5, 28, 'One more question — did the workbook include the appendix?', 0, 0, '2026-04-13 16:30:00'),
  (49, 5, 6, 28, 'Yes — appendix and answer key are both included.', 1, 0, '2026-04-13 16:45:00'),
  -- Rejected listing 59 follow-up
  (50, 6, 5, 59, 'Let me know when you relist the mouse — still interested.', 0, 0, '2026-04-16 09:00:00'),
  -- Pending listings inbound (3+)
  (51, 6, 5, 57, 'Once approved, I will take the USB hub immediately.', 0, 0, '2026-04-15 12:30:00'),
  (52, 6, 5, 58, 'Is the projector 1080p compatible?', 0, 0, '2026-04-15 14:00:00'),
  (53, 5, 6, 58, 'Yes — HDMI and USB-C inputs, native 1080p.', 1, 0, '2026-04-15 14:20:00');

-- Student 1 wishlist: 3+ approved, 3+ sold, 3+ removed
INSERT INTO `wishlists` (`wishlist_id`, `user_id`, `listing_id`, `date_saved`) VALUES
  (1, 5, 8, '2026-04-10 12:00:00'),
  (2, 5, 12, '2026-04-11 10:30:00'),
  (3, 5, 17, '2026-04-11 14:00:00'),
  (4, 5, 23, '2026-04-12 09:00:00'),
  (5, 5, 35, '2026-04-12 16:30:00'),
  (6, 5, 42, '2026-04-13 07:15:00'),
  (7, 5, 44, '2026-04-13 18:00:00'),
  (8, 5, 46, '2026-04-13 20:00:00'),
  (9, 5, 49, '2026-04-14 06:00:00'),
  (10, 5, 9, '2026-04-11 08:00:00'),
  (11, 5, 67, '2026-04-12 08:30:00'),
  (12, 5, 68, '2026-04-12 11:00:00'),
  (13, 5, 56, '2026-04-14 08:45:00'),
  (14, 5, 69, '2026-04-14 09:30:00'),
  (15, 5, 70, '2026-04-14 10:00:00');

SET FOREIGN_KEY_CHECKS = 1;
