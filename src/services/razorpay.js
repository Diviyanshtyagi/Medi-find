const RAZORPAY_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

export function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve(false);
      return;
    }
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT_URL}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

/**
 * Opens official Razorpay Checkout modal for live keys.
 * Resolves with { razorpayOrderId, razorpayPaymentId, razorpaySignature } or rejects on dismiss/failure.
 */
export async function openRazorpayCheckout({
  keyId,
  orderId,
  amountInPaise,
  currency = 'INR',
  doctorName,
  clinicName,
  patientName,
  patientEmail,
  patientPhone,
}) {
  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    throw new Error('Failed to load Razorpay Checkout SDK.');
  }

  return new Promise((resolve, reject) => {
    const options = {
      key: keyId,
      amount: amountInPaise,
      currency,
      name: 'MediFind Healthcare',
      description: `Consultation · ${doctorName} (${clinicName})`,
      order_id: orderId,
      prefill: {
        name: patientName || '',
        email: patientEmail || '',
        contact: patientPhone || '',
      },
      theme: {
        color: '#0d9488',
      },
      handler: (response) => {
        resolve({
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
        });
      },
      modal: {
        ondismiss: () => {
          reject(new Error('Payment window closed before completion.'));
        },
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.on('payment.failed', (resp) => {
      reject(
        new Error(resp?.error?.description || 'Razorpay payment failed. Please try again.')
      );
    });
    rzp.open();
  });
}
