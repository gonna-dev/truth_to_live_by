# Truth to Live By Kit migration

The local command prepares a reviewable issue or saves a private Kit draft. Beehiiv remains the selected website provider during the pilot.

## Render and test

Run from the website checkout. Point the issue folder at an existing newsletter package. For local previews, use the actual newsletter logo PNG from the Discipline package.

```powershell
node scripts/kit-newsletter.mjs $issueFolder --local-logo $logoPng --output $issueOutput
```

Use a separate, stable output folder per edition. Open `newsletter.html` and review `metadata.json` before using the live API. The Discipline graph is included from its local package. Rendered copy and metadata are generated artifacts.

## Kit account and pilot

1. Select the Free plan. In Kit, verify the sender and set the mailing address under Settings → Email. Use the Text only Classic template with Kit's native mailing address and unsubscribe footer. The draft renderer supplies the branded body and signoff. Footer variables belong in the Kit template because they appeared as literal text when inserted into the API body. Put a v4 API key in the process environment as `KIT_API_KEY` through local secret storage. Keep it out of chat, Git, command arguments and output files.
2. Use the landscape newsletter wordmark from the published Discipline edition as the header logo. The pilot uses its [existing public image](https://media.beehiiv.com/uploads/asset/file/3bea426e-7a2a-4b1c-91e1-739ac0b9fe8d/truthtoliveby_logo_1.jpg). Move that same asset to Kit or the project's public media host before retiring Beehiiv hosting. Use a public HTTPS URL for the Discipline graph if that edition is ever drafted in Kit.
3. Use the Spotlight Effect package with the same stable output folder and the Kit template ID and verified sender.

```powershell
node scripts/kit-newsletter.mjs $issueFolder --logo $hostedLogoUrl --output $issueOutput --draft --template-id $templateId --sender $verifiedSender
```

The command records the ID in `draft.json`. If creation returns an uncertain result, the `draft.pending` marker blocks automatic retry. Check Kit by subject and preview text first. If a matching draft exists, use it for the pilot and close the attempt manually. If Kit confirms no draft exists, remove the marker and retry. A saved ID with a different payload is held for review.

4. Preview on desktop and mobile in Kit. Verify the subject, preview text, logo, divider, qualifier, citations, Vault and sender footer. Use Kit's test-email option to the owner-approved inbox and repeat the comparison in the delivered message. Check the real email before enabling signup or scheduling.

## Website and audience cutover

1. Use the existing [Kit newsletter site](https://truthtoliveby.kit.com/) as the hosted signup page. Its public home has the email form. The internal Newsletter site form's API embed URL returns 404 when opened directly. Test successful confirmation and invalid-input recovery using an approved address. Verify the sender, footer and privacy copy with the owner.
2. With both December Beehiiv editions delivered, export the audience privately and import confirmed eligible subscribers into Kit under a migration tag. Exclude unsubscribed and suppressed addresses. Save only aggregate reconciliation counts in the project.
3. Prepare the site review build with `PUBLIC_NEWSLETTER_PROVIDER=kit`, the landing page as `PUBLIC_KIT_SIGNUP_URL`, and the existing privacy/newsletter flags set to true in the review environment. The Kit link is disabled in preview mode. The production release check requires Kit-specific verification in `config/release.json`. Record the reviewed privacy date and Kit verification evidence before updating release settings. Deploy only the approved change.
4. Verify the live link and reconcile any signups that reached Beehiiv during cutover. If the hosted route fails, restore the previous deployment and preserve any Kit signups for reconciliation. Keep access to the existing Beehiiv archive and the local issue packages.
5. Have the owner approve the first new edition, audience and Dublin send time. Schedule it in Kit and verify delivery. Record the verified workflow and any differences from the pilot.
