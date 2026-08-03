import { Outlet, Link, useLocation, useNavigate } from 'react-router';
import { useEffect, useState } from 'react';
import { Navigation } from './navigation';
import { ScrollToTop } from './scrollToTop';
import { useAuth } from '../contexts/authContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogClose } from './ui/dialog';
import { Button } from './ui/button';
import { sendSupportMessage } from '../services/api';
import { TermsDialog } from '../pages/register';

const GA_ID = 'G-0YHFNHEXHD';

function usePageTracking() {
  const location = useLocation();
  useEffect(() => {
    if (typeof window.gtag !== 'function') return;
    window.gtag('config', GA_ID, {
      page_path: location.pathname + location.search,
    });
  }, [location]);
}


function FooterPopup({ id, title, children, open, onClose }) {
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm text-gray-700 pr-1">
          {children}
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

function ContactSupportPopup({ open, onClose, user }) {
  const [body, setBody] = useState('');
  const [supportContext, setSupportContext] = useState('buyer');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSend = async () => {
    if (!body.trim()) return;
    setSending(true);
    setError('');
    try {
      await sendSupportMessage({
        senderId: user.id,
        content: body.trim(),
        source: `contact-support-${supportContext}`,
      });
      setSent(true);
      setBody('');
    } catch (err) {
      setError(err?.message || 'Failed to send. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleClose = () => {
    setSent(false);
    setError('');
    setBody('');
    setSupportContext('buyer');
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Contact Support</DialogTitle>
          <DialogDescription>Send a message directly to the SwampMeet support team.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          {sent ? (
            <p className="text-green-700 font-medium">Your message has been sent. We'll get back to you soon!</p>
          ) : user ? (
            <>
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Regarding</p>
                <div className="flex rounded-lg border border-gray-200 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setSupportContext('buyer')}
                    className={`flex-1 py-2 text-sm font-medium transition-colors ${supportContext === 'buyer' ? 'bg-[#442C8B] text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`}
                  >
                    Buyer Related
                  </button>
                  <button
                    type="button"
                    onClick={() => setSupportContext('seller')}
                    className={`flex-1 py-2 text-sm font-medium border-l border-gray-200 transition-colors ${supportContext === 'seller' ? 'bg-[#442C8B] text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`}
                  >
                    Seller Related
                  </button>
                </div>
              </div>
              <textarea
                className="w-full rounded-md border border-gray-300 p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-purple-400"
                rows={5}
                placeholder="Describe your issue or question..."
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
              {error && <p className="text-red-600 text-xs" role="alert">{error}</p>}
              <Button
                onClick={handleSend}
                disabled={sending || !body.trim()}
                className="w-full"
              >
                {sending ? 'Sending...' : 'Send Message'}
              </Button>
            </>
          ) : (
            <p className="text-gray-600">
              Please{' '}
              <Link to="/login" className="text-purple-600 font-medium underline" onClick={handleClose}>
                log in
              </Link>{' '}
              to contact support, or email us at{' '}
              <a href="mailto:admin@sfsu.edu" className="text-purple-600 font-medium underline">admin@sfsu.edu</a>.
            </p>
          )}
        </div>
        <div className="mt-4 flex justify-end">
          <DialogClose asChild>
            <Button variant="outline" onClick={handleClose}>Close</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export const Layout = () => {
  const { user, hasCapability } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const canAccessAdmin = hasCapability('canAccessAdmin');
  const [footerDialog, setFooterDialog] = useState(null);
  const [termsOpen, setTermsOpen] = useState(false);

  usePageTracking();

  useEffect(() => {
    if (!user || !canAccessAdmin) return;
    const adminAllowedPaths = new Set(['/admin', '/profile']);
    const isAdminAllowedDynamicPath = location.pathname.startsWith('/item/');

    if (!adminAllowedPaths.has(location.pathname) && !isAdminAllowedDynamicPath) {
      navigate('/admin', { replace: true });
    }
  }, [user, canAccessAdmin, location.pathname, navigate]);

  const openDialog = (id) => {
    if (id === 'terms') {
      setTermsOpen(true);
    } else {
      setFooterDialog(id);
    }
  };

  const closeDialog = () => setFooterDialog(null);

  const FooterLink = ({ id, children }) => (
    <li>
      <button
        type="button"
        onClick={() => openDialog(id)}
        className="text-left hover:text-[#DCAE27] transition-colors underline-offset-2 hover:underline cursor-pointer"
      >
        {children}
      </button>
    </li>
  );

  return (
    <div className="min-h-screen flex flex-col">
      <ScrollToTop />
      <Navigation />
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="bg-[#2E1D6A] border-t border-[#442C8B] text-sm text-[#c5bde8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          {!canAccessAdmin && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-left">
              <div>
                <h3 className="font-bold text-xl mb-3">
                  <span style={{ color: 'var(--sfsu-gold)' }}>Swamp</span><span className="text-white">Meet</span>
                </h3>
                <p className="mb-3">
                  SFSU marketplace for buying and selling textbooks, electronics, furniture, and more.
                </p>
                <Link
                  to="/about"
                  className="text-[#DCAE27] hover:text-[#FFD24F] font-medium"
                >
                  About Us
                </Link>
              </div>

              <div>
                <h3 className="text-white font-semibold mb-3">Customer Care</h3>
                <ul className="space-y-1">
                  <FooterLink id="help-center">Help Center</FooterLink>
                  <FooterLink id="contact-support">Contact Support</FooterLink>
                  <FooterLink id="buyer-protection">Buyer Protection Guidelines</FooterLink>
                </ul>
              </div>

              <div>
                <h3 className="text-white font-semibold mb-3">Shopping Information</h3>
                <ul className="space-y-1">
                  <FooterLink id="how-ordering-works">How Ordering Works</FooterLink>
                  <FooterLink id="campus-pickup">Campus Pickup</FooterLink>
                  <FooterLink id="returns-policy">Returns and Refund Policy</FooterLink>
                  <FooterLink id="payment-security">Payment and Security Best Practices</FooterLink>
                </ul>
              </div>

              <div>
                <h3 className="text-white font-semibold mb-3">Policies and Trust</h3>
                <ul className="space-y-1">
                  <FooterLink id="terms">Terms and Conditions</FooterLink>
                  <FooterLink id="privacy-policy">Privacy Policy</FooterLink>
                  <FooterLink id="community-guidelines">Community Guidelines</FooterLink>
                  <FooterLink id="fraud-prevention">Fraud Prevention and Safe Meetup Tips</FooterLink>
                </ul>
              </div>
            </div>
          )}

          <div className="mt-8 pt-5 border-t border-[#442C8B] text-center text-xs sm:text-sm text-[#9d93c4]">
            <p>&copy; 2026 SFSU Marketplace. For demonstration purposes only.</p>
          </div>
        </div>
      </footer>

      {/* ── Footer Popups ─────────────────────────────────────────────────── */}

      {/* Help Center */}
      <FooterPopup id="help-center" title="Help Center — Frequently Asked Questions" open={footerDialog === 'help-center'} onClose={closeDialog}>
        <div className="space-y-4">
          {[
            { q: 'What kinds of items can I post?', a: 'You can post textbooks, electronics, furniture, and other items that are useful to SFSU students. Items must comply with our Community Guidelines and cannot include prohibited goods such as weapons, alcohol, or counterfeit products.' },
            { q: 'How do I create an account?', a: 'Click Register in the top navigation and sign up with your @sfsu.edu email address. All accounts are exclusive to the SFSU community.' },
            { q: 'How do I contact a seller?', a: 'Browse to an item you\'re interested in, click "Contact Seller," and send a message. The seller will receive it in their Dashboard under Messages.' },
            { q: 'Is SwampMeet free to use?', a: 'Yes! SwampMeet is completely free for all SFSU students. There are no listing fees or transaction charges.' },
            { q: 'How are items approved?', a: 'After you post a listing, it enters a Pending Approval state. Our admin team reviews it to ensure it meets community standards before it becomes publicly visible.' },
            { q: 'What if I encounter a scam or suspicious listing?', a: 'Report the listing or user immediately using the "Report an Issue" option in our footer. You can also contact campus police if you feel unsafe.' },
            { q: 'How do I delete my listing?', a: 'Go to your Dashboard, find the listing under My Listings, and click the Delete button. Approved listings can also be marked as Sold.' },
            { q: 'Where are the designated safe meetup spots on campus?', a: 'SFSU has designated Internet Sale Safety Zones around campus. Look for the posted signage near the main entrance areas. Always meet in a well-lit, public location.' },
            { q: 'How do I report another user?', a: 'Use the "Report an Issue" link in our footer to send a message to our support team describing the situation.' },
            { q: 'Can I sell items that are not related to school?', a: 'Yes! As long as the items comply with our guidelines and are appropriate for the SFSU community, you can list any eligible item — not just school supplies.' },
          ].map(({ q, a }) => (
            <div key={q}>
              <p className="font-semibold text-gray-900">{q}</p>
              <p className="mt-0.5 text-gray-600">{a}</p>
            </div>
          ))}
        </div>
      </FooterPopup>

      {/* Contact Support */}
      <ContactSupportPopup
        open={footerDialog === 'contact-support'}
        onClose={closeDialog}
        user={user}
      />

      {/* Buyer Protection Guidelines */}
      <FooterPopup id="buyer-protection" title="Buyer Protection Guidelines" open={footerDialog === 'buyer-protection'} onClose={closeDialog}>
        <p>SwampMeet is committed to providing a safe trading environment for all SFSU students. Please follow these guidelines to protect yourself as a buyer:</p>
        <ul className="list-disc pl-5 space-y-2">
          <li><strong>Meet on campus only.</strong> All exchanges should take place in designated Internet Sale Safety Zones on the SFSU campus — never off-campus or in private locations.</li>
          <li><strong>Inspect before you pay.</strong> Always thoroughly examine the item before handing over any payment. Test electronics, check textbook editions, and verify condition against the listing description.</li>
          <li><strong>Never send payment in advance.</strong> Do not transfer money before seeing the item in person. SwampMeet does not process payments, and any pre-payment requests are red flags.</li>
          <li><strong>Do not share personal financial information.</strong> Never share your bank account details, credit card numbers, or any sensitive information with sellers.</li>
          <li><strong>Bring a friend.</strong> For added safety, bring a classmate or friend to any in-person exchange.</li>
          <li><strong>Report suspicious sellers.</strong> If a listing seems too good to be true or a seller is acting strangely, report them immediately via our "Report an Issue" link.</li>
          <li><strong>All sales are final.</strong> SwampMeet cannot guarantee returns or refunds. Inspect carefully before completing any transaction.</li>
        </ul>
      </FooterPopup>

      {/* How Ordering Works */}
      <FooterPopup id="how-ordering-works" title="How Ordering Works" open={footerDialog === 'how-ordering-works'} onClose={closeDialog}>
        <p>Buying on SwampMeet is simple and straightforward. Here's how it works:</p>
        <div className="space-y-4 mt-2">
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-purple-100 text-purple-700 font-bold flex items-center justify-center text-sm">1</div>
            <div>
              <p className="font-semibold text-gray-900">Find an Item</p>
              <p className="text-gray-600 mt-0.5">Browse the marketplace or use the search bar to find exactly what you need. Filter by category, condition, or course code.</p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-purple-100 text-purple-700 font-bold flex items-center justify-center text-sm">2</div>
            <div>
              <p className="font-semibold text-gray-900">Message the Seller</p>
              <p className="text-gray-600 mt-0.5">Click "Contact Seller" on the item page to send a message. Coordinate the details — price, condition, and meetup time — directly through the platform.</p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-purple-100 text-purple-700 font-bold flex items-center justify-center text-sm">3</div>
            <div>
              <p className="font-semibold text-gray-900">Meet Up and Exchange</p>
              <p className="text-gray-600 mt-0.5">Arrange to meet in a designated Internet Sale Safety Zone on the SFSU campus. Inspect the item, exchange payment, and complete the transaction safely.</p>
            </div>
          </div>
        </div>
      </FooterPopup>

      {/* Campus Pickup */}
      <FooterPopup id="campus-pickup" title="Campus Pickup" open={footerDialog === 'campus-pickup'} onClose={closeDialog}>
        <p>All transactions on SwampMeet are completed through in-person campus pickup. There is no shipping or delivery service.</p>
        <p className="mt-2 font-semibold text-gray-900">Designated Safe Exchange Zones</p>
        <p className="mt-1">Meet up in designated Internet Sale Safety Zones around campus. These are well-lit, publicly visible areas monitored by campus security, specifically designed for safe peer-to-peer exchanges.</p>
        <p className="mt-2">Look for posted signage around the SFSU campus identifying these zones. When in doubt, meet near the main entrance of a campus building during daytime hours.</p>
        <p className="mt-2 text-gray-500 text-xs">Never meet in isolated or private locations. Bring a friend if possible.</p>
      </FooterPopup>

      {/* Returns and Refund Policy */}
      <FooterPopup id="returns-policy" title="Returns and Refund Policy" open={footerDialog === 'returns-policy'} onClose={closeDialog}>
        <p>Returns and refunds cannot be guaranteed on SwampMeet.</p>
        <p className="mt-2">All sales between students are final once an in-person exchange has been completed. SwampMeet acts as a platform to connect buyers and sellers but does not facilitate or guarantee any transactions.</p>
        <p className="mt-2 font-semibold text-gray-900">Before completing any transaction:</p>
        <ul className="list-disc pl-5 mt-1 space-y-1">
          <li>Thoroughly inspect the item in person before handing over payment</li>
          <li>Test any electronics or functional items</li>
          <li>Verify the edition, condition, and completeness of textbooks</li>
          <li>Ask the seller questions via messaging if anything is unclear</li>
        </ul>
        <p className="mt-2">If you believe you have been defrauded, please report it immediately using the "Report an Issue" link in our footer and contact SFSU Campus Police if necessary.</p>
      </FooterPopup>

      {/* Payment and Security Best Practices */}
      <FooterPopup id="payment-security" title="Payment and Security Best Practices" open={footerDialog === 'payment-security'} onClose={closeDialog}>
        <p>Students are responsible for how they exchange payment. SwampMeet does not process, facilitate, or hold any payments. Here are our recommended best practices:</p>
        <div className="mt-3 space-y-3">
          <div>
            <p className="font-semibold text-gray-900">Recommended Payment Methods</p>
            <ul className="list-disc pl-5 mt-1 space-y-1">
              <li><strong>Cash</strong> — Simple, immediate, and no fees. Count it in front of both parties.</li>
              <li><strong>Venmo or Zelle</strong> — Digital peer-to-peer payments. Only send after inspecting the item in person.</li>
              <li><strong>PayPal (Friends &amp; Family)</strong> — Convenient for digital transfers, though note that this mode has no buyer protection.</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-gray-900">Security Best Practices</p>
            <ul className="list-disc pl-5 mt-1 space-y-1">
              <li>Never send payment before seeing the item in person</li>
              <li>Do not accept checks — they can bounce or be fraudulent</li>
              <li>Be skeptical of overpayment scams ("I'll send you $200, send me back $100")</li>
              <li>Meet only in designated campus Safety Zones during daylight hours</li>
              <li>Bring a friend for added safety and as a witness</li>
              <li>Trust your instincts — if something feels off, don't proceed</li>
              <li>Never share your SwampMeet password, bank info, or Social Security number</li>
              <li>Block and report any user who asks for unusual payment arrangements</li>
            </ul>
          </div>
        </div>
      </FooterPopup>

      {/* Terms and Conditions — uses the shared TermsDialog from register.jsx */}
      <TermsDialog open={termsOpen} onOpenChange={setTermsOpen} />

      {/* Privacy Policy */}
      <FooterPopup id="privacy-policy" title="Privacy Policy" open={footerDialog === 'privacy-policy'} onClose={closeDialog}>
        <p className="text-xs text-gray-500">Last updated: Spring 2026</p>
        <p className="mt-2">SwampMeet is a student demonstration project developed at San Francisco State University. We take your privacy seriously and are transparent about how your data is collected and used.</p>
        <div className="space-y-3 mt-3">
          <div>
            <p className="font-semibold text-gray-900">Information We Collect</p>
            <ul className="list-disc pl-5 mt-1 space-y-1">
              <li><strong>Account data:</strong> Your SFSU email address and display name when you register.</li>
              <li><strong>Listing data:</strong> Item titles, descriptions, prices, photos, and categories you post.</li>
              <li><strong>Message data:</strong> Messages you send or receive within the platform.</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-gray-900">How We Use Your Information</p>
            <ul className="list-disc pl-5 mt-1 space-y-1">
              <li>To operate and maintain your account</li>
              <li>To display your listings to other users</li>
              <li>To facilitate messaging between buyers and sellers</li>
              <li>For admin moderation and safety enforcement</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-gray-900">Data Sharing</p>
            <p className="mt-1">We do not sell or share your personal data with third parties. Your email address is only visible to administrators for moderation purposes. Other users see only your display name.</p>
          </div>
          <div>
            <p className="font-semibold text-gray-900">Data Retention</p>
            <p className="mt-1">Your data is retained as long as your account is active on the platform. Account deletion requests can be submitted to an administrator.</p>
          </div>
          <p className="mt-2 text-xs text-gray-500">SwampMeet is restricted to SFSU-affiliated users with @sfsu.edu email addresses. This platform is for demonstration purposes only as part of CSC 648-848, Spring 2026.</p>
        </div>
      </FooterPopup>

      {/* Community Guidelines */}
      <FooterPopup id="community-guidelines" title="Community Guidelines" open={footerDialog === 'community-guidelines'} onClose={closeDialog}>
        <p>SwampMeet exists to serve the SFSU community. To keep this platform safe and welcoming for everyone, all users must follow these guidelines:</p>
        <div className="mt-3 space-y-3">
          <div>
            <p className="font-semibold text-gray-900">Be Respectful</p>
            <p className="mt-1 text-gray-600">Treat all users with courtesy and professionalism. Harassment, discrimination, hate speech, and threatening behavior will result in immediate account suspension.</p>
          </div>
          <div>
            <p className="font-semibold text-gray-900">Be Honest</p>
            <p className="mt-1 text-gray-600">Describe your items accurately and honestly. Misrepresenting item condition, edition, or functionality is a violation of these guidelines and may result in account removal.</p>
          </div>
          <div>
            <p className="font-semibold text-gray-900">Post Only Eligible Items</p>
            <p className="mt-1 text-gray-600">Do not list weapons, controlled substances, alcohol, prescription drugs, counterfeit goods, stolen items, or anything prohibited by SFSU policy or California law.</p>
          </div>
          <div>
            <p className="font-semibold text-gray-900">No Spam or Duplicate Listings</p>
            <p className="mt-1 text-gray-600">Do not post the same item multiple times or flood the marketplace with low-quality or irrelevant listings.</p>
          </div>
          <div>
            <p className="font-semibold text-gray-900">Price Fairly</p>
            <p className="mt-1 text-gray-600">Set reasonable prices that reflect the actual value of the item. Price gouging or artificially inflated prices for textbooks and essential supplies are discouraged.</p>
          </div>
          <div>
            <p className="font-semibold text-gray-900">Follow Campus Safety Rules</p>
            <p className="mt-1 text-gray-600">All in-person exchanges must take place in SFSU-designated Safe Exchange Zones. Arranging meetups in off-campus or private locations puts both parties at risk.</p>
          </div>
          <p className="mt-2 text-gray-500">Violations may result in listing removal, account suspension, or permanent ban at admin discretion.</p>
        </div>
      </FooterPopup>

      {/* Fraud Prevention and Safe Meetup Tips */}
      <FooterPopup id="fraud-prevention" title="Fraud Prevention and Safe Meetup Tips" open={footerDialog === 'fraud-prevention'} onClose={closeDialog}>
        <p>Staying safe while buying and selling on SwampMeet is a shared responsibility. Here are essential tips to protect yourself from fraud and ensure safe exchanges:</p>
        <div className="mt-3 space-y-3">
          <div>
            <p className="font-semibold text-gray-900">Fraud Prevention</p>
            <ul className="list-disc pl-5 mt-1 space-y-1">
              <li>Never pay for an item before seeing it in person — no exceptions</li>
              <li>Beware of listings with prices that seem unrealistically low</li>
              <li>Ignore any seller who asks you to pay via gift cards, wire transfer, or cryptocurrency</li>
              <li>Watch out for overpayment scams where a "buyer" sends too much and asks for change back</li>
              <li>Do not share your login credentials, banking details, or personal ID with anyone</li>
              <li>Verify that the item matches the photos and description before completing the exchange</li>
              <li>If a seller refuses to meet on campus or pressures you to hurry, consider it a red flag</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-gray-900">Safe Meetup Tips</p>
            <ul className="list-disc pl-5 mt-1 space-y-1">
              <li><strong>Use SFSU Safe Exchange Zones</strong> — these are designated, well-lit, publicly monitored areas on campus</li>
              <li>Meet during daylight hours and in view of other people</li>
              <li>Bring a friend or classmate to the exchange whenever possible</li>
              <li>Tell someone you trust where you're going and when you'll be back</li>
              <li>Trust your instincts — if something feels wrong, cancel and leave</li>
              <li>Keep your phone charged and accessible during the meetup</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-gray-900">Reporting</p>
            <p className="mt-1 text-gray-600">Report suspicious users or listings using the "Report an Issue" link in our footer. For immediate safety concerns, contact SFSU Campus Police.</p>
          </div>
        </div>
      </FooterPopup>
    </div>
  );
};
