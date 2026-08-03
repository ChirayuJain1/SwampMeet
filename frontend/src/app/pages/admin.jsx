import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../contexts/authContext';
import { fetchAllListings, fetchAllUsers, updateListingStatus, deleteListing, deleteUser, promoteUserToAdmin, demoteUserFromAdmin, fetchAdminMessages, sendAdminReply, markMessageAsRead } from '../services/api';
import { applyListingPatch, subscribeListingUpdates } from '../utils/listingLiveUpdates';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '../components/ui/alertDialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Checkbox } from '../components/ui/checkbox';
import { Label } from '../components/ui/label';
import { ShieldCheck, Clock, CheckCircle, XCircle, Users, Package, AlertTriangle, UserX, RotateCcw, ShieldPlus, ShieldOff, Eye, Menu, MessageCircle, Search, Send } from 'lucide-react';
import { toast } from 'sonner';
import { formatUsdPrice } from '../utils/formatPrice';

const SOURCE_PREFIXES = {
  '[Contact Support]': 'Contact Support',
  '[Contact Support - Buyer]': 'Contact Support (Buyer)',
  '[Contact Support - Seller]': 'Contact Support (Seller)',
  '[Report an Issue]': 'Report an Issue',
  '[Admin Message]': 'Message from Admin',
};

const parseMessageSource = (content = '') => {
  for (const [prefix, label] of Object.entries(SOURCE_PREFIXES)) {
    if (content.startsWith(prefix + '\n')) {
      return { label, body: content.slice(prefix.length + 1) };
    }
  }
  return { label: null, body: content };
};

const ADMIN_SCROLL_POSITION_KEY = 'sfsu-marketplace-admin-scroll';
const ADMIN_TAB_KEY = 'sfsu-marketplace-admin-tab';
const ADMIN_TAB_NAME_KEY = 'sfsu-marketplace-admin-tab-name';
const ADMIN_PENDING_SORT_KEY = 'sfsu-marketplace-admin-pending-sort';
const ADMIN_APPROVED_SORT_KEY = 'sfsu-marketplace-admin-approved-sort';
const ADMIN_USERS_SORT_KEY = 'sfsu-marketplace-admin-users-sort';

// Map tab values to display names
const TAB_DISPLAY_NAMES = {
  'pending': 'Pending Approval',
  'approved': 'Approved Items',
  'users': 'Users',
  'messages': 'Support Messages',
};

// Available rejection reasons
const REJECTION_REASONS = [
  'Inappropriate content',
  'Prohibited item',
  'Duplicate listing',
  'Incomplete information',
  'Suspicious activity',
  'Violates terms of service'
];

export default function Admin() {
  const navigate = useNavigate();
  const { user, hasCapability } = useAuth();
  const canAccessAdmin = hasCapability('canAccessAdmin');
  const [itemToDelete, setItemToDelete] = useState(null);
  const [itemToApprove, setItemToApprove] = useState(null);
  const [itemToReject, setItemToReject] = useState(null);
  const [itemToReview, setItemToReview] = useState(null);
  const [rejectionReasons, setRejectionReasons] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [userToDelete, setUserToDelete] = useState(null);
  const [userToPromote, setUserToPromote] = useState(null);
  const [userToDemote, setUserToDemote] = useState(null);
  // openDropdown: { userId, top, right } | null
  const [openDropdown, setOpenDropdown] = useState(null);
  // openItemDropdown: { itemId, top, right } | null
  const [openItemDropdown, setOpenItemDropdown] = useState(null);
  const [statsOverviewOpen, setStatsOverviewOpen] = useState(false);
  const [approvedSearch, setApprovedSearch] = useState('');
  const [messageUserTarget, setMessageUserTarget] = useState(null);
  const [adminMessageText, setAdminMessageText] = useState('');
  const [adminMessageSending, setAdminMessageSending] = useState(false);
  const adminListingsRefetchTimerRef = useRef(null);
  const [adminMessages, setAdminMessages] = useState([]);
  const [selectedConvKey, setSelectedConvKey] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replySending, setReplySending] = useState(false);
  const [archivedConvKeys, setArchivedConvKeys] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem('admin-archived-convs') || '[]')); }
    catch { return new Set(); }
  });
  const [showArchived, setShowArchived] = useState(false);

  const archiveConv = (key) => {
    setArchivedConvKeys(prev => {
      const next = new Set(prev);
      next.add(key);
      localStorage.setItem('admin-archived-convs', JSON.stringify([...next]));
      return next;
    });
    setSelectedConvKey(null);
  };

  // Lazy initialize activeTab from sessionStorage to avoid flash of wrong tab
  const [activeTab, setActiveTab] = useState(() => {
    const saved = sessionStorage.getItem(ADMIN_TAB_KEY) || 'pending';
    return saved;
  });
  const [pendingSort, setPendingSort] = useState(() => {
    const saved = sessionStorage.getItem(ADMIN_PENDING_SORT_KEY);
    if (!saved) return { field: 'posted', order: 'desc' };
    try {
      const parsed = JSON.parse(saved);
      if (parsed?.field && (parsed?.order === 'asc' || parsed?.order === 'desc')) {
        return parsed;
      }
    } catch {
      // Use defaults if the stored sort state is malformed.
    }
    return { field: 'posted', order: 'desc' };
  });
  const [approvedSort, setApprovedSort] = useState(() => {
    const saved = sessionStorage.getItem(ADMIN_APPROVED_SORT_KEY);
    if (!saved) return { field: 'approved', order: 'desc' };
    try {
      const parsed = JSON.parse(saved);
      if (parsed?.field && (parsed?.order === 'asc' || parsed?.order === 'desc')) {
        return parsed;
      }
    } catch {
      // Use defaults if the stored sort state is malformed.
    }
    return { field: 'approved', order: 'desc' };
  });
  const [usersSort, setUsersSort] = useState(() => {
    const saved = sessionStorage.getItem(ADMIN_USERS_SORT_KEY);
    if (!saved) return { field: 'registered', order: 'desc' };
    try {
      const parsed = JSON.parse(saved);
      if (parsed?.field && (parsed?.order === 'asc' || parsed?.order === 'desc')) {
        return parsed;
      }
    } catch {
      // Use defaults if the stored sort state is malformed.
    }
    return { field: 'registered', order: 'desc' };
  });

  // Redirect if not admin
  React.useEffect(() => {
    if (!user) {
      navigate('/login');
    } else if (!canAccessAdmin) {
      navigate('/');
      toast.error('You do not have permission to access this page');
    }
  }, [user, canAccessAdmin, navigate]);

  // Restore scroll position when component mounts and handle cleanup
  useEffect(() => {
    const savedScrollPosition = sessionStorage.getItem(ADMIN_SCROLL_POSITION_KEY);

    if (savedScrollPosition) {
      const y = parseInt(savedScrollPosition, 10);
      const targetY = Number.isNaN(y) ? 0 : y;
      let attempts = 0;
      const maxAttempts = 10;

      const restore = () => {
        window.scrollTo(0, targetY);
        attempts += 1;

        // Retry while async table content is still rendering and page height is growing.
        if (
          attempts < maxAttempts &&
          document.documentElement.scrollHeight < targetY + window.innerHeight
        ) {
          requestAnimationFrame(restore);
          return;
        }

        sessionStorage.removeItem(ADMIN_SCROLL_POSITION_KEY);
      };

      requestAnimationFrame(restore);
    }

    // Clean up scroll position and tab state on unmount (when navigating away)
    return () => {
      // Only clear if we're not going to an item detail (indicated by fromAdmin flag still present)
      if (!sessionStorage.getItem('fromAdmin')) {
        sessionStorage.removeItem(ADMIN_SCROLL_POSITION_KEY);
        sessionStorage.removeItem(ADMIN_TAB_KEY);
        sessionStorage.removeItem(ADMIN_TAB_NAME_KEY);
        sessionStorage.removeItem(ADMIN_PENDING_SORT_KEY);
        sessionStorage.removeItem(ADMIN_APPROVED_SORT_KEY);
        sessionStorage.removeItem(ADMIN_USERS_SORT_KEY);
      }
    };
  }, []);

  // Save tab state whenever it changes (including manual tab switches)
  useEffect(() => {
    sessionStorage.setItem(ADMIN_TAB_KEY, activeTab);
    // Also save the display name for the back button
    const displayName = TAB_DISPLAY_NAMES[activeTab] || 'Admin Dashboard';
    sessionStorage.setItem(ADMIN_TAB_NAME_KEY, displayName);
  }, [activeTab]);

  useEffect(() => {
    sessionStorage.setItem(ADMIN_PENDING_SORT_KEY, JSON.stringify(pendingSort));
  }, [pendingSort]);

  useEffect(() => {
    sessionStorage.setItem(ADMIN_APPROVED_SORT_KEY, JSON.stringify(approvedSort));
  }, [approvedSort]);

  useEffect(() => {
    sessionStorage.setItem(ADMIN_USERS_SORT_KEY, JSON.stringify(usersSort));
  }, [usersSort]);

  const [allItems, setAllItems] = React.useState([]);
  const [allUsers, setAllUsers] = React.useState([]);

  React.useEffect(() => {
    if (!user || !canAccessAdmin) return;
    fetchAllListings()
      .then(items => setAllItems(items.map(i => ({ ...i, createdAt: new Date(i.createdAt) }))))
      .catch(() => setAllItems([]));
    fetchAllUsers()
      .then(setAllUsers)
      .catch(() => setAllUsers([]));
    fetchAdminMessages()
      .then(msgs => setAdminMessages(msgs))
      .catch(() => setAdminMessages([]));
  }, [user, canAccessAdmin, refreshKey]);

  React.useEffect(() => {
    if (!user || !canAccessAdmin) return;

    const scheduleFullRefetch = () => {
      clearTimeout(adminListingsRefetchTimerRef.current);
      adminListingsRefetchTimerRef.current = setTimeout(() => {
        setRefreshKey((key) => key + 1);
      }, 400);
    };

    const normalizeListingDates = (listing) => ({
      ...listing,
      createdAt: listing.createdAt instanceof Date ? listing.createdAt : new Date(listing.createdAt),
    });

    const applyLivePatch = (patch) => {
      setAllItems((previousItems) => {
        const normalized = previousItems.map(normalizeListingDates);
        const next = applyListingPatch(normalized, patch);
        const wasKnown = normalized.some((item) => String(item.id) === String(patch.id));
        if (!patch.deleted && !wasKnown) scheduleFullRefetch();
        return next;
      });
    };

    const unsubscribeListing = subscribeListingUpdates(applyLivePatch);

    return () => {
      clearTimeout(adminListingsRefetchTimerRef.current);
      unsubscribeListing();
    };
  }, [user, canAccessAdmin]);

  if (!user || !canAccessAdmin) return null;

  const pendingItems = allItems.filter(item => item.status === 'pending');
  const approvedItems = allItems.filter(item => item.status === 'approved');
  const rejectedItems = allItems.filter(item => item.status === 'rejected');
  const soldItems = allItems.filter(item => item.status === 'sold');

  const getSortValue = (item, field) => {
    switch (field) {
      case 'item':
        return (item.title || '').toLowerCase();
      case 'seller':
        return (item.sellerName || '').toLowerCase();
      case 'price':
        return Number(item.price) || 0;
      case 'category':
        return (item.category || '').toLowerCase();
      case 'posted':
        return item.createdAt ? new Date(item.createdAt).getTime() : 0;
      case 'approved':
        return item.updatedAt ? new Date(item.updatedAt).getTime() : 0;
      default:
        return 0;
    }
  };

  const sortItems = (items, sortConfig) => {
    const direction = sortConfig.order === 'asc' ? 1 : -1;
    return [...items].sort((a, b) => {
      const aValue = getSortValue(a, sortConfig.field);
      const bValue = getSortValue(b, sortConfig.field);
      if (aValue < bValue) return -1 * direction;
      if (aValue > bValue) return 1 * direction;
      return 0;
    });
  };

  const sortedPendingItems = React.useMemo(
    () => sortItems(pendingItems, pendingSort),
    [pendingItems, pendingSort]
  );

  const sortedApprovedItems = React.useMemo(
    () => sortItems(approvedItems, approvedSort),
    [approvedItems, approvedSort]
  );

  const filteredApprovedItems = React.useMemo(() => {
    const q = approvedSearch.trim().toLowerCase().replace(/ /g, '');
    if (!q) return sortedApprovedItems;
    return sortedApprovedItems.filter(item => {
      const titleMatch = (item.title || '').toLowerCase().includes(approvedSearch.trim().toLowerCase());
      const courseMatch = ((item.courseCode || '').toLowerCase().replace(/ /g, '')).includes(q);
      return titleMatch || courseMatch;
    });
  }, [sortedApprovedItems, approvedSearch]);

  const sortedAllItems = React.useMemo(
    () => [...allItems].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [allItems]
  );

  const sortedRejectedItems = React.useMemo(
    () => [...rejectedItems].sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt)),
    [rejectedItems]
  );

  const sortedSoldItems = React.useMemo(
    () => [...soldItems].sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt)),
    [soldItems]
  );

  const handleTableSort = (sortConfig, setSort, field) => {
    setSort((prev) => {
      if (prev.field === field) {
        return { field, order: prev.order === 'asc' ? 'desc' : 'asc' };
      }
      const defaultOrder = field === 'posted' || field === 'approved' ? 'desc' : 'asc';
      return { field, order: defaultOrder };
    });
  };

  const renderSortIndicator = (sortConfig, field) => {
    if (sortConfig.field !== field) return '';
    return sortConfig.order === 'asc' ? ' ↑' : ' ↓';
  };

  const getUserSortValue = (userItem, field) => {
    switch (field) {
      case 'name':
        return (userItem.name || '').toLowerCase();
      case 'email':
        return (userItem.email || '').toLowerCase();
      case 'role':
        return (userItem.role || '').toLowerCase();
      case 'registered':
        return userItem.createdAt ? new Date(userItem.createdAt).getTime() : 0;
      default:
        return '';
    }
  };

  const sortedUsers = React.useMemo(() => {
    const direction = usersSort.order === 'asc' ? 1 : -1;
    return [...allUsers].sort((a, b) => {
      const aValue = getUserSortValue(a, usersSort.field);
      const bValue = getUserSortValue(b, usersSort.field);
      if (aValue < bValue) return -1 * direction;
      if (aValue > bValue) return 1 * direction;
      return 0;
    });
  }, [allUsers, usersSort]);

  const adminTableContainerClass = 'overflow-x-auto rounded-lg border border-gray-200 bg-white';
  const adminTableClass = 'min-w-[1100px] table-fixed border-collapse';
  const adminTableHeaderClass = 'bg-gray-50/80';
  const adminTableHeadBaseClass = 'min-w-0 whitespace-nowrap align-middle font-medium text-gray-700';
  const adminTableCellBaseClass = 'align-top min-w-0 overflow-hidden whitespace-normal';

  // Force re-render when refreshKey changes by using it in data derivation
  const _ = refreshKey;

  // Close dropdown when clicking outside
  React.useEffect(() => {
    const handleClickOutside = () => {
      setOpenDropdown(null);
      setOpenItemDropdown(null);
    };
    if (openDropdown || openItemDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [openDropdown, openItemDropdown]);

  const handleApprove = async (itemId) => {
    try {
      await updateListingStatus(itemId, 'approved');
      toast.success('Item approved successfully');
      setRefreshKey(prev => prev + 1);
    } catch { toast.error('Failed to approve item'); }
  };

  const handleRejectClick = (itemId) => {
    setItemToReject(itemId);
    setRejectionReasons([]);
  };

  const handleRejectConfirm = async () => {
    if (!itemToReject) return;
    if (rejectionReasons.length === 0) {
      toast.error('Please select at least one rejection reason');
      return;
    }
    try {
      await updateListingStatus(itemToReject, 'rejected', rejectionReasons);
      toast.success('Item rejected with reasons provided');
      setItemToReject(null);
      setRejectionReasons([]);
      setRefreshKey(prev => prev + 1);
    } catch { toast.error('Failed to reject item'); }
  };

  const toggleRejectionReason = (reason) => {
    setRejectionReasons(prev =>
      prev.includes(reason)
        ? prev.filter(r => r !== reason)
        : [...prev, reason]
    );
  };

  const handleReturnToReview = async (itemId) => {
    try {
      await updateListingStatus(itemId, 'pending');
      toast.success('Item returned to pending review');
      setItemToReview(null);
      setRefreshKey(prev => prev + 1);
    } catch { toast.error('Failed to return item to review'); }
  };

  const handleDeleteItem = async (itemId) => {
    try {
      await deleteListing(itemId);
      toast.success('Item deleted successfully');
      setItemToDelete(null);
      setRefreshKey(prev => prev + 1);
    } catch { toast.error('Failed to delete item'); }
  };

  const handlePromoteToAdmin = async (userId) => {
    try {
      await promoteUserToAdmin(userId);
      toast.success('User promoted to admin');
      setUserToPromote(null);
      setRefreshKey(prev => prev + 1);
    } catch { toast.error('Failed to promote user'); }
  };

  const handleDemoteFromAdmin = async (userId) => {
    try {
      await demoteUserFromAdmin(userId);
      toast.success('Admin privileges removed');
      setUserToDemote(null);
      setRefreshKey(prev => prev + 1);
    } catch { toast.error('Failed to demote user'); }
  };

  const handleDeleteUser = async (userId) => {
    try {
      await deleteUser(userId);
      toast.success('User deleted');
      setUserToDelete(null);
      setRefreshKey(prev => prev + 1);
    } catch (err) {
      console.error('Delete user error:', err);
      toast.error(err.message || 'Failed to delete user');
    }
  };

  const handleItemClick = (e) => {
    // Save current scroll position and tab state
    sessionStorage.setItem(ADMIN_SCROLL_POSITION_KEY, window.scrollY.toString());
    sessionStorage.setItem(ADMIN_TAB_KEY, activeTab);

    // Save the display name for contextual back button
    const displayName = TAB_DISPLAY_NAMES[activeTab] || 'Admin Dashboard';
    sessionStorage.setItem(ADMIN_TAB_NAME_KEY, displayName);

    // Set flag that user is coming from admin
    sessionStorage.setItem('fromAdmin', 'true');
  };

  const openListingFromAdmin = (itemId, itemData = null) => {
    handleItemClick();
    navigate(`/item/${itemId}`, {
      state: itemData ? { fromAdmin: true, prefetchedItem: itemData } : { fromAdmin: true },
    });
  };

  const stats = {
    totalUsers: allUsers.length,
    adminUsers: allUsers.filter(u => u.role === 'admin').length,
    totalItems: allItems.length,
    rejectedItems: allItems.filter(i => i.status === 'rejected').length,
    soldItems: allItems.filter(i => i.status === 'sold').length,
    pendingApproval: pendingItems.length,
    approvedItems: approvedItems.length,
  };

  return (
    <div className="min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <div className="mb-2 flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-2">
              <ShieldCheck className="h-8 w-8 shrink-0 text-purple-600" />
              <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="shrink-0 text-gray-700 hover:bg-gray-100 hover:text-purple-600"
              aria-label="Open marketplace overview"
              onClick={() => setStatsOverviewOpen(true)}
            >
              <Menu className="h-6 w-6" />
            </Button>
          </div>
          <p className="text-gray-600">Manage users, approve items, and oversee marketplace activity</p>
        </div>

        {/* Stats overview sidebar */}
        <Dialog open={statsOverviewOpen} onOpenChange={setStatsOverviewOpen}>
          <DialogContent className="fixed inset-y-0 right-0 left-auto top-0 flex h-full w-full max-w-sm translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-l p-0 shadow-xl data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100 sm:max-w-md">
            <div className="shrink-0 border-b px-6 py-4 pr-12">
              <DialogHeader className="space-y-1 text-left">
                <DialogTitle>Marketplace Overview</DialogTitle>
                <DialogDescription>
                  Totals across all listings and admin accounts.
                </DialogDescription>
              </DialogHeader>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-6">
            <div className="grid grid-cols-1 gap-4">
              <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => { setStatsOverviewOpen(false); setActiveTab('all-items'); }}>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-600">Total Items</p>
                      <p className="text-3xl font-bold text-gray-900">{stats.totalItems}</p>
                    </div>
                    <Package className="h-8 w-8 text-green-600" />
                  </div>
                </CardContent>
              </Card>
              <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => { setStatsOverviewOpen(false); setActiveTab('rejected'); }}>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-600">Rejected Items</p>
                      <p className="text-3xl font-bold text-gray-900">{stats.rejectedItems}</p>
                    </div>
                    <AlertTriangle className="h-8 w-8 text-red-600" />
                  </div>
                </CardContent>
              </Card>
              <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => { setStatsOverviewOpen(false); setActiveTab('sold'); }}>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-600">Sold Items</p>
                      <p className="text-3xl font-bold text-gray-900">{stats.soldItems}</p>
                    </div>
                    <Package className="h-8 w-8 text-blue-600" />
                  </div>
                </CardContent>
              </Card>
              <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => { setStatsOverviewOpen(false); setActiveTab('users'); }}>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-600">Admin Users</p>
                      <p className="text-3xl font-bold text-gray-900">{stats.adminUsers}</p>
                    </div>
                    <ShieldCheck className="h-8 w-8 text-purple-600" />
                  </div>
                </CardContent>
              </Card>
            </div>
            </div>
          </DialogContent>
        </Dialog>

        <div className="mb-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setActiveTab('pending')}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Pending Approval</p>
                    <p className="text-3xl font-bold text-gray-900">{stats.pendingApproval}</p>
                  </div>
                  <Clock className="h-8 w-8 text-yellow-600" />
                </div>
              </CardContent>
            </Card>

            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setActiveTab('approved')}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Approved Items</p>
                    <p className="text-3xl font-bold text-gray-900">{stats.approvedItems}</p>
                  </div>
                  <CheckCircle className="h-8 w-8 text-green-600" />
                </div>
              </CardContent>
            </Card>

            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setActiveTab('users')}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Users</p>
                    <p className="text-3xl font-bold text-gray-900">{stats.totalUsers}</p>
                  </div>
                  <Users className="h-8 w-8 text-blue-600" />
                </div>
              </CardContent>
            </Card>

            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setActiveTab('messages')}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Support Messages</p>
                    <p className="text-3xl font-bold text-gray-900">
                      {new Set(adminMessages.filter(m => m.senderRole !== 'admin').map(m => m.senderId)).size}
                    </p>
                  </div>
                  <MessageCircle className="h-8 w-8 text-[#442C8B]" />
                </div>
              </CardContent>
            </Card>

          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList>
            <TabsTrigger value="pending">
              Pending Approval
              {stats.pendingApproval > 0 && (
                <Badge className="ml-2 bg-yellow-600">{stats.pendingApproval}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="approved">Approved Items</TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="messages" className="flex items-center gap-1.5">
              <MessageCircle className="h-4 w-4" />
              Messages
              {adminMessages.filter(m => !m.read && m.recipientRole === 'admin').length > 0 && (
                <Badge className="ml-1 bg-red-600 px-1.5 py-0 text-[10px] min-w-[18px] h-[18px] flex items-center justify-center rounded-full">
                  {adminMessages.filter(m => !m.read && m.recipientRole === 'admin').length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          {/* Pending Approval Tab */}
          <TabsContent value="pending">
            <Card>
              <CardHeader>
                <CardTitle>Pending Items</CardTitle>
                <CardDescription>
                  Review and approve or reject item listings
                </CardDescription>
              </CardHeader>
              <CardContent>
                {sortedPendingItems.length > 0 ? (
                  <div className={adminTableContainerClass}>
                    <Table className={adminTableClass}>
                    <TableHeader className={adminTableHeaderClass}>
                      <TableRow>
                        <TableHead className={`${adminTableHeadBaseClass} w-[30%] cursor-pointer hover:bg-gray-100/70`} onClick={() => handleTableSort(pendingSort, setPendingSort, 'item')}>
                          Item{renderSortIndicator(pendingSort, 'item')}
                        </TableHead>
                        <TableHead className={`${adminTableHeadBaseClass} w-[20%] cursor-pointer hover:bg-gray-100/70`} onClick={() => handleTableSort(pendingSort, setPendingSort, 'seller')}>
                          Seller{renderSortIndicator(pendingSort, 'seller')}
                        </TableHead>
                        <TableHead className={`${adminTableHeadBaseClass} w-[9%] cursor-pointer hover:bg-gray-100/70`} onClick={() => handleTableSort(pendingSort, setPendingSort, 'price')}>
                          Price{renderSortIndicator(pendingSort, 'price')}
                        </TableHead>
                        <TableHead className={`${adminTableHeadBaseClass} w-[13%] cursor-pointer hover:bg-gray-100/70`} onClick={() => handleTableSort(pendingSort, setPendingSort, 'category')}>
                          Category{renderSortIndicator(pendingSort, 'category')}
                        </TableHead>
                        <TableHead className={`${adminTableHeadBaseClass} w-[10%] cursor-pointer hover:bg-gray-100/70`} onClick={() => handleTableSort(pendingSort, setPendingSort, 'posted')}>
                          Posted{renderSortIndicator(pendingSort, 'posted')}
                        </TableHead>
                        <TableHead className={`${adminTableHeadBaseClass} w-[18%] min-w-[11rem] text-right`}>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortedPendingItems.map(item => (
                        <TableRow key={item.id} className="cursor-pointer" onClick={() => openListingFromAdmin(item.id, item)}>
                          <TableCell className={`${adminTableCellBaseClass} break-words [overflow-wrap:anywhere]`}>
                            <div className="flex items-start gap-3 min-w-0 max-w-full">
                              <img
                                src={item.images[0]}
                                alt={item.title}
                                className="w-12 h-12 shrink-0 object-cover rounded mt-0.5"
                              />
                              <div className="min-w-0 flex-1 overflow-hidden">
                                <div className="font-medium break-words [overflow-wrap:anywhere]">{item.title}</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className={`${adminTableCellBaseClass} break-words [overflow-wrap:anywhere]`}>
                            <div>
                              <div className="font-medium break-words [overflow-wrap:anywhere]">{item.sellerName}</div>
                              <div className="text-sm text-gray-500 break-all">{item.sellerEmail}</div>
                            </div>
                          </TableCell>
                          <TableCell className={`${adminTableCellBaseClass} whitespace-nowrap font-semibold tabular-nums`}>{formatUsdPrice(item.price)}</TableCell>
                          <TableCell className={`${adminTableCellBaseClass} break-words [overflow-wrap:anywhere]`}>
                            <Badge variant="secondary" className="inline-flex max-w-full min-w-0 shrink whitespace-normal break-words [overflow-wrap:anywhere] h-auto min-h-7 items-start justify-start overflow-hidden py-1 text-left leading-snug">
                              {item.category}
                            </Badge>
                          </TableCell>
                          <TableCell className={`${adminTableCellBaseClass} break-words`}>{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—'}</TableCell>
                          <TableCell className={`${adminTableCellBaseClass} cursor-default text-right`} onClick={(e) => e.stopPropagation()}>
                            <div className="flex justify-end items-center gap-1.5">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                title="View"
                                aria-label="View listing"
                                onClick={() => openListingFromAdmin(item.id, item)}
                                className="text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                              >
                                <Eye />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                title="Approve"
                                aria-label="Approve listing"
                                onClick={() => setItemToApprove(item.id)}
                                className="text-green-600 hover:bg-green-50 hover:text-green-700"
                              >
                                <CheckCircle />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                title="Reject"
                                aria-label="Reject listing"
                                onClick={() => handleRejectClick(item.id)}
                                className="text-red-600 hover:bg-red-50 hover:text-red-700"
                              >
                                <XCircle />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <Clock className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">No pending items</h3>
                    <p className="text-gray-600">All items have been reviewed</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Approved Items Tab */}
          <TabsContent value="approved">
            <Card>
              <CardHeader>
                <CardTitle>Approved Items</CardTitle>
                <CardDescription>
                  All active listings on the marketplace
                </CardDescription>
                <div className="relative mt-2 max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search title or course code…"
                    value={approvedSearch}
                    onChange={(e) => setApprovedSearch(e.target.value)}
                    className="h-9 w-full rounded-md border border-gray-200 bg-white pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#442C8B] focus:outline-none focus:ring-1 focus:ring-[#442C8B]"
                  />
                </div>
              </CardHeader>
              <CardContent>
                {filteredApprovedItems.length > 0 ? (
                  <div className={adminTableContainerClass}>
                    <Table className={adminTableClass}>
                    <TableHeader className={adminTableHeaderClass}>
                      <TableRow>
                        <TableHead className={`${adminTableHeadBaseClass} w-[30%] cursor-pointer hover:bg-gray-100/70`} onClick={() => handleTableSort(approvedSort, setApprovedSort, 'item')}>
                          Item{renderSortIndicator(approvedSort, 'item')}
                        </TableHead>
                        <TableHead className={`${adminTableHeadBaseClass} w-[20%] cursor-pointer hover:bg-gray-100/70`} onClick={() => handleTableSort(approvedSort, setApprovedSort, 'seller')}>
                          Seller{renderSortIndicator(approvedSort, 'seller')}
                        </TableHead>
                        <TableHead className={`${adminTableHeadBaseClass} w-[9%] cursor-pointer hover:bg-gray-100/70`} onClick={() => handleTableSort(approvedSort, setApprovedSort, 'price')}>
                          Price{renderSortIndicator(approvedSort, 'price')}
                        </TableHead>
                        <TableHead className={`${adminTableHeadBaseClass} w-[13%] cursor-pointer hover:bg-gray-100/70`} onClick={() => handleTableSort(approvedSort, setApprovedSort, 'category')}>
                          Category{renderSortIndicator(approvedSort, 'category')}
                        </TableHead>
                        <TableHead className={`${adminTableHeadBaseClass} w-[10%] cursor-pointer hover:bg-gray-100/70`} onClick={() => handleTableSort(approvedSort, setApprovedSort, 'approved')}>
                          Approved{renderSortIndicator(approvedSort, 'approved')}
                        </TableHead>
                        <TableHead className={`${adminTableHeadBaseClass} w-[18%] min-w-[11rem] text-right`}>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredApprovedItems.map(item => (
                        <TableRow key={item.id} className="cursor-pointer" onClick={() => openListingFromAdmin(item.id, item)}>
                          <TableCell className={`${adminTableCellBaseClass} break-words [overflow-wrap:anywhere]`}>
                            <div className="flex items-start gap-3 min-w-0 max-w-full">
                              <img
                                src={item.images[0]}
                                alt={item.title}
                                className="w-12 h-12 shrink-0 object-cover rounded mt-0.5"
                              />
                              <div className="min-w-0 flex-1 overflow-hidden">
                                <div className="font-medium break-words [overflow-wrap:anywhere]">{item.title}</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className={`${adminTableCellBaseClass} break-words [overflow-wrap:anywhere]`}>
                            <div>
                              <div className="font-medium break-words [overflow-wrap:anywhere]">{item.sellerName}</div>
                              <div className="text-sm text-gray-500 break-all">{item.sellerEmail}</div>
                            </div>
                          </TableCell>
                          <TableCell className={`${adminTableCellBaseClass} whitespace-nowrap font-semibold tabular-nums`}>{formatUsdPrice(item.price)}</TableCell>
                          <TableCell className={`${adminTableCellBaseClass} break-words [overflow-wrap:anywhere]`}>
                            <Badge variant="secondary" className="inline-flex max-w-full min-w-0 shrink whitespace-normal break-words [overflow-wrap:anywhere] h-auto min-h-7 items-start justify-start overflow-hidden py-1 text-left leading-snug">
                              {item.category}
                            </Badge>
                          </TableCell>
                          <TableCell className={`${adminTableCellBaseClass} break-words`}>{item.updatedAt ? new Date(item.updatedAt).toLocaleDateString() : '—'}</TableCell>
                          <TableCell className={`${adminTableCellBaseClass} cursor-default text-right`} onClick={(e) => e.stopPropagation()}>
                            <div className="flex justify-end items-center gap-1.5">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                title="View"
                                aria-label="View listing"
                                onClick={() => openListingFromAdmin(item.id, item)}
                                className="text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                              >
                                <Eye />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                title="Return to Review"
                                aria-label="Return to review"
                                onClick={() => setItemToReview(item.id)}
                                className="text-yellow-600 hover:bg-yellow-50 hover:text-yellow-700"
                              >
                                <RotateCcw />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                title="Reject"
                                aria-label="Reject listing"
                                onClick={() => handleRejectClick(item.id)}
                                className="text-red-600 hover:bg-red-50 hover:text-red-700"
                              >
                                <XCircle />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      {approvedSearch.trim() ? 'No matching items' : 'No approved items'}
                    </h3>
                    <p className="text-gray-600">
                      {approvedSearch.trim() ? 'Try a different search term' : 'Approved items will appear here'}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Users Tab */}
          <TabsContent value="users">
            <Card>
              <CardHeader>
                <CardTitle>Registered Users</CardTitle>
                <CardDescription>
                  Manage all users registered in the marketplace
                </CardDescription>
              </CardHeader>
              <CardContent>
                {allUsers.length === 0 ? (
                  <div className="text-center py-12">
                    <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">No users found</h3>
                    <p className="text-gray-600">No registered users yet.</p>
                  </div>
                ) : (
                  <div className={adminTableContainerClass}>
                    <Table className={adminTableClass}>
                      <TableHeader className={adminTableHeaderClass}>
                        <TableRow>
                          <TableHead
                            className={`${adminTableHeadBaseClass} w-[22%] cursor-pointer hover:bg-gray-100/70`}
                            onClick={() => handleTableSort(usersSort, setUsersSort, 'name')}
                          >
                            Name{renderSortIndicator(usersSort, 'name')}
                          </TableHead>
                          <TableHead
                            className={`${adminTableHeadBaseClass} w-[34%] cursor-pointer hover:bg-gray-100/70`}
                            onClick={() => handleTableSort(usersSort, setUsersSort, 'email')}
                          >
                            Email{renderSortIndicator(usersSort, 'email')}
                          </TableHead>
                          <TableHead
                            className={`${adminTableHeadBaseClass} w-[12%] cursor-pointer hover:bg-gray-100/70`}
                            onClick={() => handleTableSort(usersSort, setUsersSort, 'role')}
                          >
                            Role{renderSortIndicator(usersSort, 'role')}
                          </TableHead>
                          <TableHead
                            className={`${adminTableHeadBaseClass} w-[14%] cursor-pointer hover:bg-gray-100/70`}
                            onClick={() => handleTableSort(usersSort, setUsersSort, 'registered')}
                          >
                            Registered{renderSortIndicator(usersSort, 'registered')}
                          </TableHead>
                          <TableHead className={`${adminTableHeadBaseClass} w-[18%] min-w-[11rem] text-right`}>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sortedUsers.map(userItem => (
                          <TableRow key={userItem.id}>
                            <TableCell className={`${adminTableCellBaseClass} break-words [overflow-wrap:anywhere] font-medium`}>{userItem.name}</TableCell>
                            <TableCell className={`${adminTableCellBaseClass} text-gray-600 break-all`}>{userItem.email}</TableCell>
                            <TableCell className={adminTableCellBaseClass}>
                              {userItem.role === 'admin' ? (
                                <Badge className="bg-purple-600">
                                  <ShieldCheck className="h-3 w-3 mr-1" />
                                  Admin
                                </Badge>
                              ) : (
                                <Badge variant="secondary">Member</Badge>
                              )}
                            </TableCell>
                            <TableCell className={`${adminTableCellBaseClass} text-gray-600 whitespace-nowrap`}>
                              {new Date(userItem.createdAt).toLocaleDateString()}
                            </TableCell>
                            <TableCell className={`${adminTableCellBaseClass} text-right`}>
                              <div className="flex justify-end items-center gap-1.5">
                                {userItem.id !== user.id && (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    title="Message User"
                                    aria-label="Send message to user"
                                    onClick={() => { setMessageUserTarget(userItem); setAdminMessageText(''); }}
                                    className="text-[#442C8B] hover:bg-purple-50 hover:text-purple-700"
                                  >
                                    <MessageCircle />
                                  </Button>
                                )}
                                {userItem.role !== 'admin' && (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    title="Elevate to Admin"
                                    aria-label="Elevate to admin"
                                    onClick={() => setUserToPromote(userItem.id)}
                                    className="text-purple-600 hover:bg-purple-50 hover:text-purple-700"
                                  >
                                    <ShieldPlus />
                                  </Button>
                                )}
                                {userItem.role === 'admin' && userItem.id !== user.id && (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    title="Remove Admin"
                                    aria-label="Remove admin role"
                                    onClick={() => setUserToDemote(userItem.id)}
                                    className="text-orange-600 hover:bg-orange-50 hover:text-orange-700"
                                  >
                                    <ShieldOff />
                                  </Button>
                                )}
                                {userItem.id !== user.id && (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    title="Delete User"
                                    aria-label="Delete user"
                                    onClick={() => setUserToDelete(userItem.id)}
                                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                                  >
                                    <UserX />
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Support Messages Tab */}
          <TabsContent value="messages">
            {(() => {
              // Build source-separated conversations
              const convMap = new Map();
              const sortedMsgs = [...adminMessages].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

              // Pass 1: each prefixed message starts its own conversation (keyed by msg.id)
              sortedMsgs.forEach(msg => {
                if (msg.senderRole === 'admin') return;
                const { label: srcLabel } = parseMessageSource(msg.content);
                if (!srcLabel) return;
                const key = `${msg.senderId}-${srcLabel}-${msg.id}`;
                convMap.set(key, { key, otherId: msg.senderId, otherName: msg.senderName, source: srcLabel, messages: [msg] });
              });

              // Pass 2: assign all other messages (follow-up user messages, admin replies) to the
              // most recently active conversation for that user, by timestamp
              const assignToConv = (msg, userId) => {
                const candidates = Array.from(convMap.values()).filter(c => c.otherId === userId);
                if (!candidates.length) return;
                const target = candidates
                  .filter(c => {
                    const last = c.messages.at(-1);
                    return last && new Date(last.createdAt) <= new Date(msg.createdAt);
                  })
                  .sort((a, b) => new Date(b.messages.at(-1).createdAt) - new Date(a.messages.at(-1).createdAt))[0]
                  || candidates.sort((a, b) => new Date(b.messages.at(-1)?.createdAt) - new Date(a.messages.at(-1)?.createdAt))[0];
                if (target) target.messages.push(msg);
              };

              sortedMsgs.forEach(msg => {
                const { label: srcLabel } = parseMessageSource(msg.content);
                if (msg.senderRole !== 'admin' && srcLabel) return; // already in pass 1
                const userId = msg.senderRole === 'admin' ? msg.recipientId : msg.senderId;
                assignToConv(msg, userId);
              });

              const allConvList = Array.from(convMap.values())
                .map(c => ({ ...c, messages: c.messages.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)) }))
                .sort((a, b) => new Date(b.messages.at(-1)?.createdAt) - new Date(a.messages.at(-1)?.createdAt));
              const convList = allConvList.filter(c => showArchived ? archivedConvKeys.has(c.key) : !archivedConvKeys.has(c.key));
              const selectedConv = allConvList.find(c => c.key === selectedConvKey) || null;

              return (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-[600px]">
                  {/* Conversation list */}
                  <Card className="md:col-span-1 flex flex-col overflow-hidden">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">{showArchived ? 'Archived' : 'Conversations'}</CardTitle>
                        <Button variant="ghost" size="sm" className="text-xs text-gray-500 h-7 px-2" onClick={() => { setShowArchived(p => !p); setSelectedConvKey(null); }}>
                          {showArchived ? 'Active' : 'Archived'}
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="flex-1 overflow-y-auto p-2 space-y-1">
                      {convList.length === 0 ? (
                        <div className="text-center py-8 text-gray-500 text-sm">No messages yet</div>
                      ) : convList.map(conv => {
                        const latest = conv.messages.at(-1);
                        const unread = conv.messages.filter(m => !m.read && m.recipientRole === 'admin').length;
                        const isSelected = selectedConvKey === conv.key;
                        return (
                          <button
                            key={conv.key}
                            onClick={() => {
                              setSelectedConvKey(conv.key);
                              setReplyText('');
                              conv.messages
                                .filter(m => !m.read && m.recipientRole === 'admin')
                                .forEach(m => markMessageAsRead(m.id).catch(() => {}));
                              setAdminMessages(prev => prev.map(m =>
                                conv.messages.some(cm => cm.id === m.id) ? { ...m, read: true } : m
                              ));
                            }}
                            className={`w-full text-left rounded-lg p-3 transition-colors ${isSelected ? 'bg-[#442C8B] text-white' : 'hover:bg-gray-100'}`}
                          >
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <span className={`font-semibold text-sm truncate ${isSelected ? 'text-white' : 'text-gray-900'}`}>
                                {conv.otherName}
                                <span className={`font-normal ml-1 text-xs ${isSelected ? 'text-purple-200' : 'text-gray-500'}`}>
                                  ({conv.source})
                                </span>
                              </span>
                              {unread > 0 && <Badge className="bg-red-600 text-[10px] px-1.5 shrink-0">{unread}</Badge>}
                            </div>
                            <p className={`text-xs truncate ${isSelected ? 'text-purple-200' : 'text-gray-500'}`}>
                              {latest ? parseMessageSource(latest.content).body : ''}
                            </p>
                          </button>
                        );
                      })}
                    </CardContent>
                  </Card>

                  {/* Message thread + reply */}
                  <Card className="md:col-span-2 flex flex-col overflow-hidden">
                    {!selectedConv ? (
                      <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">
                        Select a conversation to view messages
                      </div>
                    ) : (
                      <>
                        <CardHeader className="pb-3 border-b">
                          <div className="flex items-center justify-between">
                            <CardTitle className="text-base">
                              {selectedConv.otherName}
                              <span className="text-sm font-normal text-gray-500 ml-1">({selectedConv.source})</span>
                            </CardTitle>
                            {!archivedConvKeys.has(selectedConv.key) ? (
                              <Button variant="outline" size="sm" className="text-xs h-7" onClick={() => archiveConv(selectedConv.key)}>
                                Archive
                              </Button>
                            ) : (
                              <Button variant="outline" size="sm" className="text-xs h-7" onClick={() => {
                                setArchivedConvKeys(prev => {
                                  const next = new Set(prev);
                                  next.delete(selectedConv.key);
                                  localStorage.setItem('admin-archived-convs', JSON.stringify([...next]));
                                  return next;
                                });
                              }}>
                                Unarchive
                              </Button>
                            )}
                          </div>
                        </CardHeader>
                        <div className="flex-1 overflow-y-auto p-4 space-y-3">
                          {selectedConv.messages.map(msg => {
                            const isAdmin = msg.senderRole === 'admin';
                            return (
                              <div key={msg.id} className={`flex ${isAdmin ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-[75%] rounded-lg px-3 py-2 text-sm ${isAdmin ? 'bg-[#442C8B] text-white' : 'bg-gray-100 text-gray-900'}`}>
                                  <p className="whitespace-pre-wrap">{parseMessageSource(msg.content).body}</p>
                                  <p className={`text-[10px] mt-1 ${isAdmin ? 'text-purple-200' : 'text-gray-400'}`}>
                                    {new Date(msg.createdAt).toLocaleString()}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        {archivedConvKeys.has(selectedConv.key) && (
                          <div className="p-3 border-t text-center text-xs text-gray-400">This conversation is archived.</div>
                        )}
                        {!archivedConvKeys.has(selectedConv.key) && <div className="p-3 border-t flex gap-2">
                          <textarea
                            className="flex-1 rounded-md border border-gray-300 p-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-purple-400"
                            rows={2}
                            placeholder="Type a reply..."
                            value={replyText}
                            onChange={e => setReplyText(e.target.value)}
                            onKeyDown={async e => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                if (!replyText.trim() || replySending) return;
                                setReplySending(true);
                                try {
                                  const msg = await sendAdminReply({ adminId: user.id, recipientId: selectedConv.otherId, content: replyText.trim() });
                                  setAdminMessages(prev => [...prev, msg]);
                                  setReplyText('');
                                } catch { toast.error('Failed to send reply'); }
                                finally { setReplySending(false); }
                              }
                            }}
                          />
                          <Button
                            disabled={!replyText.trim() || replySending}
                            onClick={async () => {
                              if (!replyText.trim() || replySending) return;
                              setReplySending(true);
                              try {
                                const msg = await sendAdminReply({ adminId: user.id, recipientId: selectedConv.otherId, content: replyText.trim() });
                                setAdminMessages(prev => [...prev, msg]);
                                setReplyText('');
                              } catch { toast.error('Failed to send reply'); }
                              finally { setReplySending(false); }
                            }}
                            className="bg-[#442C8B] hover:bg-[#2E1D6A] self-end"
                          >
                            {replySending ? '...' : 'Send'}
                          </Button>
                        </div>}
                      </>
                    )}
                  </Card>
                </div>
              );
            })()}
          </TabsContent>

          {/* All Items Tab (hidden — accessed via Total Items stat card) */}
          <TabsContent value="all-items">
            <Card>
              <CardHeader>
                <CardTitle>All Items</CardTitle>
                <CardDescription>Every listing across all statuses</CardDescription>
              </CardHeader>
              <CardContent>
                {sortedAllItems.length > 0 ? (
                  <div className={adminTableContainerClass}>
                    <Table className={adminTableClass}>
                      <TableHeader className={adminTableHeaderClass}>
                        <TableRow>
                          <TableHead className={`${adminTableHeadBaseClass} w-[28%]`}>Item</TableHead>
                          <TableHead className={`${adminTableHeadBaseClass} w-[20%]`}>Seller</TableHead>
                          <TableHead className={`${adminTableHeadBaseClass} w-[9%]`}>Price</TableHead>
                          <TableHead className={`${adminTableHeadBaseClass} w-[13%]`}>Category</TableHead>
                          <TableHead className={`${adminTableHeadBaseClass} w-[12%]`}>Status</TableHead>
                          <TableHead className={`${adminTableHeadBaseClass} w-[10%]`}>Posted</TableHead>
                          <TableHead className={`${adminTableHeadBaseClass} w-[8%] min-w-[4rem] text-right`}>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sortedAllItems.map(item => (
                          <TableRow key={item.id} className="cursor-pointer" onClick={() => openListingFromAdmin(item.id, item)}>
                            <TableCell className={`${adminTableCellBaseClass} break-words [overflow-wrap:anywhere]`}>
                              <div className="flex items-start gap-3 min-w-0 max-w-full">
                                <img src={item.images[0]} alt={item.title} className="w-12 h-12 shrink-0 object-cover rounded mt-0.5" />
                                <div className="min-w-0 flex-1 overflow-hidden">
                                  <div className="font-medium break-words [overflow-wrap:anywhere]">{item.title}</div>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className={`${adminTableCellBaseClass} break-words [overflow-wrap:anywhere]`}>
                              <div className="font-medium break-words [overflow-wrap:anywhere]">{item.sellerName}</div>
                            </TableCell>
                            <TableCell className={`${adminTableCellBaseClass} whitespace-nowrap font-semibold tabular-nums`}>{formatUsdPrice(item.price)}</TableCell>
                            <TableCell className={`${adminTableCellBaseClass} break-words [overflow-wrap:anywhere]`}>
                              <Badge variant="secondary" className="inline-flex max-w-full min-w-0 shrink whitespace-normal break-words [overflow-wrap:anywhere] h-auto min-h-7 items-start justify-start overflow-hidden py-1 text-left leading-snug">{item.category}</Badge>
                            </TableCell>
                            <TableCell className={adminTableCellBaseClass}>
                              <Badge className={item.status === 'approved' ? 'bg-green-600' : item.status === 'pending' ? 'bg-yellow-600' : item.status === 'rejected' ? 'bg-red-600' : 'bg-gray-600'}>
                                {item.status === 'pending' ? 'Pending' : item.status === 'approved' ? 'Approved' : item.status === 'rejected' ? 'Rejected' : 'Sold'}
                              </Badge>
                            </TableCell>
                            <TableCell className={`${adminTableCellBaseClass} break-words`}>{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—'}</TableCell>
                            <TableCell className={`${adminTableCellBaseClass} cursor-default text-right`} onClick={(e) => e.stopPropagation()}>
                              <Button type="button" variant="ghost" size="icon" title="View" aria-label="View listing" onClick={() => openListingFromAdmin(item.id, item)} className="text-gray-600 hover:bg-gray-100 hover:text-gray-900"><Eye /></Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">No items found</h3>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Rejected Items Tab (hidden — accessed via Rejected Items stat card) */}
          <TabsContent value="rejected">
            <Card>
              <CardHeader>
                <CardTitle>Rejected Items</CardTitle>
                <CardDescription>Listings that have been rejected by admins</CardDescription>
              </CardHeader>
              <CardContent>
                {sortedRejectedItems.length > 0 ? (
                  <div className={adminTableContainerClass}>
                    <Table className={adminTableClass}>
                      <TableHeader className={adminTableHeaderClass}>
                        <TableRow>
                          <TableHead className={`${adminTableHeadBaseClass} w-[30%]`}>Item</TableHead>
                          <TableHead className={`${adminTableHeadBaseClass} w-[20%]`}>Seller</TableHead>
                          <TableHead className={`${adminTableHeadBaseClass} w-[9%]`}>Price</TableHead>
                          <TableHead className={`${adminTableHeadBaseClass} w-[13%]`}>Category</TableHead>
                          <TableHead className={`${adminTableHeadBaseClass} w-[10%]`}>Rejected</TableHead>
                          <TableHead className={`${adminTableHeadBaseClass} w-[18%] min-w-[4rem] text-right`}>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sortedRejectedItems.map(item => (
                          <TableRow key={item.id} className="cursor-pointer" onClick={() => openListingFromAdmin(item.id, item)}>
                            <TableCell className={`${adminTableCellBaseClass} break-words [overflow-wrap:anywhere]`}>
                              <div className="flex items-start gap-3 min-w-0 max-w-full">
                                <img src={item.images[0]} alt={item.title} className="w-12 h-12 shrink-0 object-cover rounded mt-0.5" />
                                <div className="min-w-0 flex-1 overflow-hidden">
                                  <div className="font-medium break-words [overflow-wrap:anywhere]">{item.title}</div>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className={`${adminTableCellBaseClass} break-words [overflow-wrap:anywhere]`}>
                              <div>
                                <div className="font-medium break-words [overflow-wrap:anywhere]">{item.sellerName}</div>
                                <div className="text-sm text-gray-500 break-all">{item.sellerEmail}</div>
                              </div>
                            </TableCell>
                            <TableCell className={`${adminTableCellBaseClass} whitespace-nowrap font-semibold tabular-nums`}>{formatUsdPrice(item.price)}</TableCell>
                            <TableCell className={`${adminTableCellBaseClass} break-words [overflow-wrap:anywhere]`}>
                              <Badge variant="secondary" className="inline-flex max-w-full min-w-0 shrink whitespace-normal break-words [overflow-wrap:anywhere] h-auto min-h-7 items-start justify-start overflow-hidden py-1 text-left leading-snug">{item.category}</Badge>
                            </TableCell>
                            <TableCell className={`${adminTableCellBaseClass} break-words`}>{item.updatedAt ? new Date(item.updatedAt).toLocaleDateString() : '—'}</TableCell>
                            <TableCell className={`${adminTableCellBaseClass} cursor-default text-right`} onClick={(e) => e.stopPropagation()}>
                              <Button type="button" variant="ghost" size="icon" title="View" aria-label="View listing" onClick={() => openListingFromAdmin(item.id, item)} className="text-gray-600 hover:bg-gray-100 hover:text-gray-900"><Eye /></Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <AlertTriangle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">No rejected items</h3>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Sold Items Tab (hidden — accessed via Sold Items stat card) */}
          <TabsContent value="sold">
            <Card>
              <CardHeader>
                <CardTitle>Sold Items</CardTitle>
                <CardDescription>Listings that have been marked as sold</CardDescription>
              </CardHeader>
              <CardContent>
                {sortedSoldItems.length > 0 ? (
                  <div className={adminTableContainerClass}>
                    <Table className={adminTableClass}>
                      <TableHeader className={adminTableHeaderClass}>
                        <TableRow>
                          <TableHead className={`${adminTableHeadBaseClass} w-[30%]`}>Item</TableHead>
                          <TableHead className={`${adminTableHeadBaseClass} w-[20%]`}>Seller</TableHead>
                          <TableHead className={`${adminTableHeadBaseClass} w-[9%]`}>Price</TableHead>
                          <TableHead className={`${adminTableHeadBaseClass} w-[13%]`}>Category</TableHead>
                          <TableHead className={`${adminTableHeadBaseClass} w-[10%]`}>Sold</TableHead>
                          <TableHead className={`${adminTableHeadBaseClass} w-[18%] min-w-[4rem] text-right`}>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sortedSoldItems.map(item => (
                          <TableRow key={item.id} className="cursor-pointer" onClick={() => openListingFromAdmin(item.id, item)}>
                            <TableCell className={`${adminTableCellBaseClass} break-words [overflow-wrap:anywhere]`}>
                              <div className="flex items-start gap-3 min-w-0 max-w-full">
                                <img src={item.images[0]} alt={item.title} className="w-12 h-12 shrink-0 object-cover rounded mt-0.5" />
                                <div className="min-w-0 flex-1 overflow-hidden">
                                  <div className="font-medium break-words [overflow-wrap:anywhere]">{item.title}</div>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className={`${adminTableCellBaseClass} break-words [overflow-wrap:anywhere]`}>
                              <div>
                                <div className="font-medium break-words [overflow-wrap:anywhere]">{item.sellerName}</div>
                                <div className="text-sm text-gray-500 break-all">{item.sellerEmail}</div>
                              </div>
                            </TableCell>
                            <TableCell className={`${adminTableCellBaseClass} whitespace-nowrap font-semibold tabular-nums`}>{formatUsdPrice(item.price)}</TableCell>
                            <TableCell className={`${adminTableCellBaseClass} break-words [overflow-wrap:anywhere]`}>
                              <Badge variant="secondary" className="inline-flex max-w-full min-w-0 shrink whitespace-normal break-words [overflow-wrap:anywhere] h-auto min-h-7 items-start justify-start overflow-hidden py-1 text-left leading-snug">{item.category}</Badge>
                            </TableCell>
                            <TableCell className={`${adminTableCellBaseClass} break-words`}>{item.updatedAt ? new Date(item.updatedAt).toLocaleDateString() : '—'}</TableCell>
                            <TableCell className={`${adminTableCellBaseClass} cursor-default text-right`} onClick={(e) => e.stopPropagation()}>
                              <Button type="button" variant="ghost" size="icon" title="View" aria-label="View listing" onClick={() => openListingFromAdmin(item.id, item)} className="text-gray-600 hover:bg-gray-100 hover:text-gray-900"><Eye /></Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">No sold items yet</h3>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Rejection Dialog */}
        <AlertDialog open={!!itemToReject} onOpenChange={(open) => { if (!open) { setItemToReject(null); setRejectionReasons([]); } }}>
          <AlertDialogContent className="max-w-md">
            <AlertDialogHeader>
              <AlertDialogTitle>Reject Item Listing</AlertDialogTitle>
              <AlertDialogDescription>
                Please select one or more reasons for rejecting this item. The seller will be notified.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-4 py-4">
              {REJECTION_REASONS.map((reason) => (
                <div key={reason} className="flex items-center space-x-2">
                  <Checkbox
                    id={reason}
                    checked={rejectionReasons.includes(reason)}
                    onCheckedChange={() => toggleRejectionReason(reason)}
                  />
                  <Label
                    htmlFor={reason}
                    className="text-sm font-normal cursor-pointer"
                  >
                    {reason}
                  </Label>
                </div>
              ))}
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleRejectConfirm}
                disabled={rejectionReasons.length === 0}
                className="bg-red-600 hover:bg-red-700 disabled:opacity-50"
              >
                Reject Item
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={!!itemToApprove} onOpenChange={() => setItemToApprove(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Approve Item?</AlertDialogTitle>
              <AlertDialogDescription>
                This will make the listing visible in the marketplace immediately.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => itemToApprove && handleApprove(itemToApprove)}
                className="bg-green-600 hover:bg-green-700"
              >
                Approve
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={!!itemToDelete} onOpenChange={() => setItemToDelete(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Item?</AlertDialogTitle>
              <AlertDialogDescription>
                This action cannot be undone. This will permanently delete the item from the marketplace.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => itemToDelete && handleDeleteItem(itemToDelete)}
                className="bg-red-600 hover:bg-red-700"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Remove Admin Confirmation Dialog */}
        <AlertDialog open={!!userToDemote} onOpenChange={() => setUserToDemote(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remove Admin Privileges?</AlertDialogTitle>
              <AlertDialogDescription>
                This will downgrade the user from admin to member. They will lose access to the admin panel immediately.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => userToDemote && handleDemoteFromAdmin(userToDemote)}
                className="bg-orange-600 hover:bg-orange-700"
              >
                Remove Admin
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Promote to Admin Confirmation Dialog */}
        <AlertDialog open={!!userToPromote} onOpenChange={() => setUserToPromote(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Elevate User to Admin?</AlertDialogTitle>
              <AlertDialogDescription>
                This will grant full admin privileges to this user — they will be able to approve, reject, and delete listings, and manage all users. This action cannot be undone from the dashboard.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => userToPromote && handlePromoteToAdmin(userToPromote)}
                className="bg-purple-600 hover:bg-purple-700"
              >
                Yes, Elevate to Admin
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Return to Review Confirmation Dialog */}
        <AlertDialog open={!!itemToReview} onOpenChange={() => setItemToReview(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Return Item to Review?</AlertDialogTitle>
              <AlertDialogDescription>
                This will move the item back to pending status. It will be removed from the active marketplace and queued for re-review.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => itemToReview && handleReturnToReview(itemToReview)}
                className="bg-yellow-600 hover:bg-yellow-700"
              >
                Return to Review
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Message User Dialog */}
        <Dialog open={!!messageUserTarget} onOpenChange={(open) => { if (!open) { setMessageUserTarget(null); setAdminMessageText(''); } }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Message User</DialogTitle>
              <DialogDescription>
                Send a direct message to {messageUserTarget?.name}. It will appear in their Messages tab labeled "Message from Admin".
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <textarea
                className="w-full rounded-md border border-gray-300 p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-purple-400"
                rows={5}
                placeholder="Write your message…"
                value={adminMessageText}
                onChange={(e) => setAdminMessageText(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => { setMessageUserTarget(null); setAdminMessageText(''); }}>Cancel</Button>
              <Button
                disabled={adminMessageSending || !adminMessageText.trim()}
                onClick={async () => {
                  if (!messageUserTarget || !adminMessageText.trim()) return;
                  setAdminMessageSending(true);
                  try {
                    await sendAdminReply({ adminId: user.id, recipientId: messageUserTarget.id, content: `[Admin Message]\n${adminMessageText.trim()}` });
                    toast.success(`Message sent to ${messageUserTarget.name}`);
                    setMessageUserTarget(null);
                    setAdminMessageText('');
                  } catch {
                    toast.error('Failed to send message');
                  } finally {
                    setAdminMessageSending(false);
                  }
                }}
              >
                <Send className="h-4 w-4 mr-2" />
                {adminMessageSending ? 'Sending…' : 'Send'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Delete User Confirmation Dialog */}
        <AlertDialog open={!!userToDelete} onOpenChange={() => setUserToDelete(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete User?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete the user account along with all their listings, messages, and associated data. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => userToDelete && handleDeleteUser(userToDelete)}
                className="bg-red-600 hover:bg-red-700"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
