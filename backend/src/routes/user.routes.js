const express = require('express');
const router = express.Router();
const { getAllUsers, deleteUser, updateUser, changePassword, promoteToAdmin, demoteFromAdmin } = require('../controllers/user.controller');

router.get('/', getAllUsers);
router.delete('/:id', deleteUser);
router.put('/:id', updateUser);
router.put('/:id/password', changePassword);
router.patch('/:id/promote', promoteToAdmin);
router.patch('/:id/demote', demoteFromAdmin);

module.exports = router;
