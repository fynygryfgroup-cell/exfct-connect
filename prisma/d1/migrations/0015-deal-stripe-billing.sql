-- Deal subscriptions move from Lago to Stripe Billing. Lago columns stay for deals invoiced before the move.
ALTER TABLE onboarding_deals ADD COLUMN stripe_customer_id TEXT;
ALTER TABLE onboarding_deals ADD COLUMN stripe_subscription_id TEXT;
