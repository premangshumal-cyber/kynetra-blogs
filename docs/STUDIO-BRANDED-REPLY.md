# Automatic branded reply

The existing mail-format.js renderer was recovered from the integration branch without merging unrelated work. Studio's Contact Inbox Reply by email prepares To, subject, reference, greeting, closing, signature and disclaimer, with an editable response marker. Actual sending is manual.

Default: the installed mail handler opens prefilled plain text. A mailto URI cannot carry HTML. The From address is chosen by the installed mail application's settings; set support@kynetra.in as the default.

Optional Zoho India HTML draft API: enable only after mailbox-owner authorization and verification that the existing plan permits it without extra cost. Set KYNETRA_ZOHO_DRAFTS=1, KYNETRA_ZOHO_CLIENT_ID, KYNETRA_ZOHO_CLIENT_SECRET, KYNETRA_ZOHO_REFRESH_TOKEN, KYNETRA_ZOHO_ACCOUNT_ID server-side for the intended environment. Keep credentials out of the repository/client, and staging separate. The minimum ZohoMail.messages.CREATE provider scope can also send messages, but this code only submits mode=draft. On success Studio opens the Zoho Drafts folder directly; open the newest message with the matching subject, replace the response marker, and send manually. The Drafts folder URL was verified in the real Zoho account. The editable draft opens with #compose (without a message-specific identifier); no supported one-click direct editor URI was verified. The plain text option remains accessible. No automatic sending, email status mutation, migrations, or DNS changes.

Reference: https://www.zoho.com/mail/help/api/post-save-draft-template.html. Until live authorization and a disposable draft are verified, HTML is implemented but inactive. Do not retry an ambiguous result before checking Drafts.
