// Bakes the Meta scope fix (live in-container since 2026-11-19) into the overlay image.
// Reason: app «Reels» (1104676215704151) does not grant instagram_manage_insights,
// pages_manage_engagement or read_insights; Facebook Login for Business may omit page
// scopes from /me/permissions. Without this patch, Add Channel / reconnect fails.
// Exact-anchor replacements: any anchor missing => exit 1 (image build fails closed).
import fs from 'node:fs';
import path from 'node:path';

const REL = 'dist/libraries/nestjs-libraries/src/integrations/social';
const APPS = ['backend', 'orchestrator'];

export const EDITS = {
  'instagram.provider.js': [
    ["            'instagram_manage_comments',\n            'instagram_manage_insights',\n        ];",
     "            'instagram_manage_comments',\n        ];"],
  ],
  'facebook.provider.js': [
    ["            'pages_manage_posts',\n            'pages_manage_engagement',\n            'pages_read_engagement',\n            'read_insights',\n        ];",
     "            'pages_read_engagement',\n            'pages_manage_posts',\n        ];"],
    ['        this.checkScopes(this.scopes, permissions);\n        const { id, name, picture }',
     '        // Facebook Login for Business may omit page scopes from user permissions; page access is verified by /me/accounts below.\n        const { id, name, picture }'],
  ],
};

export function patchText(name, text) {
  let out = text;
  for (const [from, to] of EDITS[name]) {
    const n = out.split(from).length - 1;
    if (n !== 1) throw new Error(`meta_scope_fix_anchor_${name}_${n}`);
    out = out.replace(from, to);
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = process.argv[2] || '/app';
  for (const app of APPS) {
    for (const name of Object.keys(EDITS)) {
      const file = path.join(root, 'apps', app, REL, name);
      fs.writeFileSync(file, patchText(name, fs.readFileSync(file, 'utf8')));
      process.stdout.write(`patched ${app}/${name}\n`);
    }
  }
}
