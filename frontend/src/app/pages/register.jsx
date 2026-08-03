import React, { useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router';
import { useAuth } from '../contexts/authContext';
import { registerUser } from '../services/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Button } from '../components/ui/button';
import { Label } from '../components/ui/label';
import { Alert, AlertDescription } from '../components/ui/alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogClose } from '../components/ui/dialog';
import { AlertCircle, CheckCircle, Eye, EyeOff, X } from 'lucide-react';

const passwordRequirements = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'At least 1 uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { label: 'At least 1 lowercase letter', test: (p) => /[a-z]/.test(p) },
  { label: 'At least 1 number', test: (p) => /[0-9]/.test(p) },
  { label: 'At least 1 special character', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

export function TermsDialog({ open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Terms and Conditions</DialogTitle>
          <DialogDescription>SwampMeet — SFSU Student Marketplace</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-sm text-gray-700 pr-1">
          <p className="text-xs text-gray-500">Last updated: Spring 2026</p>

          <section>
            <h3 className="font-semibold text-gray-900 mb-1">1. Eligibility</h3>
            <p>SwampMeet is exclusively available to currently enrolled San Francisco State University (SFSU) students, faculty, and staff with a valid <strong>@sfsu.edu</strong> email address. By creating an account, you confirm that you are authorized to use this email address and are affiliated with SFSU.</p>
          </section>

          <section>
            <h3 className="font-semibold text-gray-900 mb-1">2. User Conduct</h3>
            <p>You agree to use SwampMeet in a lawful, respectful manner. You must not:</p>
            <ul className="list-disc pl-5 mt-1 space-y-1">
              <li>Post false, misleading, or fraudulent listings</li>
              <li>Harass, threaten, or abuse other users</li>
              <li>Use the platform for commercial reselling or spam</li>
              <li>Attempt to access other users' accounts or data</li>
            </ul>
          </section>

          <section>
            <h3 className="font-semibold text-gray-900 mb-1">3. Prohibited Items</h3>
            <p>The following items may not be listed or sold on SwampMeet:</p>
            <ul className="list-disc pl-5 mt-1 space-y-1">
              <li>Weapons, firearms, or ammunition</li>
              <li>Alcohol, tobacco, or controlled substances</li>
              <li>Counterfeit, stolen, or illegally obtained goods</li>
              <li>Prescription medications or medical devices</li>
              <li>Explicit, adult, or otherwise inappropriate content</li>
              <li>Any item whose sale is prohibited by SFSU policy or applicable law</li>
            </ul>
          </section>

          <section>
            <h3 className="font-semibold text-gray-900 mb-1">4. Seller Responsibilities</h3>
            <p>Sellers are responsible for accurately describing the condition, functionality, and any defects of listed items. Prices must be honest and not artificially inflated. All listings are subject to admin review and approval before becoming publicly visible.</p>
          </section>

          <section>
            <h3 className="font-semibold text-gray-900 mb-1">5. Buyer Responsibilities</h3>
            <p>Buyers are responsible for inspecting items before completing any transaction. All sales are final once an exchange has been made. SwampMeet does not guarantee the quality, safety, or legality of any listed item.</p>
          </section>

          <section>
            <h3 className="font-semibold text-gray-900 mb-1">6. Transactions and Payments</h3>
            <p>SwampMeet does not process payments. All transactions occur directly between buyers and sellers. We strongly recommend meeting in designated Internet Sale Safety Zones on the SFSU campus and exercising caution when exchanging payment.</p>
          </section>

          <section>
            <h3 className="font-semibold text-gray-900 mb-1">7. Campus Meetup Policy</h3>
            <p>All in-person exchanges should take place in designated Safe Exchange Zones on the SFSU campus. Never meet a stranger in a private or isolated location. SwampMeet strongly encourages bringing a friend to any meetup.</p>
          </section>

          <section>
            <h3 className="font-semibold text-gray-900 mb-1">8. Privacy</h3>
            <p>Your email address and display name are stored for the purpose of account management and platform communication. We do not sell or share your personal information with third parties outside of SFSU operations. For more details, see our Privacy Policy.</p>
          </section>

          <section>
            <h3 className="font-semibold text-gray-900 mb-1">9. Account Termination</h3>
            <p>SwampMeet administrators reserve the right to suspend or permanently ban any account found to be in violation of these Terms. Repeated violations, fraudulent listings, or abusive behavior will result in permanent removal from the platform.</p>
          </section>

          <section>
            <h3 className="font-semibold text-gray-900 mb-1">10. Disclaimer</h3>
            <p>SwampMeet is a student-run demonstration project developed as part of CSC 648-848, Spring 2026, Team 10 at San Francisco State University. The platform is provided "as is" without warranty of any kind. SFSU and Team 10 are not liable for any transactions, disputes, or losses arising from use of this platform.</p>
          </section>

          <p className="text-xs text-gray-500 pt-2">By creating an account on SwampMeet, you acknowledge that you have read, understood, and agree to these Terms and Conditions.</p>
        </div>
        <div className="mt-4 flex justify-end">
          <DialogClose asChild>
            <Button variant="outline">Close</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Register() {
  const navigate = useNavigate();
  const { login, user } = useAuth();
  const [searchParams] = useSearchParams();
  const redirectPath = searchParams.get('redirect') || '/';
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    confirmEmail: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showPasswordHints, setShowPasswordHints] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);

  // Redirect if already logged in
  React.useEffect(() => {
    if (user) {
      navigate(redirectPath);
    }
  }, [user, navigate, redirectPath]);

  const handleChange = (e) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const emailMismatch =
    formData.confirmEmail.length > 0 && formData.email !== formData.confirmEmail;
  const emailMatch =
    formData.confirmEmail.length > 0 && formData.email === formData.confirmEmail;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    if (!formData.name.trim() || formData.name.trim().length < 2) {
      setError('Username must be at least 2 characters');
      return;
    }

    if (!formData.email.endsWith('@sfsu.edu')) {
      setError('Please use a valid SFSU email address (@sfsu.edu)');
      return;
    }

    if (formData.email !== formData.confirmEmail) {
      setError('Email addresses do not match');
      return;
    }

    const allMet = passwordRequirements.every(r => r.test(formData.password));
    if (!allMet) {
      setError('Password does not meet all requirements');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (!agreedToTerms) {
      setError('You must agree to the Terms and Conditions to register');
      return;
    }

    try {
      const newUser = await registerUser({
        email: formData.email,
        name: formData.name,
        password: formData.password,
      });
      setSuccess(true);

      setTimeout(() => {
        login(newUser);
        navigate(redirectPath);
      }, 1500);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="py-12 px-4 sm:px-6 lg:px-8 min-h-[calc(100vh-200px)] flex items-center justify-center">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl text-center">Create Account</CardTitle>
          <CardDescription className="text-center">
            Register with your SFSU email to get started
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Username */}
            <div className="space-y-2">
              <Label htmlFor="name">Username <span className="text-red-500">*</span></Label>
              <Input
                id="name"
                name="name"
                type="text"
                autoComplete="username"
                placeholder="e.g. GatorFan42"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value.replace(/\s/g, '') }))}
                required
                maxLength={30}
              />
              <p className="text-xs text-gray-500">This is how others will see you on SwampMeet. Must be unique, 2–30 characters.</p>
            </div>

            {/* SFSU Email */}
            <div className="space-y-2">
              <Label htmlFor="email">SFSU Email Address <span className="text-red-500">*</span></Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                placeholder="yourname@sfsu.edu"
                value={formData.email}
                onChange={handleChange}
                required
                className={
                  formData.email.length > 0
                    ? formData.email.endsWith('@sfsu.edu')
                      ? 'border-green-400 focus-visible:ring-green-400'
                      : 'border-red-400 focus-visible:ring-red-400'
                    : ''
                }
              />
              {formData.email.length > 0 && !formData.email.endsWith('@sfsu.edu') && (
                <p className="text-xs text-red-600 flex items-center gap-1">
                  <X className="h-3 w-3" /> Must end with @sfsu.edu
                </p>
              )}
              {formData.email.length > 0 && formData.email.endsWith('@sfsu.edu') && (
                <p className="text-xs text-green-600 flex items-center gap-1">
                  <CheckCircle className="h-3 w-3" /> Valid SFSU email
                </p>
              )}
            </div>

            {/* Confirm Email */}
            <div className="space-y-2">
              <Label htmlFor="confirmEmail">Confirm SFSU Email Address <span className="text-red-500">*</span></Label>
              <Input
                id="confirmEmail"
                name="confirmEmail"
                type="email"
                autoComplete="email"
                spellCheck={false}
                placeholder="yourname@sfsu.edu"
                value={formData.confirmEmail}
                onChange={handleChange}
                required
                className={emailMismatch ? 'border-red-400 focus-visible:ring-red-400' : emailMatch ? 'border-green-400 focus-visible:ring-green-400' : ''}
              />
              {emailMismatch && (
                <p className="text-xs text-red-600 flex items-center gap-1">
                  <X className="h-3 w-3" /> Email addresses do not match
                </p>
              )}
              {emailMatch && (
                <p className="text-xs text-green-600 flex items-center gap-1">
                  <CheckCircle className="h-3 w-3" /> Emails match
                </p>
              )}
              {!emailMismatch && !emailMatch && (
                <p className="text-xs text-gray-500">Only @sfsu.edu email addresses are accepted</p>
              )}
            </div>

            {/* Password with hints */}
            <div className="space-y-2">
              <Label htmlFor="password">Password <span className="text-red-500">*</span></Label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={handleChange}
                  onFocus={() => setShowPasswordHints(true)}
                  onBlur={() => setShowPasswordHints(false)}
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(prev => !prev)}
                  className="absolute inset-y-0 right-3 flex items-center text-gray-400 hover:text-gray-600"
                  tabIndex={-1}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <Eye className="h-4 w-4" aria-hidden="true" /> : <EyeOff className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>

              {/* Floating password requirements box */}
              {showPasswordHints && (
                <div className="border border-gray-200 rounded-lg bg-white shadow-md p-3 space-y-1.5">
                  <p className="text-xs font-semibold text-gray-700 mb-1">Password requirements:</p>
                  {passwordRequirements.map(req => {
                    const met = req.test(formData.password);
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

            {/* Confirm Password */}
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm Password <span className="text-red-500">*</span></Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Confirm your password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(prev => !prev)}
                  className="absolute inset-y-0 right-3 flex items-center text-gray-400 hover:text-gray-600"
                  tabIndex={-1}
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                >
                  {showConfirmPassword ? <Eye className="h-4 w-4" aria-hidden="true" /> : <EyeOff className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            </div>

            <div aria-live="polite" aria-atomic="true">
              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {success && (
                <Alert className="bg-green-50 border-green-200">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <AlertDescription className="text-green-800">
                    Account created successfully! Redirecting...
                  </AlertDescription>
                </Alert>
              )}
            </div>

            <div className="flex items-start gap-2 text-sm">
              <input
                id="agree-terms"
                type="checkbox"
                checked={agreedToTerms}
                onChange={(e) => setAgreedToTerms(e.target.checked)}
                className="mt-1 h-4 w-4 cursor-pointer"
              />
              <label htmlFor="agree-terms" className="text-gray-700 select-none">
                I agree to the{' '}
                <button
                  type="button"
                  onClick={() => setTermsOpen(true)}
                  className="text-purple-600 hover:text-purple-700 font-medium underline"
                >
                  Terms and Conditions
                </button>
              </label>
            </div>

            <p className="text-xs text-red-500">* Fields are required</p>

            <Button
              type="submit"
              className="w-full"
              disabled={success || !agreedToTerms}
            >
              {success ? 'Creating Account…' : 'Register'}
            </Button>
          </form>

          <div className="mt-6 text-center text-sm">
            <span className="text-gray-600">Already have an account? </span>
            <Link to={`/login${redirectPath !== '/' ? `?redirect=${redirectPath}` : ''}`} className="text-purple-600 hover:text-purple-700 font-medium">
              Login here
            </Link>
          </div>
        </CardContent>
      </Card>

      <TermsDialog open={termsOpen} onOpenChange={setTermsOpen} />
    </div>
  );
}
