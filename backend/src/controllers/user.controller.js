const userService = require('../services/user.service');

const getAllUsers = async (req, res) => {
  try {
    const users = await userService.getAllUsers();
    res.json(users);
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
};

const deleteUser = async (req, res) => {
  try {
    await userService.deleteUser(req.params.id);
    res.json({ success: true });
  } catch (err) {
    console.error('Delete user error:', err);
    res.status(500).json({ error: 'Failed to delete user' });
  }
};

const updateUser = async (req, res) => {
  try {
    const { displayName } = req.body;
    if (!displayName || !displayName.trim()) {
      return res.status(400).json({ error: 'displayName is required' });
    }
    const user = await userService.updateUser(req.params.id, displayName.trim());
    res.json(user);
  } catch (err) {
    console.error('Update user error:', err);
    res.status(err.status || 500).json({ error: err.message || 'Failed to update user' });
  }
};

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'currentPassword and newPassword are required' });
    }
    await userService.changePassword(req.params.id, currentPassword, newPassword);
    res.json({ success: true });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(err.status || 500).json({ error: err.message || 'Failed to change password' });
  }
};

const promoteToAdmin = async (req, res) => {
  try {
    await userService.promoteToAdmin(req.params.id);
    res.json({ success: true });
  } catch (err) {
    console.error('Promote to admin error:', err);
    res.status(500).json({ error: 'Failed to promote user' });
  }
};

const demoteFromAdmin = async (req, res) => {
  try {
    await userService.demoteFromAdmin(req.params.id);
    res.json({ success: true });
  } catch (err) {
    console.error('Demote from admin error:', err);
    res.status(500).json({ error: 'Failed to demote user' });
  }
};

module.exports = { getAllUsers, deleteUser, updateUser, changePassword, promoteToAdmin, demoteFromAdmin };
