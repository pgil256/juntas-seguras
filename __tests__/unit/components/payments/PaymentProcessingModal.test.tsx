/**
 * PaymentProcessingModal Component Tests
 *
 * Tests for the Path A manual P2P payment confirmation modal.
 */

import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PaymentProcessingModal } from '@/components/payments/PaymentProcessingModal';
import { PaymentDetails } from '@/types/payment';

const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('PaymentProcessingModal Component', () => {
  const mockPaymentDetails: PaymentDetails = {
    poolName: 'Test Pool',
    amount: 100,
    dueDate: '2024-02-15',
    paymentMethods: [],
  };

  const defaultProps = {
    isOpen: true,
    onClose: jest.fn(),
    onAddPaymentMethod: jest.fn(),
    paymentDetails: mockPaymentDetails,
    userId: 'user123',
    poolId: 'pool456',
    onPaymentComplete: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockFetch.mockReset();
  });

  describe('Rendering', () => {
    it('renders dialog when open', () => {
      render(<PaymentProcessingModal {...defaultProps} />);

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('Record Your Contribution')).toBeInTheDocument();
    });

    it('does not render dialog when closed', () => {
      render(<PaymentProcessingModal {...defaultProps} isOpen={false} />);

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('displays pool name, amount, and due date', () => {
      render(<PaymentProcessingModal {...defaultProps} />);

      expect(screen.getByText(/Confirm your off-platform payment to Test Pool/)).toBeInTheDocument();
      expect(screen.getByText('$100.00')).toBeInTheDocument();
      expect(screen.getByText(/Feb 15, 2024/)).toBeInTheDocument();
    });

    it('shows P2P method choices and does not show Stripe test-mode messaging', () => {
      render(<PaymentProcessingModal {...defaultProps} />);

      expect(screen.getByRole('button', { name: 'Zelle' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Venmo' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Cash App' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'PayPal' })).toBeInTheDocument();
      expect(screen.queryByText(/TEST MODE/i)).not.toBeInTheDocument();
    });
  });

  describe('Manual P2P Confirmation', () => {
    it('submits confirm_manual with selected P2P payment method', async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          message: 'Payment marked as sent. Waiting for pool admin verification.',
        }),
      });

      render(<PaymentProcessingModal {...defaultProps} />);

      await user.click(screen.getByRole('button', { name: 'Venmo' }));
      await user.click(screen.getByRole('button', { name: /I've Sent \$100\.00/i }));

      await waitFor(() => {
        expect(screen.getByText('Confirmation Recorded')).toBeInTheDocument();
      });

      expect(mockFetch).toHaveBeenCalledWith(
        '/api/pools/pool456/contributions',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ action: 'confirm_manual', paymentMethod: 'venmo' }),
        })
      );
      expect(defaultProps.onPaymentComplete).toHaveBeenCalled();
    });

    it('shows error state and allows retry when API returns an error', async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({ error: 'You have already contributed for this round' }),
      });

      render(<PaymentProcessingModal {...defaultProps} />);

      await user.click(screen.getByRole('button', { name: /I've Sent \$100\.00/i }));

      await waitFor(() => {
        expect(screen.getByText('Could Not Record Payment')).toBeInTheDocument();
        expect(screen.getByText('You have already contributed for this round')).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: 'Try Again' }));
      expect(screen.getByRole('button', { name: /I've Sent \$100\.00/i })).toBeInTheDocument();
    });

    it('calls onClose when Cancel is clicked', async () => {
      const user = userEvent.setup();
      render(<PaymentProcessingModal {...defaultProps} />);

      await user.click(screen.getByRole('button', { name: /cancel/i }));
      expect(defaultProps.onClose).toHaveBeenCalled();
    });
  });
});
