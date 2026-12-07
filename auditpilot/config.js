/** Public configuration only. Never put a Stripe or Gemini secret here. */
export const CONFIG = Object.freeze({
  STRIPE_PRO_MONTHLY: '',
  STRIPE_PRO_YEARLY: '',
  STRIPE_FIRM_MONTHLY: '',
  STRIPE_FIRM_YEARLY: '',
  CODE_GS_URL: '',
  SITE_URL: '',
  SUPPORT_EMAIL: 'elefficiencylabs@gmail.com',
  OCR_MODULE: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js',
  PDF_MODULE: 'https://cdn.jsdelivr.net/npm/jspdf@2.5.2/+esm'
});
