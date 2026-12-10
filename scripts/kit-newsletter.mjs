import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const red = '#C23B22';
const paper = '#F7F7F7';
const signoff = 'TRUTH TO LIVE BY / ONE USEFUL IDEA, THOUGHTFULLY EXPLORED';
const escape = (text) =>
  text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

function httpsUrl(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password)
    throw new Error('Expected an HTTPS URL');
  return escape(url.href);
}

function formatInline(line, references) {
  const parts = line.split(
    /(\[[^\]\n]+\]\(https:\/\/[^\s)]+\)|https:\/\/[^\s)]+|\[\d+\]|\*\*[^*]+\*\*|\*[^*]+\*)/g,
  );
  return parts
    .map((part, i) => {
      if (i % 2 === 0) return escape(part);
      const link = part.match(/^\[([^\]]+)\]\((.+)\)$/);
      if (link) return anchor(link[1], link[2]);
      if (part.startsWith('[')) {
        const target = references.get(part.slice(1, -1));
        if (!target) throw new Error('Missing evidence destination for ' + part);
        return anchor(part, target);
      }
      if (part.startsWith('https://')) {
        const url = part.replace(/[.,]+$/, '');
        return anchor(url, url) + escape(part.slice(url.length));
      }
      if (part.startsWith('**')) return '<strong>' + escape(part.slice(2, -2)) + '</strong>';
      return '<em>' + escape(part.slice(1, -1)) + '</em>';
    })
    .join('');
}

function anchor(label, url) {
  return (
    '<a style="color:' +
    red +
    ';text-decoration:underline;overflow-wrap:anywhere" href="' +
    httpsUrl(url) +
    '">' +
    escape(label) +
    '</a>'
  );
}

function imageTag(url, alt, width) {
  return (
    '<img src="' +
    url +
    '" alt="' +
    escape(alt) +
    '" width="' +
    width +
    '" style="width:100%;max-width:' +
    width +
    'px;height:auto;display:block;margin:auto;border:0">'
  );
}

export function renderIssue(source, { logo, localLogo, figure, localFigure, kit = false }) {
  const copy = source.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  if (copy.includes('\u2014') || /\{\{|\{%/.test(copy))
    throw new Error('Remove em dashes and template directives from issue copy');
  const field = (name) => {
    const match = copy.match(new RegExp('^(?:\\*\\*)?' + name + ':(?:\\*\\*)? *(.+)$', 'mi'));
    if (!match) throw new Error('Missing ' + name);
    return match[1].trim();
  };
  const subject = field('Subject');
  const preview_text = field('Preview text');
  const firstHeading = copy.search(/^# (?!Newsletter \d+:).+$/m);
  if (firstHeading < 0) throw new Error('Missing reader-facing title');
  const body = copy.slice(firstHeading).trim();
  const sections = body.split(/\n\s*\n/);
  if (
    !/^## The Myth$/m.test(body) ||
    !/^## The Damage$/m.test(body) ||
    !/^## The Deep Dive:/m.test(body) ||
    !/^## The Application:/m.test(body) ||
    !/^## Sources & Evidence Notes$/m.test(body) ||
    ![1, 2, 3].every((n) => new RegExp('^#{2,3} Step ' + n + ':', 'm').test(body)) ||
    sections.filter((block) => /^\[Access the Protocol Vault\]/.test(block)).length !== 1 ||
    sections.filter((block) => /^(?:\*\*)?What this doesn['’]t mean:/.test(block)).length !== 1
  ) {
    throw new Error('Missing required newsletter sections');
  }
  const references = new Map(
    [
      ...body
        .split('## Sources & Evidence Notes')[1]
        .matchAll(/^(?:(\d+)\. |\[(\d+)\] ).*?(https:\/\/[^\s)]+).*$/gm),
    ].map((match) => [match[1] || match[2], match[3]]),
  );
  const inline = (line) => formatInline(line, references);
  const chunks = sections
    .filter((block) => block !== signoff)
    .map((block) => {
      const heading = block.match(/^(#{1,3}) (.+)$/);
      if (heading) {
        const level =
          heading[1].length === 1
            ? 1
            : /^The (Myth|Damage|Deep Dive:|Application:)|^Sources & Evidence Notes$/.test(
                  heading[2],
                )
              ? 2
              : 3;
        return (
          '<h' +
          level +
          ' style="margin:26px 0 10px;line-height:1.25;font-size:' +
          [0, 29, 22, 18][level] +
          'px;color:' +
          (level === 3 ? red : '#1A1A1A') +
          '">' +
          inline(heading[2]) +
          '</h' +
          level +
          '>'
        );
      }
      if (block.startsWith('> ')) {
        return (
          '<blockquote style="margin:22px 0;border-left:3px solid ' +
          red +
          ';padding:8px 18px;font-size:18px">' +
          inline(block.slice(2)) +
          '</blockquote>'
        );
      }
      const qualifier = block.match(/^(?:\*\*)?(What this doesn['’]t mean:)(?:\*\*)?\s+([\s\S]+)$/);
      if (qualifier) {
        return (
          '<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td bgcolor="' +
          red +
          '" style="padding:20px;color:' +
          paper +
          ';line-height:1.55"><strong>' +
          escape(qualifier[1]) +
          '</strong> ' +
          inline(qualifier[2]) +
          '</td></tr></table>'
        );
      }
      const vault = block.match(/^\[(Access the Protocol Vault)\]\(([^\s)]+)\)$/);
      if (vault) {
        return (
          '<table role="presentation" cellspacing="0" cellpadding="0" style="margin:18px 0"><tr><td bgcolor="' +
          red +
          '"><a style="display:inline-block;padding:13px 20px;color:#FFF;font-weight:bold;text-decoration:none" href="' +
          httpsUrl(vault[2]) +
          '">' +
          vault[1] +
          '</a></td></tr></table>'
        );
      }
      if (/^\[Insert assets\/discipline-response-schematic\.png here\]/.test(block)) {
        const image = figure ? httpsUrl(figure) : !kit && localFigure;
        if (!image) throw new Error('This edition requires a hosted figure URL for Kit');
        const caption = block.match(/^Caption: (.+)$/m)?.[1];
        return (
          imageTag(image, 'Illustrative adherence paths after a lapse', 552) +
          (caption ? '<p style="font-size:13px">' + inline(caption) + '</p>' : '')
        );
      }
      if (/^\[Insert /m.test(block)) throw new Error('Unresolved production note');
      const lines = block.split('\n');
      if (lines.every((line) => /^(\d+\. |\[\d+\] )/.test(line))) {
        return lines
          .map((line) => '<p style="margin:0 0 9px;font-size:14px">' + inline(line) + '</p>')
          .join('');
      }
      return '<p style="margin:0 0 16px">' + inline(lines.join(' ')) + '</p>';
    });
  const footer = kit
    ? '<p style="font-size:13px">{{ address }}<br><a href="{{ unsubscribe_url }}">Unsubscribe</a></p>'
    : '';
  const logoUrl = logo ? httpsUrl(logo) : !kit && localLogo;
  if (!logoUrl) throw new Error('Draft mode requires a public HTTPS logo URL');
  const logoTag = imageTag(logoUrl, 'Truth to Live By', 492);
  const html =
    '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"><title>' +
    escape(subject) +
    '</title></head><body style="margin:0;background:#FFF">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:' +
    paper +
    ';color:#1A1A1A;font-family:Arial,sans-serif;font-size:16px;line-height:1.6">' +
    '<tr><td align="center" style="padding:4px 0 30px">' +
    '<table role="presentation" width="88%" cellspacing="0" cellpadding="0">' +
    '<tr><td align="center" style="padding:0 3% 48px">' +
    logoTag +
    '</td></tr><tr><td bgcolor="' +
    red +
    '" height="6" style="background-color:' +
    red +
    ';font-size:0;line-height:6px">&nbsp;</td></tr></table></td></tr>' +
    '<tr><td style="padding:0 24px 24px">' +
    chunks.join('\n') +
    '<p style="margin:24px 0 0;font-size:12px;letter-spacing:1px;color:' +
    red +
    '">' +
    signoff +
    '</p>' +
    footer +
    '</td></tr></table></td></tr></table></body></html>';
  return { subject, preview_text, html };
}

export async function saveDraft(issue, { directory, key, template, email }, fetcher = fetch) {
  if (!key || !Number.isSafeInteger(template) || template < 1 || !email) {
    throw new Error('Draft mode requires KIT_API_KEY, a numeric --template-id and --sender');
  }
  const statePath = join(directory, 'draft.json');
  const lockPath = join(directory, 'draft.pending');
  const request = async (path, method = 'GET', body) => {
    const response = await fetcher('https://api.kit.com/v4/broadcasts' + path, {
      method,
      headers: { 'X-Kit-Api-Key': key, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
      redirect: 'error',
    });
    if (!response.ok) throw new Error('Kit returned HTTP ' + response.status);
    return (await response.json()).broadcast;
  };
  const payload = {
    email_template_id: template,
    email_address: email,
    subject: issue.subject,
    preview_text: issue.preview_text,
    content: issue.html,
    send_at: null,
    public: false,
  };
  const fingerprint = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  const verify = async (id) => {
    if (!Number.isSafeInteger(id) || id < 1) throw new Error('Invalid Kit draft ID');
    const saved = await request('/' + id);
    if (
      saved?.id !== id ||
      saved.status !== 'draft' ||
      saved.send_at !== null ||
      saved.public !== false ||
      saved.subject !== payload.subject ||
      saved.preview_text !== payload.preview_text
    ) {
      throw new Error('Kit read-back did not match the requested private draft');
    }
  };
  if (existsSync(statePath)) {
    const saved = JSON.parse(readFileSync(statePath, 'utf8'));
    if (saved.fingerprint !== fingerprint)
      throw new Error(
        'Draft exists for different content. Review the saved draft before replacing it.',
      );
    await verify(saved.id);
    return saved.id;
  }
  // Keep the marker after ambiguous errors so a retry cannot create a duplicate.
  try {
    writeFileSync(lockPath, fingerprint, { flag: 'wx' });
  } catch (error) {
    if (error.code === 'EEXIST')
      throw new Error('Prior creation is unresolved. Reconcile this issue in Kit before retrying.');
    throw error;
  }
  const created = await request('', 'POST', payload);
  if (!Number.isSafeInteger(created?.id) || created.id < 1)
    throw new Error('Kit did not return a valid draft ID');
  writeFileSync(lockPath, JSON.stringify({ id: created.id, fingerprint }, null, 2) + '\n');
  renameSync(lockPath, statePath);
  await verify(created.id);
  return created.id;
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      logo: { type: 'string' },
      'local-logo': { type: 'string' },
      figure: { type: 'string' },
      output: { type: 'string' },
      draft: { type: 'boolean' },
      'template-id': { type: 'string' },
      sender: { type: 'string' },
    },
  });
  if (
    positionals.length !== 1 ||
    (!values.logo && !values['local-logo']) ||
    !values.output ||
    (values.draft && !values.logo)
  ) {
    throw new Error(
      'Usage: node scripts/kit-newsletter.mjs ISSUE_FOLDER (--logo HTTPS_URL | --local-logo PNG) --output ISSUE_OUTPUT [--figure HTTPS_URL] [--draft --template-id ID --sender EMAIL]',
    );
  }
  const source = resolve(positionals[0]);
  const output = resolve(values.output);
  const figure = join(source, 'assets', 'discipline-response-schematic.png');
  const localFigure =
    !values.draft && existsSync(figure)
      ? 'data:image/png;base64,' + readFileSync(figure).toString('base64')
      : undefined;
  const issue = renderIssue(readFileSync(join(source, 'newsletter-copy.md'), 'utf8'), {
    logo: values.logo,
    figure: values.figure,
    localFigure,
    kit: values.draft,
    localLogo:
      !values.draft &&
      values['local-logo'] &&
      'data:image/png;base64,' + readFileSync(values['local-logo']).toString('base64'),
  });
  mkdirSync(output, { recursive: true });
  writeFileSync(join(output, 'newsletter.html'), issue.html);
  writeFileSync(
    join(output, 'metadata.json'),
    JSON.stringify(
      {
        subject: issue.subject,
        preview_text: issue.preview_text,
      },
      null,
      2,
    ) + '\n',
  );
  if (values.draft) {
    const id = await saveDraft(issue, {
      directory: output,
      key: process.env.KIT_API_KEY,
      template: Number(values['template-id']),
      email: values.sender,
    });
    console.log('Verified private Kit draft ' + id);
  } else console.log('Rendered ' + join(output, 'newsletter.html'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
