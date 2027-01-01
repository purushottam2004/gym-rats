// Writes each app's public privacy policy and Echo's terms of use. Edit the text here, then run
// `node scripts/build-privacy-pages.mjs` from react-native/ and commit the pages.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const EFFECTIVE = '2 January 2027'

const account = [
  'Your email address and a scrambled (hashed) form of your password, used to sign you in.',
  'Your display name, username and profile photo, if you set them.',
]

const notes = [
  'Pages you write, their titles and how you arrange them in workspaces, including anything you import.',
  'Images and files you add to a page. They are kept private and reached through links that expire.',
]

const deviceAccess = {
  photos: 'Photos: only the pictures you pick. The app does not read the rest of your library.',
}

const apps = {
  echo: {
    name: 'Echo',
    out: 'apps/echo/public/privacy.html',
    deleteUrl: 'https://echo.sakhismritika.space/delete-account',
    collects: [
      'Food and water you log, foods and nutrient values you create, and your nutrient goals.',
      'Habits, habit sections, completions and reminder settings.',
      'Workouts: exercises, sets, repetitions, weights, cardio values, plans, and exercise pictures you add.',
      'Books, chapters, reading dates and reminders.',
      'Groups you create or join, and your posts, pictures, comments and reactions.',
      'Reports you send about posts, comments or people (with a copy of what was reported), the people you block, and when you accepted the terms of use.',
    ],
    device: [
      'Microphone: only while you record a voice entry.',
      'Camera: only when you take a picture in the app.',
      deviceAccess.photos,
      'Notifications: reminders are scheduled on your phone.',
      'Echo does not collect your location or read your calendar.',
    ],
    ai: [
      'If you log food, a set or habits by voice, the recording and the names in your own lists (foods, exercises or habits) are sent to OpenAI to turn speech into an entry.',
      'If you ask Echo to estimate a food or read a book from photos, those photos are sent to OpenAI.',
      'Echo does not store the recordings or those photos. OpenAI does not use data sent through its API to train its models by default, and may keep it for a limited period to detect abuse (see <a href="https://developers.openai.com/api/docs/guides/your-data">OpenAI’s data controls</a>).',
    ],
    shared: [
      'Echo has groups. Members of a group you belong to can see your name and photo, your food log and nutrient goals, your workouts and weekly plan, your habits and their progress (unless you limit a habit to certain groups), the foods you created, and the posts and books you share with that group.',
      'If you block someone, neither of you sees the other’s posts, comments or activity. Reports are seen only by Echo’s administrators.',
      'Exercises and their pictures form one catalogue that every signed-in user can see.',
      'Profile, post, group and exercise pictures are stored at web addresses that anyone who has the address can open.',
    ],
  },
  threads: {
    name: 'Threads',
    out: 'apps/threads/public/privacy.html',
    deleteUrl: 'https://threads.sakhismritika.space/delete-account',
    collects: [
      'Threads (tasks), their notes, status, deadlines and reminder settings.',
      'Roles, their descriptions and pictures.',
      'Calendar events you create in Threads.',
    ],
    device: [
      'Calendar: if you allow it, events already on your phone are shown beside your own. They are read on the phone and are not sent to our servers.',
      deviceAccess.photos,
      'Notifications: reminders are scheduled on your phone.',
    ],
    shared: [
      'Your threads, roles and events are visible only to your account. Role pictures are stored at web addresses that anyone who has the address can open.',
    ],
  },
  assets: {
    name: 'Assets',
    out: 'apps/assets/public/privacy.html',
    deleteUrl: 'https://assets.sakhismritika.space/delete-account',
    collects: [
      'Accounts you type in: names, types, units, quantities, status, descriptions and places.',
      'Transactions, your own categories and units, and exchange rates you set.',
      'Assets does not connect to any bank and does not move money.',
    ],
    device: ['Assets does not use your camera, microphone or photo library.'],
    shared: ['Your records are visible only to your account.'],
  },
  diary: {
    name: 'Diary',
    out: 'apps/diary/public/privacy.html',
    deleteUrl: 'https://diary.sakhismritika.space/delete-account',
    collects: notes,
    device: [deviceAccess.photos],
    shared: ['Your pages and files are visible only to your account.'],
  },
  forge: {
    name: 'Forge',
    out: 'apps/echo/public/forge-privacy.html',
    deleteUrl: 'https://echo.sakhismritika.space/delete-account',
    collects: notes,
    device: [deviceAccess.photos],
    shared: ['Your pages and files are visible only to your account.'],
  },
}

const list = (items) => `<ul>\n${items.map((item) => `<li>${item}</li>`).join('\n')}\n</ul>`

const STYLE = `<style>
:root { color-scheme: light dark; }
body { font: 16px/1.6 system-ui, sans-serif; max-width: 42rem; margin: 0 auto; padding: 24px; }
h1 { font-size: 1.6rem; line-height: 1.3; }
h2 { font-size: 1.15rem; margin-top: 2rem; }
</style>`

const document = (title, body) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${STYLE}
</head>
<body>
${body}
</body>
</html>
`

function terms() {
  return document(
    'Echo terms of use',
    `<h1>Echo terms of use</h1>
<p>Effective ${EFFECTIVE}. You agree to these terms before you post or comment in Echo.</p>

<h2>What is not allowed</h2>
<p>Do not post, comment, upload or share anything that:</p>
${list([
  'harasses, bullies, threatens or intimidates anyone;',
  'attacks or demeans people for their race, ethnicity, religion, caste, nationality, disability, sex, gender identity or sexual orientation;',
  'is sexually explicit, or sexualises or endangers a child in any way;',
  'shows or encourages violence, self-harm, suicide, eating disorders or dangerous acts;',
  'promotes illegal goods or activity;',
  'is spam, a scam, or pretends to be someone else;',
  'shares another person’s private information, or content you have no right to share.',
])}
<p>There is no tolerance for objectionable content or abusive users.</p>

<h2>Reporting and blocking</h2>
<p>Use the <b>⋯</b> button on a post or comment, or open a member’s page, to report it or the person, or to block them. We review reports, remove content that breaks these terms, and may remove the account that posted it.</p>

<h2>Your content</h2>
<p>You keep what you post. You let Echo store it and show it to the people you share it with.</p>

<h2>Leaving</h2>
<p>You can delete your account at any time from Profile, or at <a href="https://echo.sakhismritika.space/delete-account">https://echo.sakhismritika.space/delete-account</a>.</p>

<h2>Contact and privacy</h2>
<p>Write to the developer email address shown on the Google Play listing for Echo. How data is handled is in the <a href="/privacy.html">privacy policy</a>.</p>`,
  )
}

function page(app) {
  const processors = [
    'Supabase: database, sign-in and file storage, hosted in Tokyo, Japan.',
    'Vercel: hosts the website, and receives ordinary web request details such as your IP address.',
    'Expo: delivers app updates, and receives technical details about the app and device.',
    ...(app.ai ? ['OpenAI: reads the voice recordings and photos described above.'] : []),
    'An AI assistant, only if you connect one to your account through the Forge connector: it receives what you ask it to read or change.',
  ]
  return document(
    `${app.name} privacy policy`,
    `<h1>${app.name} privacy policy</h1>
<p>Effective ${EFFECTIVE}. This covers the ${app.name} app and website, run by its developer.</p>
<p>${app.name} is one of five apps (Echo, Threads, Assets, Diary and Forge) that share one account.</p>

<h2>What we collect</h2>
<p>For your account:</p>
${list(account)}
<p>What you save in ${app.name}:</p>
${list(app.collects)}

<h2>What the app can access on your device</h2>
${list(app.device)}
${app.ai ? `\n<h2>Voice and photo features</h2>\n${list(app.ai)}\n` : ''}
<h2>Who can see your data</h2>
${list(app.shared)}
<p>The developer can access stored data to run and repair the service.</p>

<h2>Companies that process data for us</h2>
${list(processors)}
<p>We do not sell your data, show advertising or use advertising or analytics trackers.</p>

<h2>Security</h2>
<p>Data is encrypted while it travels. Database rules limit each account to its own data and to what is shared with it.</p>

<h2>How long we keep it, and deleting it</h2>
<p>We keep your data until you delete it or delete your account.</p>
<p>To delete your account, open Profile in the app and choose <b>Delete account</b>, or use <a href="${app.deleteUrl}">${app.deleteUrl}</a>. This permanently removes the account and what you saved in all five apps, including uploaded pictures and files, straight away.</p>
<p>What stays, without your name: foods and exercises (with their pictures) that others use from the shared catalogue, and groups that still have other members. Copies in our providers’ logs and backups expire on their own schedules.</p>

<h2>Changes and contact</h2>
<p>Changes to this policy appear on this page with a new date. For privacy questions or requests, write to the developer email address shown on the Google Play listing for ${app.name}.</p>`,
  )
}

for (const app of Object.values(apps)) {
  const out = join(root, app.out)
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, page(app))
  console.log(app.out)
}
writeFileSync(join(root, 'apps/echo/public/terms.html'), terms())
console.log('apps/echo/public/terms.html')
