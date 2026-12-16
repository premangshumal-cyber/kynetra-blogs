// Plain text with explicit section headings. No editor HTML is interpreted.
export const pages={
 about:['About Kynetra Academic & Careers',`Find PhD admissions, research fellowships and government recruitment notices across India in one place. Kynetra is an independent information service for applicants, students and researchers.

## Find a relevant opportunity
Browse PhD admissions or research projects by subject, from geography to engineering. For recruitment, choose central government jobs or narrow state government jobs to a state or union territory. We aim to cover India nationwide. The lists are selective and may have gaps.

## Before you apply
Read the linked institutional advertisement for eligibility, fees, dates and the application method. We use official sources to prepare summaries. A notice moves to the archive after its listed closing day in India, or when an editor closes it. Check for a specific cut-off time in the original notice.

## Help improve a listing
Send the notice link and the latest institutional announcement through Contact. Advertisers have no say in our summaries or deadlines.`],
 contact:['Contact Kynetra',`Report a correction, suggest an opportunity or ask about advertising. For a changed deadline or broken document, include the Kynetra link and the institution’s latest notice. Send applications directly to the recruiting institution.

Please leave out identity numbers, passwords, application documents and payment details.`],
 privacy:['Privacy policy',`This notice describes how Kynetra Academic & Careers handles information. It is pending owner and legal review, including review under India’s Digital Personal Data Protection framework as its provisions take effect.

## When you contact us
We store your name, email, enquiry type, subject, message, optional link and submission time in our administrator inbox on Neon. Administrators use them to investigate and respond. The form requires your consent. Please avoid sensitive information. An address-derived rate-limit key helps prevent spam.

## Reading and saving notices
Public browsing does not require an account. Theme and saved notice preferences are kept in this browser. Clear site data to remove them. Studio uses authentication cookies and local browser storage for administrative work. Lock Studio after use on shared devices.

## Hosting, measurement and advertising
Search filters and terms appear in the page URL and may remain in your browser history and hosting logs. Avoid entering names, contact details or identifying numbers. Topic matching uses a catalogue of precomputed embeddings. Where an external search index is enabled, it receives search terms and public notice references to calculate matches. We do not send your query to an AI model provider. When analytics is enabled, we count recognised topics without profile filters unless your browser sends Do Not Track or Global Privacy Control. We report 30 days of topic counts. The daily search maintenance check removes older counts. If maintenance is interrupted, they remain until the next successful check.

Vercel serves the website and can process network addresses, URLs and request details in service logs. Private uploads use Vercel Blob. When analytics is enabled, we count notice views and advertisement clicks and impressions by day and item. The counting endpoint respects Do Not Track and Global Privacy Control signals. Institutional and advertiser websites have their own privacy practices.

## Retention and access
Enquiries remain in the restricted inbox until an administrator deletes them. There is no automatic deletion schedule. Hosting logs and infrastructure backups can have separate retention periods. Access controls limit who can read submissions. No online service can promise absolute security.

## Your choices
Choose Privacy request on Contact to ask about a message, correct it, withdraw consent, request deletion or raise a grievance. Include the original subject and date. We may need to confirm your identity before acting. This notice does not certify legal compliance.`],
 terms:['Terms and conditions',`Kynetra Academic & Careers provides independent summaries and links. It is not a government recruiting authority. Listing an institution does not imply an affiliation.

## Applications and eligibility
Read the original advertisement and any later corrections before applying. Dates, fees, criteria and procedures may change. The responsible institution decides eligibility, selection and admission. Kynetra cannot guarantee an interview, admission or employment.

## Responsible use
Do not impersonate an institution, send misleading opportunities, disrupt the service or misuse the contact form. Respect copyright in our summaries and in official documents. Link to the original source and obtain any permission required before reusing material.

## Other websites and updates
External services have their own terms. Paid placements are labelled separately and do not determine notice coverage. We may correct, update or archive a listing. Report errors through Contact. These terms are pending owner and legal review.`],
 advertising:['Advertising on Kynetra',`Reach readers browsing academic opportunities and recruitment notices. We consider relevant education, research, training and career services.

## Available placements
Placements include the header, notification feed, notice sidebar, mobile area and footer. Availability depends on the page and campaign schedule. Paid placements carry an advertising label and stay separate from official application links.

## What to send
Choose Advertising on Contact. Include the organisation, destination URL, suggested placement, dates and a short description. We review enquiries individually. We do not accept misleading offers, guaranteed selection, imitation application buttons or attempts to influence editorial decisions.`],
 'editorial-policy':['Editorial and verification policy',`Kynetra gives priority to notices issued by the responsible institution, department or recruitment board. Discovery and classification may use automation. A listing does not certify an individual manual review.

## Checking a notice
Compare the institution, advertisement number, programme or post, eligibility, dates and application instructions with the original. Check existing titles and reference numbers for duplicates. Link to the official source or provide the original PDF. A stored copy may predate a later amendment.

## Changes and closing dates
Use the newest official corrigendum to confirm extensions and changes. Update the deadline and identify the amendment in the summary. Mark cancellations and close the listing. Dated notices move out of active results after the closing day in India. Earlier closing times in the official document take priority.

## Corrections
Use Contact to send the Kynetra page, the disputed detail and the official evidence. Corrections may include a new link, revised summary or closure. Paid placements are labelled separately. Advertisers do not choose editorial listings.`],
 disclaimer:['Disclaimer',`Kynetra is an independent information platform. Recruiting bodies and universities make all application, eligibility and selection decisions.

## Check the official notice
The latest institutional advertisement and its amendments take precedence over our summaries. Verify qualifications, deadlines and payment instructions at the official source before applying. External links are provided for convenience. Kynetra cannot guarantee admission, selection or employment.`],
 accessibility:['Accessibility',`We aim to meet WCAG 2.2 Level AA. This is an accessibility goal, not a certification.

## Reading and navigating
Use Tab to reach Skip to content, then Enter to move past navigation. Shift+Tab moves back. A focus outline identifies the current control. Headings, landmarks, text labels and image alternatives help screen-reader users navigate. Form errors and confirmations are announced on the Contact page.

## Display preferences
Switch between light and dark mode in the header, or use browser zoom. The layout adapts to smaller screens. Deadlines and status are shown in text as well as colour.

## Known limitations
Institutional websites and scanned PDFs can have missing text, reading-order issues or poor contrast. Automated checks do not cover every browser or assistive device. To report a barrier, choose Accessibility on Contact and include the page, device, assistive technology and step that caused difficulty.`]
};
export const publicDefaults=new Set(['about','accessibility']);
export const validPage=key=>Object.hasOwn(pages,key);
export function defaultPage(key){
 const [title,body]=pages[key];
 return {title,heading:title,body,seoTitle:title+' | Kynetra',description:body.split('\n')[0].slice(0,210),updated:'2026-12-09'};
}
export async function policyPage(q,key){
 if(!validPage(key))return null;
 const {rows:[r]}=await q('SELECT live FROM editorial_pages WHERE slug=$1',[key]);
 const live=r?.live;
 return {...defaultPage(key),...(live?.body?.trim()&&live?.title?.trim()?live:{})};
}
export const topics=['General enquiry','Incorrect notification','Broken PDF','Incorrect deadline','Missing opportunity','Institutional submission','Advertising','Website feedback','Technical issue','Accessibility','Privacy request'];
