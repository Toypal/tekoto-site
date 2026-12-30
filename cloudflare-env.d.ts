declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    TEKOTO_VEHICLE_CONFIG_JSON?: string;
    BUCKET?: R2Bucket;
    STRIPE_SECRET_KEY?: string;
    STRIPE_WEBHOOK_SECRET?: string;
    STRIPE_LIVE_SECRET_KEY?: string;
    STRIPE_LIVE_WEBHOOK_SECRET?: string;
    PAYPAL_CLIENT_ID?: string;
    PAYPAL_CLIENT_SECRET?: string;
    PAYPAL_LIVE_CLIENT_ID?: string;
    PAYPAL_LIVE_CLIENT_SECRET?: string;
    TEKOTO_CHECKOUT_OPEN?: string;
    TEKOTO_PAYMENTS_PAUSED?: string;
    TEKOTO_FUNNEL_MODE?: string;
    TEKOTO_CAL_WEBHOOK_SECRET?: string;
    TEKOTO_KLAVIYO_API_KEY?: string;
    TEKOTO_OWNER_USER_ID?: string;
    TEKOTO_MAIL_WEBHOOK_URL?: string;
    TEKOTO_MAIL_WEBHOOK_SECRET?: string;
    TEKOTO_SHEET_WEBHOOK_URL?: string;
    TEKOTO_SHEET_WEBHOOK_SECRET?: string;
    META_TEKOTO_PIXEL_ID?: string;
    META_TEKOTO_CAPI_TOKEN?: string;
    GA4_API_SECRET?: string;
    OPENAI_ADS_CONVERSIONS_API_KEY?: string;
    TWILIO_ACCOUNT_SID?: string;
    TWILIO_API_KEY?: string;
    TWILIO_API_SECRET?: string;
    TWILIO_VERIFY_SERVICE_SID?: string;
  }
}
