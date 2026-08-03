import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../contexts/authContext';
import { updateUserProfile, changePassword, deleteUser } from '../services/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Button } from '../components/ui/button';
import { Label } from '../components/ui/label';
import { Alert, AlertDescription } from '../components/ui/alert';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '../components/ui/alertDialog';
import { AlertCircle, CheckCircle, Eye, EyeOff, X, User, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

const passwordRequirements = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'At least 1 uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { label: 'At least 1 lowercase letter', test: (p) => /[a-z]/.test(p) },
  { label: 'At least 1 number', test: (p) => /[0-9]/.test(p) },
  { label: 'At least 1 special character', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

const roleLabel = (role) => (role === 'student' ? 'member' : role);

export default function Profile() {
  const navigate = useNavigate();
  const { user, updateUser, logout } = useAuth();

  // Profile info
  const [displayName, setDisplayName] = useState('');
  const [profileError, setProfileError] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);

  // Password change
  const [pwForm, setPwForm] = useState({ current: '', newPw: '', confirm: '' });
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showNewHints, setShowNewHints] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate('/login?redirect=/profile');
      return;
    }
    setDisplayName(user.name || '');
  }, [user, navigate]);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileError('');
    if (!displayName.trim()) {
      setProfileError('Display name cannot be empty');
      return;
    }
    setProfileSaving(true);
    try {
      const updatedUser = await updateUserProfile(user.id, { displayName: displayName.trim() });
      updateUser(updatedUser?.name ? updatedUser : displayName.trim());
      setDisplayName(updatedUser?.name || displayName.trim());
      toast.success('Profile updated');
    } catch (err) {
      setProfileError(err.message);
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSave = async (e) => {
    e.preventDefault();
    setPwError('');

    const allMet = passwordRequirements.every(r => r.test(pwForm.newPw));
    if (!allMet) {
      setPwError('New password does not meet all requirements');
      return;
    }
    if (pwForm.newPw !== pwForm.confirm) {
      setPwError('New passwords do not match');
      return;
    }
    setPwSaving(true);
    try {
      await changePassword(user.id, { currentPassword: pwForm.current, newPassword: pwForm.newPw });
      toast.success('Password changed successfully');
      setPwForm({ current: '', newPw: '', confirm: '' });
    } catch (err) {
      setPwError(err.message);
    } finally {
      setPwSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteLoading(true);
    try {
      await deleteUser(user.id);
      sessionStorage.clear();
      logout();
      window.location.href = '/';
    } catch (err) {
      toast.error(err.message || 'Failed to delete account');
      setDeleteLoading(false);
      setShowDeleteConfirm(false);
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen">
      {/* Page header banner */}
      <div className="bg-gradient-to-r from-[#442C8B] to-[#2E1D6A] text-white shadow-lg">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-7">
          <h1 className="text-3xl font-bold tracking-tight">My Profile</h1>
          <p className="text-[#B1A5D0] text-sm mt-1">Manage your account settings</p>
        </div>
      </div>
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        {/* Profile Info */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Profile Information
            </CardTitle>
            <CardDescription>Update your username</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleProfileSave} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="displayName">Username</Label>
                <Input
                  id="displayName"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value.replace(/\s/g, ''))}
                  required
                  maxLength={30}
                />
                <p className="text-xs text-gray-500">Must be unique, 2–30 characters. This is what others see.</p>
              </div>
              <div className="space-y-2">
                <Label>Email Address</Label>
                <Input value={user.email} disabled className="bg-gray-50 text-gray-500" />
                <p className="text-xs text-gray-500">Email address cannot be changed</p>
              </div>
              <div className="space-y-2">
                <Label>Account Role</Label>
                <Input value={roleLabel(user.role)} disabled className="bg-gray-50 text-gray-500 capitalize" />
              </div>
              {profileError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{profileError}</AlertDescription>
                </Alert>
              )}
              <Button type="submit" disabled={profileSaving}>
                {profileSaving ? 'Saving...' : 'Save Changes'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Change Password */}
        <Card>
          <CardHeader>
            <CardTitle>Change Password</CardTitle>
            <CardDescription>Update your account password</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePasswordSave} className="space-y-4">
              {/* Current Password */}
              <div className="space-y-2">
                <Label htmlFor="currentPw">Current Password</Label>
                <div className="relative">
                  <Input
                    id="currentPw"
                    type={showCurrent ? 'text' : 'password'}
                    value={pwForm.current}
                    onChange={(e) => setPwForm(p => ({ ...p, current: e.target.value }))}
                    required
                    className="pr-10"
                    placeholder="Enter current password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent(p => !p)}
                    className="absolute inset-y-0 right-3 flex items-center text-gray-400 hover:text-gray-600"
                    tabIndex={-1}
                  >
                    {showCurrent ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* New Password */}
              <div className="space-y-2">
                <Label htmlFor="newPw">New Password</Label>
                <div className="relative">
                  <Input
                    id="newPw"
                    type={showNew ? 'text' : 'password'}
                    value={pwForm.newPw}
                    onChange={(e) => setPwForm(p => ({ ...p, newPw: e.target.value }))}
                    onFocus={() => setShowNewHints(true)}
                    onBlur={() => setShowNewHints(false)}
                    required
                    className="pr-10"
                    placeholder="Enter new password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew(p => !p)}
                    className="absolute inset-y-0 right-3 flex items-center text-gray-400 hover:text-gray-600"
                    tabIndex={-1}
                  >
                    {showNew ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </button>
                </div>
                {showNewHints && (
                  <div className="border border-gray-200 rounded-lg bg-white shadow-md p-3 space-y-1.5">
                    <p className="text-xs font-semibold text-gray-700 mb-1">Password requirements:</p>
                    {passwordRequirements.map(req => {
                      const met = req.test(pwForm.newPw);
                      return (
                        <p key={req.label} className={`text-xs flex items-center gap-1.5 ${met ? 'text-green-600' : 'text-red-500'}`}>
                          {met ? <CheckCircle className="h-3 w-3 shrink-0" /> : <X className="h-3 w-3 shrink-0" />}
                          {req.label}
                        </p>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Confirm New Password */}
              <div className="space-y-2">
                <Label htmlFor="confirmPw">Confirm New Password</Label>
                <div className="relative">
                  <Input
                    id="confirmPw"
                    type={showConfirm ? 'text' : 'password'}
                    value={pwForm.confirm}
                    onChange={(e) => setPwForm(p => ({ ...p, confirm: e.target.value }))}
                    required
                    className="pr-10"
                    placeholder="Confirm new password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(p => !p)}
                    className="absolute inset-y-0 right-3 flex items-center text-gray-400 hover:text-gray-600"
                    tabIndex={-1}
                  >
                    {showConfirm ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {pwError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{pwError}</AlertDescription>
                </Alert>
              )}
              <Button type="submit" disabled={pwSaving}>
                {pwSaving ? 'Updating...' : 'Update Password'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Delete Account — non-admins only */}
        {user.role !== 'admin' && (
          <Card className="border-red-200">
            <CardHeader>
              <CardTitle className="text-red-700 flex items-center gap-2">
                <Trash2 className="h-5 w-5" />
                Delete Account
              </CardTitle>
              <CardDescription>
                Permanently delete your account and all associated listings and messages.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                variant="destructive"
                onClick={() => setShowDeleteConfirm(true)}
              >
                Delete My Account
              </Button>
            </CardContent>
          </Card>
        )}

        <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete your account?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete your account, all your listings, and all your messages. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleteLoading}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteAccount}
                disabled={deleteLoading}
                className="bg-red-600 hover:bg-red-700"
              >
                {deleteLoading ? 'Deleting...' : 'Yes, delete my account'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

      </div>
    </div>
  );
}
