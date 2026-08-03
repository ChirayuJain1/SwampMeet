export type UserRole = 'member' | 'admin';

export type ItemStatus = 'pending' | 'approved' | 'sold' | 'rejected';

export type RejectionReason =
  | 'Inappropriate content'
  | 'Prohibited item'
  | 'Duplicate listing'
  | 'Incomplete information'
  | 'Suspicious activity'
  | 'Violates terms of service'
  | 'Other';

export type ItemCategory = 'Books' | 'Learning Materials' | 'Furniture' | 'Electronics' | 'Rentals';

export type CampusLocation = 
  | 'Thornton Hall'
  | 'Science Building'
  | 'Library'
  | 'Student Center'
  | 'Cesar Chavez Student Center'
  | 'Fine Arts Building'
  | 'Business Building'
  | 'Gym'
  | 'Off-Campus';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  password?: string; // Optional for backward compatibility
  createdAt: Date;
  deletionScheduledAt?: Date; // When the account deletion was scheduled
}

export interface Item {
  id: string;
  title: string;
  description: string;
  price: number;
  originalPrice?: number; // Track original price when edited
  category: ItemCategory;
  images: string[];
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  status: ItemStatus;
  location: CampusLocation;
  condition: 'New' | 'Like New' | 'Good' | 'Fair';
  courseCode?: string; // For books: e.g., "CSC 648"
  createdAt: Date;
  updatedAt: Date;
  rejectionReasons?: RejectionReason[]; // Reasons for rejection
  rejectedAt?: Date; // When the item was rejected
  adminNotes?: string; // Internal admin-only notes on rejected/pending items
}

export interface Message {
  id: string;
  itemId: string;
  itemTitle: string;
  senderId: string;
  senderName: string;
  senderEmail: string;
  recipientId: string;
  recipientName: string;
  content: string;
  createdAt: Date;
  read: boolean;
  isDeleted?: boolean;
}

export interface DashboardStats {
  approvedListings: number;
  soldItems: number;
  messagesReceived: number;
  messagesSent: number;
}

export interface WishlistItem {
  userId: string;
  itemId: string;
  addedAt: Date;
  priceWhenAdded: number; // Original price when item was added to wishlist
  lastSeenPrice: number; // Last price user saw (updates when viewing wishlist)
  priceDropDetectedAt?: Date; // When the most recent price drop was detected
}