export const getDashboardRole = (dashboardRole) => (
  dashboardRole === 'seller' ? 'seller' : 'buyer'
);

export const getRoleContext = (user, dashboardRole = 'buyer') => {
  const isGuest = !user;
  const isAdmin = user?.role === 'admin';
  const normalizedDashboardRole = getDashboardRole(dashboardRole);
  const isBuyer = Boolean(user) && !isAdmin && normalizedDashboardRole === 'buyer';
  const isSeller = Boolean(user) && !isAdmin && normalizedDashboardRole === 'seller';

  return {
    isGuest,
    isAdmin,
    isBuyer,
    isSeller,
    dashboardRole: normalizedDashboardRole,
  };
};

export const getCapabilities = (roleContext) => ({
  canUseMarketplace: !roleContext.isAdmin,
  canAccessAdmin: roleContext.isAdmin,
  canModerateItems: roleContext.isAdmin,
  canModerateUsers: roleContext.isAdmin,
  canUseDashboard: !roleContext.isGuest && !roleContext.isAdmin,
  canPostItems: !roleContext.isAdmin,
  canUseWishlist: !roleContext.isGuest && !roleContext.isAdmin,
  canMessageMarketplaceUsers: !roleContext.isGuest && !roleContext.isAdmin,
  canShopListings: !roleContext.isAdmin,
});
