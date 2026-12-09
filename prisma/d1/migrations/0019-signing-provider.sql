-- Which e-signature service holds a deal's packet. Existing deals are LibreSign;
-- for Documenso deals libresign_uuid is the envelope id and
-- libresign_sign_request_uuid the recipient token.
ALTER TABLE onboarding_deals ADD COLUMN signing_provider TEXT NOT NULL DEFAULT 'libresign';
