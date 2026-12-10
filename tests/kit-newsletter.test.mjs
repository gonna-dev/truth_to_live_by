import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { saveDraft } from '../scripts/kit-newsletter.mjs';

test('draft command preserves privacy and reuses a saved broadcast ID', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'ttlb-kit-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const issue = { subject: 'Subject', preview_text: 'Preview', html: '<p>Issue</p>' };
  const config = { directory, key: 'test-key', template: 5, email: 'letters@example.com' };
  let creates = 0;
  const broadcast = { ...issue, id: 8, send_at: null, public: false, status: 'draft' };
  const fetcher = async (url, request) => {
    if (request.method === 'POST') {
      creates++;
      assert.equal(url, 'https://api.kit.com/v4/broadcasts');
      assert.deepEqual(JSON.parse(request.body), {
        email_template_id: 5,
        email_address: config.email,
        subject: issue.subject,
        preview_text: issue.preview_text,
        content: issue.html,
        send_at: null,
        public: false,
      });
    } else assert.equal(url, 'https://api.kit.com/v4/broadcasts/8');
    return Response.json({ broadcast });
  };
  assert.equal(await saveDraft(issue, config, fetcher), 8);
  assert.equal(await saveDraft(issue, config, fetcher), 8);
  assert.equal(creates, 1);
  await assert.rejects(
    saveDraft({ ...issue, html: 'Revised' }, config, fetcher),
    /different content/,
  );
  broadcast.public = true;
  await assert.rejects(saveDraft(issue, config, fetcher), /read-back/);
});

test('a lost create response prevents accidental duplicate drafts', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'ttlb-kit-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const config = { directory, key: 'test-key', template: 5, email: 'letters@example.com' };
  const issue = { subject: 'Subject', preview_text: 'Preview', html: '<p>Issue</p>' };
  await assert.rejects(
    saveDraft(issue, config, async () => {
      throw new Error('timeout');
    }),
    /timeout/,
  );
  await assert.rejects(
    saveDraft(issue, config, async () => assert.fail('Unexpected retry')),
    /unresolved/,
  );
});
