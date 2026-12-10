'use client';

import React, { useState } from 'react';
import { Loader2, AlertCircle, Check, Wallet } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Button } from '../../components/ui/button';
import { PaymentDetails } from '../../types/payment';
import { formatCalendarDate } from '../../lib/utils';

interface PaymentProcessingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddPaymentMethod?: () => void;
  paymentDetails: PaymentDetails;
  userId: string;
  poolId: string;
  onPaymentComplete?: () => void;
}

type ProcessingState = 'initial' | 'processing' | 'success' | 'error';

const P2P_METHODS = [
  { id: 'zelle', label: 'Zelle' },
  { id: 'venmo', label: 'Venmo' },
  { id: 'cashapp', label: 'Cash App' },
  { id: 'paypal', label: 'PayPal' },
  { id: 'cash', label: 'Cash / Other' },
] as const;

export function PaymentProcessingModal({
  isOpen,
  onClose,
  paymentDetails,
  poolId,
  onPaymentComplete,
}: PaymentProcessingModalProps) {
  const [processingState, setProcessingState] = useState<ProcessingState>('initial');
  const [selectedMethod, setSelectedMethod] = useState<string>('zelle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>('');

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);

  const formatDate = (dateString: string) =>
    formatCalendarDate(dateString, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });

  const handleConfirmManualPayment = async () => {
    setProcessingState('processing');
    setErrorMessage('');

    try {
      const response = await fetch(`/api/pools/${poolId}/contributions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'confirm_manual',
          paymentMethod: selectedMethod,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to record payment confirmation');
      }

      setStatusMessage(
        data.message || 'Payment marked as sent. Waiting for pool admin verification.'
      );
      setProcessingState('success');
      onPaymentComplete?.();
    } catch (error) {
      setProcessingState('error');
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to record payment confirmation'
      );
    }
  };

  const handleClose = () => {
    setProcessingState('initial');
    setErrorMessage('');
    setStatusMessage('');
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Record Your Contribution</DialogTitle>
          <DialogDescription>
            Confirm your off-platform payment to {paymentDetails.poolName}
          </DialogDescription>
        </DialogHeader>

        {processingState === 'initial' && (
          <div className="py-4 space-y-5">
            <div className="bg-gray-50 p-4 rounded-md">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm text-gray-500">Contribution Amount</span>
                <span className="text-lg font-semibold">
                  {formatCurrency(paymentDetails.amount)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-500">Due Date</span>
                <span className="text-sm text-gray-700">
                  {formatDate(paymentDetails.dueDate)}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-700">
                Which app did you use to send payment?
              </p>
              <div className="grid grid-cols-2 gap-2">
                {P2P_METHODS.map((method) => (
                  <button
                    key={method.id}
                    type="button"
                    onClick={() => setSelectedMethod(method.id)}
                    className={`px-3 py-2 text-sm rounded-md border text-left transition-colors ${
                      selectedMethod === method.id
                        ? 'border-blue-600 bg-blue-50 text-blue-700 font-medium'
                        : 'border-gray-200 hover:bg-gray-50 text-gray-700'
                    }`}
                  >
                    {method.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-gray-500 pt-1">
                Send the funds directly to your pool admin using your chosen app, then confirm
                below. Your admin will verify receipt on the pool ledger.
              </p>
            </div>

            <Button
              onClick={handleConfirmManualPayment}
              className="w-full flex items-center justify-center"
              size="lg"
            >
              <Wallet className="mr-2 h-5 w-5" />
              I&apos;ve Sent {formatCurrency(paymentDetails.amount)}
            </Button>

            <div className="text-center">
              <Button variant="ghost" onClick={handleClose}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        {processingState === 'processing' && (
          <div className="py-8 text-center">
            <Loader2 className="h-10 w-10 animate-spin text-blue-600 mx-auto mb-3" />
            <p className="text-sm text-gray-600">Recording your payment confirmation...</p>
          </div>
        )}

        {processingState === 'success' && (
          <div className="py-6 text-center space-y-4">
            <div className="h-12 w-12 rounded-full bg-green-100 flex items-center justify-center mx-auto">
              <Check className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-gray-900">Confirmation Recorded</h3>
              <p className="text-sm text-gray-600 mt-1">{statusMessage}</p>
            </div>
            <Button onClick={handleClose} className="w-full">
              Done
            </Button>
          </div>
        )}

        {processingState === 'error' && (
          <div className="py-6 text-center space-y-4">
            <div className="h-12 w-12 rounded-full bg-red-100 flex items-center justify-center mx-auto">
              <AlertCircle className="h-6 w-6 text-red-600" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-gray-900">Could Not Record Payment</h3>
              <p className="text-sm text-red-600 mt-1">{errorMessage}</p>
            </div>
            <div className="flex gap-2 justify-center">
              <Button variant="outline" onClick={() => setProcessingState('initial')}>
                Try Again
              </Button>
              <Button variant="ghost" onClick={handleClose}>
                Close
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
