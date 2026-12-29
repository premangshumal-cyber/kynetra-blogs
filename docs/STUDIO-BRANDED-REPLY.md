# Branded replies in Studio

Choose **Branded reply in Zoho** in Contact Inbox. The server uses the original enquiry and Kynetra HTML renderer to save an unsent draft from support@kynetra.in. Open the newest matching subject in Zoho Drafts, replace [Write your response here], then review and send manually. The verified web link opens the folder. The desktop app can also open the saved draft from the same account.

A failed request stays visible and never launches the text composer. Check Drafts before retrying. The Open Zoho Drafts link also works when popups are blocked. Under Other reply options, Desktop reply (plain text only) uses mailto and omits the logo, colours and layout.

Optional Zoho India HTML draft API: enable only after mailbox-owner authorization and verification that the existing plan permits it without extra cost. Set KYNETRA_ZOHO_DRAFTS=1, KYNETRA_ZOHO_CLIENT_ID, KYNETRA_ZOHO_CLIENT_SECRET, KYNETRA_ZOHO_REFRESH_TOKEN, KYNETRA_ZOHO_ACCOUNT_ID server-side for the intended environment. Keep credentials out of the repository/client, and staging separate. The minimum ZohoMail.messages.CREATE provider scope can also send messages, but this code only submits mode=draft. On success Studio opens the Zoho Drafts folder directly; open the newest message with the matching subject, replace the response marker, and send manually. The Drafts folder URL was verified in the real Zoho account. The editable draft opens with #compose (without a message-specific identifier); no supported one-click direct editor URI was verified. The plain text option remains accessible. No automatic sending, email status mutation, migrations, or DNS changes.

Reference: https://www.zoho.com/mail/help/api/post-save-draft-template.html.
