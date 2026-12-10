import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '../../../../lib/auth';
import connectToDatabase from '../../../../lib/db/connect';
import { getPaymentMethodModel } from '../../../../lib/db/models/payment';
import { recordActivityLog } from '../../../../lib/services/activity-log';
import { ActivityType } from '../../../../types/security';

/**
 * Payment Methods API
 *
 * SECURITY NOTES:
 * - NEVER store CVV, full card numbers, or full bank account numbers
 * - Only store last 4 digits for display purposes
 * - Use Stripe for tokenized payment methods
 */

// GET /api/payments/methods - Get all payment methods for the authenticated user
export async function GET(request: NextRequest) {
  try {
    // Authenticate user
    const userResult = await getCurrentUser();
    if (userResult.error) {
      return NextResponse.json(
        { error: userResult.error.message },
        { status: userResult.error.status }
      );
    }
    const user = userResult.user;

    await connectToDatabase();
    const PaymentMethod = getPaymentMethodModel();

    // Get user's payment methods (excluding soft-deleted ones)
    const userMethods = await PaymentMethod.find({
      userId: user._id,
      deletedAt: null
    }).sort({ isDefault: -1, createdAt: -1 });

    // Return sanitized payment methods (never expose sensitive data)
    const sanitizedMethods = userMethods.map((method) => ({
      id: method._id,
      type: method.type,
      name: method.name,
      last4: method.last4,
      isDefault: method.isDefault,
      createdAt: method.createdAt,
      // Type-specific fields (safe to return)
      ...(method.type === 'card' && {
        cardholderName: method.cardholderName,
        expiryMonth: method.expiryMonth,
        expiryYear: method.expiryYear,
        cardBrand: method.cardBrand
      }),
      ...(method.type === 'bank' && {
        accountHolderName: method.accountHolderName,
        accountType: method.accountType,
        bankName: method.bankName
      }),
      verified: method.verified
    }));

    return NextResponse.json({
      methods: sanitizedMethods,
    });

  } catch (error) {
    console.error('Error fetching payment methods:', error);
    return NextResponse.json(
      { error: 'Failed to fetch payment methods' },
      { status: 500 }
    );
  }
}

// POST /api/payments/methods - Create a new payment method
export async function POST(request: NextRequest) {
  try {
    // Authenticate user
    const userResult = await getCurrentUser();
    if (userResult.error) {
      return NextResponse.json(
        { error: userResult.error.message },
        { status: userResult.error.status }
      );
    }
    const user = userResult.user;

    const body = await request.json();
    const { type, isDefault } = body;

    if (!type) {
      return NextResponse.json(
        { error: 'Payment method type is required' },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const PaymentMethod = getPaymentMethodModel();

    // Validate and extract fields based on payment method type
    let paymentMethodData: any = {
      userId: user._id,
      type,
      isDefault: !!isDefault,
      verified: false
    };

    if (type === 'card' || type === 'bank') {
      return NextResponse.json(
        {
          error:
            'Direct card and bank account storage is disabled. Juntas Seguras coordinates peer-to-peer payments (Zelle, Venmo, Cash App, PayPal) — configure your payout handle under Payout Methods instead.',
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        error:
          'Unsupported payment method type. Configure your peer-to-peer payout handle (Zelle, Venmo, Cash App, or PayPal) via /api/user/payout-method.',
      },
      { status: 400 }
    );

    // If this is set as default, update other payment methods
    if (isDefault) {
      await PaymentMethod.updateMany(
        { userId: user._id, deletedAt: null },
        { $set: { isDefault: false } }
      );
    }

    // Create the payment method
    const paymentMethod = new PaymentMethod(paymentMethodData);
    await paymentMethod.save();

    // Log activity
    await logActivity(user._id.toString(), 'payment_method_add', {
      methodId: paymentMethod._id.toString(),
      type,
    });

    return NextResponse.json({
      success: true,
      method: {
        id: paymentMethod._id,
        type: paymentMethod.type,
        name: paymentMethod.name,
        last4: paymentMethod.last4,
        isDefault: paymentMethod.isDefault,
        verified: paymentMethod.verified
      },
    });

  } catch (error) {
    console.error('Error creating payment method:', error);
    return NextResponse.json(
      { error: 'Failed to create payment method' },
      { status: 500 }
    );
  }
}

// DELETE /api/payments/methods - Delete a payment method
export async function DELETE(request: NextRequest) {
  try {
    // Authenticate user
    const userResult = await getCurrentUser();
    if (userResult.error) {
      return NextResponse.json(
        { error: userResult.error.message },
        { status: userResult.error.status }
      );
    }
    const user = userResult.user;

    const methodId = request.nextUrl.searchParams.get('id');

    if (!methodId) {
      return NextResponse.json(
        { error: 'Payment method ID is required' },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const PaymentMethod = getPaymentMethodModel();

    // Find the method and verify ownership
    const method = await PaymentMethod.findOne({
      _id: methodId,
      userId: user._id,
      deletedAt: null
    });

    if (!method) {
      return NextResponse.json(
        { error: 'Payment method not found' },
        { status: 404 }
      );
    }

    // Soft delete the method
    method.deletedAt = new Date();
    await method.save();

    // If this was the default method, set another one as default
    if (method.isDefault) {
      const remainingMethods = await PaymentMethod.find({
        userId: user._id,
        deletedAt: null
      }).sort({ createdAt: -1 });

      if (remainingMethods.length > 0) {
        remainingMethods[0].isDefault = true;
        await remainingMethods[0].save();
      }
    }

    // Log activity
    await logActivity(user._id.toString(), 'payment_method_remove', {
      methodId: methodId,
      type: method.type,
    });

    return NextResponse.json({
      success: true,
      message: 'Payment method deleted successfully',
    });

  } catch (error) {
    console.error('Error deleting payment method:', error);
    return NextResponse.json(
      { error: 'Failed to delete payment method' },
      { status: 500 }
    );
  }
}

// PATCH /api/payments/methods - Update a payment method (e.g., set as default)
export async function PATCH(request: NextRequest) {
  try {
    // Authenticate user
    const userResult = await getCurrentUser();
    if (userResult.error) {
      return NextResponse.json(
        { error: userResult.error.message },
        { status: userResult.error.status }
      );
    }
    const user = userResult.user;

    const body = await request.json();
    const { id, isDefault } = body;

    if (!id) {
      return NextResponse.json(
        { error: 'Payment method ID is required' },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const PaymentMethod = getPaymentMethodModel();

    // Find the method and verify ownership
    const method = await PaymentMethod.findOne({
      _id: id,
      userId: user._id,
      deletedAt: null
    });

    if (!method) {
      return NextResponse.json(
        { error: 'Payment method not found' },
        { status: 404 }
      );
    }

    // Update default status
    if (isDefault !== undefined) {
      if (isDefault) {
        // Remove default from all other methods
        await PaymentMethod.updateMany(
          { userId: user._id, deletedAt: null },
          { $set: { isDefault: false } }
        );
      }
      method.isDefault = isDefault;
      await method.save();
    }

    return NextResponse.json({
      success: true,
      method: {
        id: method._id,
        type: method.type,
        name: method.name,
        last4: method.last4,
        isDefault: method.isDefault,
      },
    });

  } catch (error) {
    console.error('Error updating payment method:', error);
    return NextResponse.json(
      { error: 'Failed to update payment method' },
      { status: 500 }
    );
  }
}

// Helper function to log activity
async function logActivity(userId: string, type: string, metadata: Record<string, unknown>) {
  await recordActivityLog(userId, ActivityType.PAYMENT_METHOD_REMOVE, {
    event: type,
    ...metadata,
  });
}
