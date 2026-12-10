'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import ContactForm from '../../../components/support/ContactForm';
import { Button } from '../../../components/ui/button';
import { Mail, FileText, HelpCircle, ShieldCheck } from 'lucide-react';
import ClientOnly from '../../../components/ClientOnly';

export default function ContactPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [formSubmitted, setFormSubmitted] = useState(false);

  const supportEmail =
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'support@juntas-seguras.app';

  const handleFormSuccess = () => {
    setFormSubmitted(true);
    setTimeout(() => {
      router.push('/help');
    }, 2000);
  };

  return (
    <div className="flex flex-col md:flex-row gap-6">
      <div className="flex-1">
        <ClientOnly>
          <ContactForm
            userId={session?.user?.id || ''}
            userName={session?.user?.name || ''}
            userEmail={session?.user?.email || ''}
            onSuccess={handleFormSuccess}
            supportCategories={[
              { value: 'general', label: 'General Question' },
              { value: 'account', label: 'Account Issue' },
              { value: 'pool', label: 'Pool Management' },
              { value: 'payment', label: 'Payment Issue' },
              { value: 'technical', label: 'Technical Problem' },
              { value: 'feedback', label: 'Feedback & Suggestions' },
              { value: 'security', label: 'Security Concern' },
            ]}
          />
        </ClientOnly>
      </div>

      <div className="md:w-1/3">
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="p-6 border-b">
            <h2 className="text-xl font-semibold text-gray-800">Support Channels</h2>
            <p className="mt-1 text-sm text-gray-500">
              {formSubmitted
                ? 'Thanks for reaching out—redirecting you to the Help Center.'
                : 'Get help with your pools, account, or security.'}
            </p>
          </div>

          <div className="p-6 space-y-6">
            <div className="flex">
              <div className="flex-shrink-0">
                <Mail className="h-6 w-6 text-blue-500" />
              </div>
              <div className="ml-4">
                <h3 className="text-sm font-medium text-gray-900">Email Support</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Our team typically responds within 1 business day.
                </p>
                <a
                  href={`mailto:${supportEmail}`}
                  className="mt-2 inline-block text-sm font-medium text-blue-600 hover:text-blue-800"
                >
                  {supportEmail}
                </a>
              </div>
            </div>

            <div className="flex">
              <div className="flex-shrink-0">
                <ShieldCheck className="h-6 w-6 text-blue-500" />
              </div>
              <div className="ml-4">
                <h3 className="text-sm font-medium text-gray-900">Payment Questions</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Remember: Juntas Seguras never holds or moves money. For peer-to-peer
                  transfer issues, contact your payment app or pool organizer directly.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-gray-50 p-6">
            <div className="flex items-start">
              <div className="flex-shrink-0">
                <HelpCircle className="h-6 w-6 text-blue-500" />
              </div>
              <div className="ml-4">
                <h3 className="text-sm font-medium text-gray-900">Self-Service</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Find answers in our help documentation
                </p>
                <ClientOnly>
                  <Button
                    variant="link"
                    size="sm"
                    className="mt-1 pl-0 text-blue-600"
                    onClick={() => router.push('/help')}
                  >
                    <FileText className="h-4 w-4 mr-1" />
                    Browse Help Center
                  </Button>
                </ClientOnly>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
