// Invented websites for the screenshots (see README.md in this folder).
//
// Each site is a complete HTML page, 1280×960, with its own colours and type, the way real sites differ from
// each other. make-screenshots.js renders it in Chromium and stores the capture as the tile's picture, the way
// Quick Dial NG captures a real page, so the tiles show real text and layout. The sites, their names and their
// texts are made up: no real brands, logos or people. The photographs in them are real ones from Wikimedia
// Commons, in the public domain or under CC0 (photos/CREDITS.md).
//
// Exports
//   SITES      [{ title, url, html }]  the sites; make-screenshots.js places them on the grid by title
//   WALLPAPER  html of a 1920×1200 background picture (a photograph of mountains at dusk)
//   repeat     f(0) + f(1) + … + f(n-1) as one string; dark-sites.js uses it too
//
// To add a site: append { title, url, html: page(css, body) } to SITES and name it in a layout of
// make-screenshots.js. A tile is about a fifth of the page's size, so use large type (the base is 26px) and
// strong colours, and keep what matters in the top 790px: the tile's title covers the rest. For a picture, put a
// JPEG in photos/, add it to photos/CREDITS.md and draw it with picture('its-name').
'use strict';

const fs = require('fs'), path = require('path');
const PHOTOS_FOLDER = path.join(__dirname, 'photos');
/** The photograph photos/<name>.jpg as a data URL, so a page needs no server to show it. */
const photoUrl = name => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(PHOTOS_FOLDER, name + '.jpg')).toString('base64');
/** A box filled with the photograph photos/<name>.jpg, cropped to fit; css: more styles of the box, such as its size. */
const picture = (name, css = '') => `<div class="pic" style="background:url(${photoUrl(name)}) center/cover;${css}"></div>`;

const SANS = '"Segoe UI",system-ui,sans-serif', SERIF = 'Georgia,serif';
const BASE = `*{box-sizing:border-box;margin:0;padding:0}body{width:1280px;height:960px;overflow:hidden;font:26px/1.4 ${SANS};color:#1f2328;background:#fff;position:relative}
	.row{display:flex}.muted{color:#6b7280}.pic{flex:none;overflow:hidden}b{font-weight:600}.grow{flex:1;min-width:0}.nowrap{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}`;
/** A full page: the shared base styles, the site's own CSS, and its body HTML. */
const page = (css, body) => `<!doctype html><html><head><meta charset="utf-8"><style>${BASE}${css}</style></head><body>${body}</body></html>`;
/** f(0) + f(1) + … + f(n-1) as one string. */
const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

// ---------- what the sites show ----------
const MAIL = [ // [sender, colour, subject, snippet, time, unread, label]
	['Ana Kovač', '#e8710a', 'Photos from the weekend', 'Here are the ones from the lake', '09:41', true, null],
	['Hiking Club', '#0b8043', 'Saturday route: Mosor ridge', 'We meet at 7:30 at the usual place', '08:15', true, ['Travel', '#0b8043']],
	['Marko', '#1a73e8', 'Re: Router settings', 'That worked, thanks!', 'Yesterday', false, null],
	['City Library', '#8e24aa', 'Your reservation is ready', 'The book you reserved is waiting', 'Yesterday', true, null],
	['Olena', '#d93025', 'Recipe you asked for', 'Varenyky with potatoes and mushrooms', 'Mon', false, null],
	['Garden Store', '#f6bf26', 'Autumn bulbs are here', 'Plant now for spring colour', 'Sun', false, ['Offers', '#e8710a']],
	['Ivan Petrenko', '#12b5cb', 'Conference slides', 'Attached are the slides from Tuesday', 'Sat', true, ['Work', '#1a73e8']],
	['Luka', '#5f6368', 'Ferry times', 'The 15:30 ferry is fully booked', 'Fri', false, null]];
const VIDEOS = [ // [photo, title, channel, views, length, channel colour]
	['coast', 'Walking the old Dalmatian coast road', 'Slow Roads', '8K views', '24:10', '#e8710a'], ['bread', 'Sourdough for beginners, step by step', 'Bake at Home', '40K views', '18:42', '#d93025'],
	['nightsky', 'Night sky timelapse, Velebit', 'Dark Skies', '62K views', '9:05', '#8e24aa'], ['guitar', 'Learn ten guitar chords in a week', 'String Notes', '66K views', '15:30', '#1a73e8'],
	['glacier', 'How glaciers shape valleys', 'Earth Explained', '53K views', '12:18', '#12b5cb'], ['kayak', 'Building a kayak from plywood', 'Workbench', '87K views', '33:51', '#0b8043']];
const FILES = [['dir', 'src', 'Move the calendar view into its own module', '2 days ago'], ['dir', 'data', 'Add frost dates for coastal regions', '2 days ago'], ['dir', 'tests', 'Cover sowing windows for the north', 'last week'],
	['file', 'README.md', 'Explain how to add a new region', '3 weeks ago'], ['file', 'package.json', 'Update dependencies', 'last month'], ['file', 'planner.config.js', 'Default to metric units', '5 months ago']];
const HOURS = [['14:00', 'sun', 18], ['15:00', 'sun', 18], ['16:00', 'part', 17], ['17:00', 'sun', 16], ['18:00', 'part', 15], ['19:00', 'cloud', 14], ['20:00', 'moon', 13]];
const DAYS = [['Today', 'sun', 11, 18], ['Wed', 'part', 10, 17], ['Thu', 'rain', 12, 19], ['Fri', 'cloud', 9, 15], ['Sat', 'sun', 8, 14]];
const PRODUCTS = [['mug', 'Stoneware mug, white glaze', '€14', null], ['notebook', 'Notebooks, set of six', '€12', '−20%'], ['lamp', 'Table lamp, brass', '€89', null],
	['plant', 'Anthurium in a pot', '€27', null], ['guitar', 'Acoustic guitar, used', '€120', 'New'], ['cup', 'Espresso cup and saucer', '€9', null]];
const EVENTS = [ // [day 0–6, start hour, hours, title, colour]
	[0, 10, 2, 'Project review', '#1a73e8'], [1, 8, 1, 'Team stand-up', '#0b8043'], [1, 13, 1, 'Call with Ivan', '#1a73e8'], [1, 14.5, 1.5, 'Library', '#f6bf26'],
	[2, 12, 1.5, 'Yoga', '#0b8043'], [3, 9, 1.5, 'Dentist', '#d93025'], [3, 14, 1.5, 'Code review', '#8e24aa'], [4, 11, 1, 'Lunch with Ana', '#e8710a'],
	[5, 9, 1, 'Ferry to Hvar', '#12b5cb'], [5, 10, 2.5, 'Farmers market', '#0b8043'], [6, 14.5, 2, 'Family dinner', '#e8710a'], [0, 15, 1, 'Gym', '#5f6368']];
const TRACKS = [['rain', 'Still Water', 'Mira Holm', '3:10'], ['piano', 'Under the Linden', 'Mira Holm', '4:17'], ['fog', 'Harbour Lights', 'Mira Holm', '5:24'],
	['vinyl', 'Slow September', 'Mira Holm', '3:31'], ['citynight', 'Window Seat', 'Mira Holm', '4:38'], ['rain', 'Small Hours', 'Mira Holm', '1:45']];
const GALLERY = [ // rows of [photo, width in px]; each row is 1232 wide with its gaps
	['Saturday, 31 October · Mosor', [['trail', 420], ['lake', 500], ['autumn', 300]]],
	['Sunday, 25 October · Lake Bled', [['kayak', 360], ['oldtown', 290], ['cat', 280], ['beach', 284]]],
	['Saturday, 17 October · Home', [['pumpkins', 470], ['sunrise', 330], ['forest', 420]]]];
const TRAILS = [['hut', 'Hut above the clouds', '12 km · Moderate', '#e8710a'], ['lake', 'Three lakes loop', '8 km · Easy', '#0b8043'], ['forest', 'Old beech forest', '15 km · Hard', '#d93025']];

/** A small weather sign drawn with CSS: sun, part (sun behind a cloud), cloud, rain or moon; size in px. */
function sky(kind, size) {
	const sun = `<i style="position:absolute;width:${size * .62}px;height:${size * .62}px;border-radius:50%;background:#ffd23f;box-shadow:0 0 ${size * .3}px #ffe27a;left:${kind === 'sun' ? size * .19 : size * .3}px;top:${kind === 'sun' ? size * .19 : size * .04}px"></i>`;
	const cloud = `<i style="position:absolute;left:${size * .04}px;top:${size * .42}px;width:${size * .8}px;height:${size * .4}px;border-radius:${size}px;background:#fff"></i><i style="position:absolute;left:${size * .22}px;top:${size * .24}px;width:${size * .42}px;height:${size * .42}px;border-radius:50%;background:#fff"></i>`;
	const rain = repeat(3, drop => `<i style="position:absolute;left:${size * (.25 + drop * .2)}px;top:${size * .86}px;width:${size * .07}px;height:${size * .16}px;border-radius:9px;background:#bfe0ff;transform:rotate(18deg)"></i>`);
	const moon = `<i style="position:absolute;left:${size * .2}px;top:${size * .16}px;width:${size * .6}px;height:${size * .6}px;border-radius:50%;box-shadow:inset ${-size * .16}px ${-size * .06}px 0 #fff3c4"></i>`;
	return `<span style="position:relative;display:inline-block;width:${size}px;height:${size}px">${{ sun, part: sun + cloud, cloud, rain: cloud + rain, moon }[kind]}</span>`;
}

const SITES = [
	{ title: 'Inbox', url: 'https://mailbox.example/', html: page(`
		header{height:100px;background:#1f4fd8;color:#fff;align-items:center;padding:0 32px;gap:36px}.logo{font-size:38px;font-weight:700}
		.search{flex:1;height:60px;border-radius:30px;background:rgba(255,255,255,.2);padding:0 28px;line-height:60px;color:#dbe6ff}
		.me{width:60px;height:60px;border-radius:50%;background:#ffb74d;color:#5d3a00;text-align:center;line-height:60px;font-weight:700}
		aside{width:290px;background:#f2f6fc;padding:26px 18px;height:860px}.compose{background:#c2e7ff;border-radius:22px;padding:20px 30px;font-weight:600;font-size:28px;display:inline-block;margin-bottom:22px}
		aside p{padding:11px 22px;border-radius:30px;display:flex;justify-content:space-between}aside p.on{background:#d3e3fd;font-weight:700}
		.mail{height:107px;align-items:center;gap:22px;padding:0 30px;border-bottom:1px solid #e5e9f0}.mail.new{background:#fff;font-weight:700}.mail:not(.new){background:#f6f8fc}
		.who{width:62px;height:62px;border-radius:50%;color:#fff;text-align:center;line-height:62px;font-size:30px;font-weight:700;flex:none}
		.from{font-size:27px}.subject{font-size:25px}.subject span{font-weight:400;color:#6b7280}.time{font-size:22px;color:#4b5563}
		.tag{font-size:19px;font-weight:700;color:#fff;border-radius:8px;padding:2px 12px;margin-right:10px}`, `
		<header class="row"><div class="logo">✉ Mailbox</div><div class="search">Search mail</div><div class="me">Y</div></header>
		<div class="row"><aside><div class="compose">✎ Compose</div><p class="on">Inbox <span>4</span></p><p>Starred</p><p>Sent</p><p>Drafts</p><p>Travel</p><p>Receipts</p></aside>
		<main class="grow">${MAIL.map(([from, colour, subject, snippet, time, unread, label]) => `<div class="row mail${unread ? ' new' : ''}"><div class="who" style="background:${colour}">${from[0]}</div>
			<div class="grow"><div class="from nowrap">${from}</div><div class="subject nowrap">${label ? `<span class="tag" style="background:${label[1]};color:#fff">${label[0]}</span>` : ''}${subject} <span>— ${snippet}</span></div></div>
			<div class="time">${time}</div></div>`).join('')}</main></div>`) },

	{ title: 'Morning Post', url: 'https://morningpost.example/', html: page(`
		body{background:#fbf8f1;font-family:${SERIF};color:#141414}.strip{background:#141414;color:#fff;font:600 20px/52px ${SANS};padding:0 36px;justify-content:space-between}
		.strip b{background:#c8102e;padding:8px 22px;border-radius:4px}h1{font-size:92px;line-height:1.25;text-align:center;font-weight:700;letter-spacing:-1px}
		nav{font:700 19px/50px ${SANS};letter-spacing:2px;text-transform:uppercase;text-align:center;border-top:3px double #141414;border-bottom:1px solid #141414;margin:0 36px 26px;word-spacing:26px}
		.lead{width:800px;margin-left:36px;position:relative}.live{position:absolute;left:18px;top:18px;background:#c8102e;color:#fff;font:700 20px/1 ${SANS};padding:9px 14px;letter-spacing:1px}
		.kicker{font:700 18px/1 ${SANS};letter-spacing:2px;color:#c8102e;text-transform:uppercase;margin:16px 0 8px}h2{font-size:50px;line-height:1.12}
		.side{width:372px;margin-left:36px}.side h3{font-size:31px;line-height:1.15;margin-bottom:22px}`, `
		<div class="row strip"><span>Tuesday, 3 November 2026 · Split 18°</span><b>Subscribe</b></div><h1>The Morning Post</h1><nav>World Science Culture Travel Opinion</nav>
		<div class="row"><div class="lead">${picture('news-hero', 'width:800px;height:372px')}<div class="live">● LIVE</div><div class="kicker">Environment</div>
			<h2>Coastal towns plant a mile of dunes to hold back winter storms</h2></div>
		<div class="side">${picture('news-comet', 'width:372px;height:176px')}<div class="kicker">Science</div><h3>A quiet comet returns after 400 years</h3>
			${picture('news-train', 'width:372px;height:176px')}<div class="kicker">Travel</div><h3>Slow trains through the mountains</h3></div></div>`) },

	{ title: 'Streamly', url: 'https://streamly.example/', html: page(`
		body{background:#0f1014;color:#fff}header{height:96px;align-items:center;padding:0 32px;gap:36px}.logo{font-size:40px;font-weight:800;letter-spacing:-1px}.logo i{color:#ff2d46;font-style:normal}
		.search{flex:1;height:58px;border-radius:29px;background:#1c1d24;border:2px solid #30323c;padding:0 28px;line-height:54px;color:#8b8e9a}
		.me{width:58px;height:58px;border-radius:50%;background:#7c4dff}.chips{padding:0 32px 22px;gap:14px}.chips span{background:#24262f;border-radius:12px;padding:8px 22px;font-size:22px;font-weight:600}.chips .on{background:#fff;color:#0f1014}
		.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:26px 22px;padding:0 32px}.thumb{position:relative;border-radius:16px;overflow:hidden}
		.len{position:absolute;right:10px;bottom:10px;background:rgba(0,0,0,.82);font-size:19px;font-weight:700;padding:2px 9px;border-radius:6px}
		.info{gap:14px;margin-top:14px}.by{width:46px;height:46px;border-radius:50%;flex:none}.name{font-size:24px;font-weight:700;line-height:1.2}.meta{font-size:19px;color:#9a9dab;margin-top:5px}`, `
		<header class="row"><div class="logo"><i>▶</i> Streamly</div><div class="search">Search</div><div class="me"></div></header>
		<div class="row chips"><span class="on">All</span><span>Travel</span><span>Cooking</span><span>Music</span><span>Nature</span><span>Science</span><span>Woodworking</span></div>
		<div class="grid">${VIDEOS.map(([photo, title, channel, views, length, colour]) => `<div><div class="thumb">${picture('video-' + photo, 'width:100%;height:222px')}<div class="len">${length}</div></div>
			<div class="row info"><div class="by" style="background:${colour}"></div><div><div class="name">${title}</div><div class="meta">${channel} · ${views}</div></div></div></div>`).join('')}</div>`) },

	{ title: 'Repo', url: 'https://repo.example/', html: page(`
		body{background:#0d1320;color:#e6edf3;font-size:24px}header{height:88px;background:#161d2d;align-items:center;padding:0 32px;gap:36px;border-bottom:1px solid #2a3347}
		.logo{font-size:36px;font-weight:800}.logo i{color:#3fb950;font-style:normal}header span{color:#9aa7b8;font-weight:600}
		h1{font-size:40px;font-weight:400;padding:26px 32px 8px;color:#58a6ff}h1 b{font-weight:700}h1 small{font-size:19px;color:#9aa7b8;border:1px solid #3a455a;border-radius:20px;padding:3px 14px;vertical-align:middle;margin-left:10px}
		.tabs{padding:0 32px;gap:34px;border-bottom:1px solid #2a3347;font-weight:600;color:#9aa7b8}.tabs span{padding:12px 0}.tabs .on{color:#fff;border-bottom:4px solid #f78166}.tabs em{font-style:normal;background:#2a3347;border-radius:20px;padding:1px 11px;font-size:19px}
		.files{flex:1;margin:26px 0 0 32px;border:1px solid #2a3347;border-radius:12px;overflow:hidden}.last{background:#161d2d;padding:15px 20px;gap:14px;align-items:center}
		.dot{width:38px;height:38px;border-radius:50%;background:#e8710a;flex:none}.ok{color:#3fb950;font-weight:700;margin-left:auto}
		.file{padding:13px 20px;border-top:1px solid #2a3347;gap:16px}.file b{width:230px;color:#e6edf3;flex:none}.file i{font-style:normal;width:30px;flex:none}.file .muted{color:#8b98aa}
		aside{width:372px;margin:26px 32px 0 28px}aside h4{font-size:24px;margin-bottom:8px}aside p{color:#9aa7b8;line-height:1.35;margin-bottom:22px}
		.bar{height:16px;border-radius:8px;overflow:hidden;margin-bottom:12px}.key{font-size:20px;gap:8px;align-items:center;margin-right:16px}.key i{width:16px;height:16px;border-radius:50%}
		.heat{display:grid;grid-template-columns:repeat(17,1fr);gap:5px;margin-top:8px}.heat i{aspect-ratio:1;border-radius:4px}`, `
		<header class="row"><div class="logo"><i>◆</i> Repo</div><span>Pull requests</span><span>Issues</span><span>Explore</span></header>
		<h1>olena / <b>garden-planner</b> <small>Public</small></h1>
		<div class="row tabs"><span class="on">Code</span><span>Issues <em>8</em></span><span>Pull requests <em>2</em></span><span>Actions</span><span>Wiki</span></div>
		<div class="row"><div class="files"><div class="row last"><div class="dot"></div><b>olena</b><span class="nowrap">Add frost dates for coastal regions</span><span class="ok">✓ passing</span></div>
			${FILES.map(([kind, name, message, when]) => `<div class="row file"><i style="color:${kind === 'dir' ? '#54aeff' : '#8b98aa'}">${kind === 'dir' ? '▰' : '▯'}</i><b>${name}</b><span class="grow nowrap muted">${message}</span></div>`).join('')}</div>
		<aside><h4>About</h4><p>Plan what to sow and when, based on the frost dates where you live.</p><h4>Languages</h4>
			<div class="row bar"><i style="width:62%;background:#f1e05a"></i><i style="width:24%;background:#e34c26"></i><i style="width:14%;background:#a371f7"></i></div>
			<div class="row"><span class="row key"><i style="background:#f1e05a"></i>JS</span><span class="row key"><i style="background:#e34c26"></i>HTML</span><span class="row key"><i style="background:#a371f7"></i>CSS</span></div>
			<h4 style="margin-top:24px">218 commits this year</h4><div class="heat">${repeat(85, cell => `<i style="background:${['#1b2436', '#0e4429', '#006d32', '#26a641', '#39d353'][(cell * 7 + (cell % 5) * 3 + (cell % 3)) % 5]}"></i>`)}</div></aside></div>`) },

	{ title: 'Weather', url: 'https://weather.example/', html: page(`
		body{background:linear-gradient(180deg,#1556c8 0%,#2f86ea 45%,#7cc0ff 100%);color:#fff;padding:44px 52px}h1{font-size:60px;font-weight:700;line-height:1.1}.muted{color:#d5e8ff;font-size:28px}
		.now{align-items:center;gap:40px;margin:14px 0 30px}.deg{font-size:250px;font-weight:300;line-height:1;letter-spacing:-8px}.facts{font-size:28px;line-height:1.6;margin-left:auto;text-align:right}
		.card{background:rgba(255,255,255,.2);border-radius:28px;padding:22px 12px}.hour{flex:1;text-align:center;font-size:24px}.hour b{display:block;font-size:36px}
		.day{align-items:center;font-size:28px;padding:9px 22px;gap:20px}.day b{width:120px}.range{flex:1;height:12px;border-radius:6px;background:rgba(255,255,255,.25);position:relative}
		.range i{position:absolute;top:0;bottom:0;border-radius:6px;background:linear-gradient(90deg,#9be7ff,#ffd23f)}`, `
		<div class="row" style="justify-content:space-between"><div><h1>Split</h1><div class="muted">Partly cloudy · feels like 16°</div></div><div class="muted">Tuesday 14:00</div></div>
		<div class="row now"><div class="deg">18°</div>${sky('part', 230)}<div class="facts">Wind 12 km/h NE<br>Humidity 58%<br>UV index 2</div></div>
		<div class="row card">${HOURS.map(([time, kind, degrees]) => `<div class="hour">${time}<br>${sky(kind, 76)}<b>${degrees}°</b></div>`).join('')}</div>
		<div class="card" style="margin-top:22px;padding:10px 12px">${DAYS.map(([day, kind, low, high]) => `<div class="row day"><b>${day}</b>${sky(kind, 46)}<span>${low}°</span>
			<div class="range"><i style="left:${(low - 6) * 6}%;right:${(20 - high) * 6}%"></i></div><span>${high}°</span></div>`).join('')}</div>`) },

	{ title: 'Atlas Maps', url: 'https://atlasmaps.example/', html: page(`
		svg{position:absolute;inset:0}.box{position:absolute;left:30px;top:30px;width:540px;background:#fff;border-radius:22px;box-shadow:0 6px 28px rgba(0,0,0,.3);overflow:hidden}
		.search{font-size:30px;padding:20px 26px;border-bottom:1px solid #e5e7eb}.place{padding:20px 26px 26px}.place h2{font-size:38px;line-height:1.15}.stars{color:#f29900;font-size:26px}
		.go{gap:14px;margin-top:14px}.go span{border:2px solid #1a73e8;color:#1a73e8;border-radius:30px;padding:9px 24px;font-weight:700;font-size:24px}.go .on{background:#1a73e8;color:#fff}
		.zoom{position:absolute;right:30px;bottom:30px;background:#fff;border-radius:16px;box-shadow:0 3px 14px rgba(0,0,0,.3);font-size:44px;line-height:70px;width:70px;text-align:center;color:#444}`, `
		<svg viewBox="0 0 1280 960"><rect width="1280" height="960" fill="#f3efe4"/>
			<path d="M0 760 C180 700 300 800 470 760 S760 640 900 700 S1150 560 1280 600 V960 H0Z" fill="#8fc7f4"/>
			<path d="M640 0 h260 l60 150 -110 120 -230 -40Z" fill="#c4e4ad"/><path d="M930 330 l210 -40 90 160 -190 110 -150 -90Z" fill="#c4e4ad"/><path d="M-20 380 l210 -30 60 170 -270 90Z" fill="#c4e4ad"/>
			<g fill="#e4dccb">${repeat(46, block => `<rect x="${580 + (block * 173) % 690}" y="${20 + (block * 97) % 560}" width="${52 + block % 3 * 18}" height="${38 + block % 4 * 10}" rx="5" transform="rotate(-12 ${580 + (block * 173) % 690} ${20 + (block * 97) % 560})"/>`)}</g>
			<g fill="none" stroke-linecap="round"><g stroke="#d9d2c0" stroke-width="30"><path d="M600 -20 L760 760"/><path d="M-20 300 L1300 80"/><path d="M880 -20 L1010 700"/><path d="M-20 600 L1300 380"/><path d="M1150 -20 L1230 620"/><path d="M300 620 L420 -20"/></g>
			<g stroke="#fff" stroke-width="24"><path d="M600 -20 L760 760"/><path d="M-20 300 L1300 80"/><path d="M880 -20 L1010 700"/><path d="M-20 600 L1300 380"/><path d="M1150 -20 L1230 620"/><path d="M300 620 L420 -20"/></g>
			<path d="M-20 470 L1300 250" stroke="#f0b93a" stroke-width="40"/><path d="M-20 470 L1300 250" stroke="#ffe08a" stroke-width="32"/>
			<path d="M700 470 L746 690 L1030 640" stroke="#fff" stroke-width="22"/><path d="M700 470 L746 690 L1030 640" stroke="#1a73e8" stroke-width="13"/></g>
			<circle cx="700" cy="470" r="15" fill="#fff" stroke="#1a73e8" stroke-width="7"/>
			<g font-family="Segoe UI,Inter,sans-serif" font-size="26" fill="#6b6a63"><text x="930" y="210">Old Town</text><text x="1010" y="450" fill="#3d7a2c">City Park</text><text x="700" y="120" fill="#3d7a2c">Marjan</text><text x="120" y="880" fill="#2f6fa8" font-style="italic" font-size="32">Adriatic Sea</text><text x="330" y="408" font-weight="700" fill="#8a6100">D8</text></g>
			<path d="M1030 640 c-36 -52 -52 -76 -52 -100 a52 52 0 0 1 104 0 c0 24 -16 48 -52 100Z" fill="#ea4335" stroke="#b3261e" stroke-width="3"/><circle cx="1030" cy="540" r="19" fill="#fff"/></svg>
		<div class="box"><div class="search">🔍 Riva promenade</div>${picture('map-place', 'width:540px;height:250px')}
			<div class="place"><h2>Riva promenade</h2><div class="stars">★★★★★ <span class="muted">4.7 (2,310)</span></div><div class="row go"><span class="on">Directions</span><span>Save</span><span>Share</span></div></div></div>
		<div class="zoom">+<br>−</div>`) },

	{ title: 'Market', url: 'https://market.example/', html: page(`
		body{background:#faf6f0}header{height:100px;background:#d6522b;color:#fff;align-items:center;padding:0 32px;gap:32px}.logo{font-size:42px;font-weight:800;letter-spacing:-1px}
		.search{flex:1;height:60px;border-radius:12px;background:#fff;color:#8a8f98;padding:0 24px;line-height:60px}.basket{font-size:28px;font-weight:700;white-space:nowrap}.basket i{background:#ffd23f;color:#3a1c00;border-radius:20px;padding:2px 13px;font-style:normal}
		h2{font-size:40px;padding:24px 32px 18px}h2 span{float:right;font-size:24px;font-weight:600;color:#d6522b;margin-top:10px}
		.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;padding:0 32px}.item{background:#fff;border-radius:16px;overflow:hidden;position:relative;box-shadow:0 2px 8px rgba(60,30,0,.12)}
		.item p{padding:12px 18px 0;font-size:23px}.item b{display:block;padding:0 18px 14px;font-size:34px;font-weight:800}
		.badge{position:absolute;left:14px;top:14px;background:#d6522b;color:#fff;font-weight:800;font-size:21px;border-radius:8px;padding:3px 12px}`, `
		<header class="row"><div class="logo">Market</div><div class="search">Search for anything</div><div class="basket">Basket <i>2</i></div></header>
		<h2>Autumn at home <span>See all ›</span></h2>
		<div class="grid">${PRODUCTS.map(([photo, name, price, badge]) => `<div class="item">${picture('shop-' + photo, 'width:100%;height:230px')}${badge ? `<div class="badge">${badge}</div>` : ''}<p class="nowrap">${name}</p><b>${price}</b></div>`).join('')}</div>`) },

	{ title: 'Lighthouse – Wiki', url: 'https://wikinotes.example/', html: page(`
		aside{width:230px;height:960px;background:#f6f6f6;border-right:1px solid #d5d8dc;padding:30px 24px;font-size:22px;color:#3366cc;line-height:2}
		.globe{width:130px;height:130px;border-radius:50%;margin:0 auto 6px;background:radial-gradient(circle at 35% 30%,#fff,#c9ccd1 70%,#9aa0a6);font:700 76px/130px ${SERIF};color:#54595d;text-align:center}
		.name{font:400 25px/1.2 ${SERIF};color:#202122;text-align:center;margin-bottom:22px}main{padding:26px 36px;font-size:25px;line-height:1.5;color:#202122}
		.tabs{font-size:21px;gap:26px;color:#3366cc;border-bottom:1px solid #a2a9b1;margin:0 -36px 14px;padding:0 36px}.tabs span{padding-bottom:8px}.tabs .on{color:#202122;border-bottom:3px solid #202122}
		h1{font:400 66px/1.2 ${SERIF};border-bottom:1px solid #a2a9b1;margin-bottom:6px}h2{font:400 42px/1.3 ${SERIF};border-bottom:1px solid #a2a9b1;margin:10px 0}
		a{color:#3366cc}p{margin-bottom:14px}.info{float:right;width:400px;margin:8px 0 14px 30px;border:1px solid #a2a9b1;background:#f8f9fa;padding:10px;font-size:21px}
		.info h3{text-align:center;font-size:24px;background:#cedff2;padding:5px;margin-bottom:8px}.info td{padding:3px 8px;vertical-align:top}.info td:first-child{font-weight:700;white-space:nowrap}`, `
		<div class="row"><aside><div class="globe">W</div><div class="name">Wiki Notes</div>Main page<br>Contents<br>Current events<br>Random article<br>About<br>Help<br>Community</aside>
		<main class="grow"><div class="row tabs"><span class="on">Article</span><span>Talk</span><span style="margin-left:auto">Read</span><span>Edit</span><span>View history</span></div>
			<h1>Lighthouse</h1><div class="muted" style="font-size:20px;margin-bottom:10px">From Wiki Notes, the free encyclopedia</div>
			<div class="info"><h3>Lighthouse</h3>${picture('lighthouse', 'width:378px;height:300px')}<table><tr><td>Type</td><td>Navigational aid</td></tr><tr><td>First built</td><td>c. 280 BC</td></tr><tr><td>Light source</td><td>LED, formerly oil lamps</td></tr></table></div>
			<p>A <b>lighthouse</b> is a tower, building or other structure designed to emit light from a system of lamps and lenses, serving as a <a>navigational aid</a> for maritime pilots at sea or on inland waterways.</p>
			<p>Lighthouses mark dangerous coastlines, hazardous <a>shoals</a>, <a>reefs</a> and rocks, and safe entries to harbours; they can also assist in <a>aerial navigation</a>.</p>
			<h2>History</h2><p>Before the development of clearly defined ports, mariners were guided by fires built on hilltops. Since elevating the fire would improve visibility, placing the fire on a platform became a practice that led to the lighthouse.</p></main></div>`) },

	{ title: 'Calendar', url: 'https://calendar.example/', html: page(`
		header{height:96px;align-items:center;padding:0 32px;gap:30px;border-bottom:1px solid #dadce0}.logo{font-size:36px;font-weight:700;color:#3c4043}.logo i{font-style:normal;color:#1a73e8}
		.today{border:2px solid #dadce0;border-radius:10px;padding:8px 24px;font-weight:600}.month{font-size:36px}.view{margin-left:auto;background:#e8f0fe;color:#1a73e8;border-radius:10px;padding:8px 24px;font-weight:700}
		.days{padding-left:90px;height:110px;border-bottom:1px solid #dadce0}.days div{flex:1;text-align:center;font-size:20px;font-weight:700;color:#70757a;text-transform:uppercase;padding-top:10px}
		.days b{display:block;font-size:44px;font-weight:400;color:#3c4043;width:64px;height:64px;line-height:64px;border-radius:50%;margin:0 auto}.days .on{color:#1a73e8}.days .on b{background:#1a73e8;color:#fff}
		.grid{position:relative;margin-left:90px;height:760px;background:linear-gradient(#dadce0 1px,transparent 1px) 0 0/100% 84px,linear-gradient(90deg,#dadce0 1px,transparent 1px) 0 0/14.2857% 100%}
		.hours{position:absolute;left:0;top:206px;width:90px;font-size:19px;color:#70757a;text-align:right;padding-right:12px}.hours div{height:84px;margin-top:-13px;margin-bottom:13px}
		.event{position:absolute;border-radius:10px;color:#fff;font-size:21px;font-weight:700;line-height:1.2;padding:7px 10px;overflow:hidden;border:2px solid #fff}
		.nowline{position:absolute;left:14.2857%;width:14.2857%;top:500px;height:4px;background:#ea4335}.nowline:before{content:"";position:absolute;left:-9px;top:-7px;width:18px;height:18px;border-radius:50%;background:#ea4335}`, `
		<header class="row"><div class="logo"><i>▦</i> Calendar</div><div class="today">Today</div><div class="month">November 2026</div><div class="view">Week ▾</div></header>
		<div class="row days">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, index) => `<div${index === 1 ? ' class="on"' : ''}>${day}<b>${index + 2}</b></div>`).join('')}</div>
		<div class="hours">${repeat(9, hour => `<div>${hour + 8}:00</div>`)}</div>
		<div class="grid">${EVENTS.map(([day, start, hours, title, colour]) => `<div class="event" style="left:${day * 14.2857 + .3}%;width:13.6%;top:${(start - 8) * 84 + 2}px;height:${hours * 84 - 4}px;background:${colour}${colour === '#f6bf26' ? ';color:#3c2f00' : ''}">${title}</div>`).join('')}<div class="nowline"></div></div>`) },

	{ title: 'Tunes', url: 'https://tunes.example/', html: page(`
		body{background:#121016;color:#fff}aside{width:270px;height:860px;background:#000;padding:28px 24px;font-size:24px;font-weight:600;color:#b3b3bd;line-height:2}
		.logo{font-size:38px;font-weight:800;color:#fff;margin-bottom:10px}.logo i{color:#ff4d8d;font-style:normal}aside small{display:block;font-size:17px;letter-spacing:2px;margin-top:16px;color:#7a7a86}aside .on{color:#fff}
		.list{align-items:center;gap:12px;line-height:1.2;margin:10px 0;font-size:21px}main{background:linear-gradient(180deg,#6a3fd0 0,#2a1d55 300px,#121016 430px);height:860px;padding:38px 36px 0}
		.top{align-items:flex-end;gap:34px}.cover{box-shadow:0 12px 40px rgba(0,0,0,.6);border-radius:8px}h1{font-size:80px;font-weight:800;line-height:1.05;letter-spacing:-2px}.kind{font-size:19px;font-weight:700;letter-spacing:2px}.meta{font-size:22px;color:#d6d0ea;margin-top:8px}
		.play{width:84px;height:84px;border-radius:50%;background:#ff4d8d;margin:24px 0 14px;font-size:34px;line-height:84px;text-align:center;color:#12060c;padding-left:6px}
		.track{align-items:center;gap:20px;padding:8px 10px;border-radius:8px;font-size:24px}.track.on{background:rgba(255,255,255,.1)}.track .n{width:30px;color:#9a9aa6;text-align:right}.track .muted{color:#9a9aa6;font-size:20px}
		footer{position:absolute;left:0;right:0;bottom:0;height:100px;background:#1b1922;border-top:1px solid #2c2936;align-items:center;padding:0 28px;gap:20px}
		.line{flex:1;height:8px;border-radius:4px;background:#3b3846;margin:0 10px}.line i{display:block;width:38%;height:100%;border-radius:4px;background:#ff4d8d}`, `
		<div class="row"><aside><div class="logo"><i>♪</i> Tunes</div><span class="on">Home</span><br>Search<br>Library<small>PLAYLISTS</small>
			${[['piano', 'Morning coffee'], ['fog', 'Long drive'], ['rain', 'Rainy day piano'], ['vinyl', 'Focus']].map(([photo, name]) => `<div class="row list">${picture('music-' + photo, 'width:56px;height:56px;border-radius:6px')}<span class="${name.startsWith('Rainy') ? 'on' : ''}">${name}</span></div>`).join('')}</aside>
		<main class="grow"><div class="row top">${picture('music-rain', 'width:290px;height:290px')}<div><div class="kind">PLAYLIST</div><h1>Rainy day piano</h1><div class="meta">32 songs · 1 h 54 min</div></div></div>
			<div class="play">▶</div>${TRACKS.map(([photo, title, artist, length], index) => `<div class="row track${index === 1 ? ' on' : ''}"><span class="n">${index + 1}</span>${picture('music-' + photo, 'width:50px;height:50px;border-radius:5px')}
				<div class="grow"><b style="${index === 1 ? 'color:#ff4d8d' : ''}">${title}</b> <span class="muted">· ${artist}</span></div><span class="muted">${length}</span></div>`).join('')}</main></div>
		<footer class="row">${picture('music-piano', 'width:66px;height:66px;border-radius:6px')}<div style="font-size:22px;line-height:1.25"><b>Under the Linden</b><br><span style="color:#9a9aa6">Mira Holm</span></div>
			<span style="font-size:36px;margin-left:30px">⏮&nbsp; ⏸ &nbsp;⏭</span><span class="muted" style="font-size:19px;margin-left:20px">1:37</span><div class="line"><i></i></div><span class="muted" style="font-size:19px">4:17</span></footer>`) },

	{ title: 'Photos', url: 'https://photos.example/', html: page(`
		header{height:92px;align-items:center;padding:0 24px;gap:26px}.mark{width:52px;height:52px;border-radius:50%;background:conic-gradient(#ea4335 0 25%,#4285f4 0 50%,#34a853 0 75%,#fbbc04 0)}
		.logo{font-size:38px;font-weight:600;color:#3c4043}.search{flex:1;height:60px;border-radius:12px;background:#f1f3f4;color:#70757a;padding:0 26px;line-height:60px}
		.me{width:58px;height:58px;border-radius:50%;background:#0b8043;color:#fff;text-align:center;line-height:58px;font-weight:700}
		h3{font-size:24px;font-weight:700;padding:6px 24px 10px;color:#3c4043}.strip{padding:0 24px 12px;gap:6px}`, `
		<header class="row"><div class="mark"></div><div class="logo">Photos</div><div class="search">Search your photos</div><div class="me">Y</div></header>
		${GALLERY.map(([day, row]) => `<h3>${day}</h3><div class="row strip">${row.map(([photo, width]) => picture('photo-' + photo, `width:${width}px;height:228px;border-radius:6px`)).join('')}</div>`).join('')}`) },

	{ title: 'Simple Recipes', url: 'https://simplerecipes.example/', html: page(`
		body{background:#fffaf3;font-family:${SERIF};color:#2b1d12}.hero{position:relative;height:540px}.shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(20,10,0,.55) 0,transparent 26%,transparent 50%,rgba(20,10,0,.82) 100%)}
		.bar{position:absolute;left:36px;right:36px;top:22px;color:#fff;justify-content:space-between;align-items:center;font:600 23px ${SANS}}.bar b{font:700 44px ${SERIF}}
		.title{position:absolute;left:36px;right:36px;bottom:26px;color:#fff}.title h1{font-size:70px;line-height:1.08}.pills{gap:14px;margin-top:14px;font:700 22px ${SANS}}.pills span{background:rgba(255,255,255,.22);border-radius:30px;padding:6px 20px}.pills .star{background:#f29900;color:#2b1d12}
		.left{width:600px;padding:26px 36px}.left h2,.more h2{font-size:36px;margin-bottom:12px}.left li{list-style:none;font:26px/1.75 ${SANS}}.left li:before{content:"✓";color:#fff;background:#e8710a;border-radius:50%;display:inline-block;width:32px;height:32px;line-height:32px;text-align:center;font-size:20px;margin-right:14px}
		.more{padding:26px 36px 0 0}.more .row{gap:20px}.more p{font:600 22px/1.2 ${SANS};margin-top:8px;width:196px}`, `
		<div class="hero">${picture('food-soup', 'width:1280px;height:540px')}<div class="shade"></div><div class="row bar"><b>Simple Recipes</b><span>Soups · Bread · Vegetables · Desserts · Seasonal</span></div>
			<div class="title"><h1>Roasted pumpkin soup with sage</h1><div class="row pills"><span>⏱ 45 min</span><span>Serves 4</span><span class="star">★ 4.8</span></div></div></div>
		<div class="row"><div class="left"><h2>Ingredients</h2><ul><li>1 small pumpkin</li><li>2 cloves garlic</li><li>600 ml vegetable stock</li><li>8 sage leaves</li><li>Olive oil, salt, pepper</li></ul></div>
			<div class="more grow"><h2>More autumn recipes</h2><div class="row">${[['cake', 'Apple and walnut cake'], ['risotto', 'Mushroom barley risotto'], ['salad', 'Baked beets with feta']].map(([photo, name]) => `<div>${picture('food-' + photo, 'width:196px;height:150px;border-radius:12px')}<p>${name}</p></div>`).join('')}</div></div></div>`) },

	{ title: 'Trailhead', url: 'https://trailhead.example/', html: page(`
		body{color:#fff}.hero{position:absolute;inset:0}.shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,20,15,.6) 0,rgba(5,20,15,.15) 30%,rgba(5,20,15,.2) 55%,rgba(5,20,15,.75) 100%)}
		header{position:absolute;left:40px;right:40px;top:28px;align-items:center;gap:40px;font-weight:600;font-size:25px}.logo{font-size:42px;font-weight:800;margin-right:auto}.logo i{color:#7ee081;font-style:normal}
		.in{background:#fff;color:#0f3d2e;border-radius:30px;padding:9px 28px;font-weight:700}h1{position:absolute;left:40px;top:130px;font-size:104px;font-weight:800;line-height:1;letter-spacing:-3px;text-shadow:0 2px 20px rgba(0,0,0,.35)}
		.find{position:absolute;left:40px;top:372px;width:800px;height:92px;border-radius:46px;background:#fff;color:#6b7280;align-items:center;padding:0 10px 0 36px;font-size:28px;box-shadow:0 8px 30px rgba(0,0,0,.3)}
		.find b{margin-left:auto;background:#1f9d55;color:#fff;border-radius:38px;padding:15px 40px;font-size:28px}.cards{position:absolute;left:40px;right:40px;top:510px;gap:24px}
		.card{flex:1;background:#fff;color:#1f2328;border-radius:20px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,.35)}.card b{display:block;font-size:27px;padding:12px 20px 0}.card span{display:block;font-size:21px;color:#6b7280;padding:2px 20px 16px}.card i{display:inline-block;width:14px;height:14px;border-radius:50%;margin-right:8px}`, `
		${picture('trail-hero', 'position:absolute;inset:0')}<div class="shade"></div>
		<header class="row"><div class="logo"><i>▲</i> Trailhead</div><span>Explore</span><span>Maps</span><span>Saved</span><span class="in">Sign in</span></header>
		<h1>Find your<br>next trail</h1><div class="row find">Region, peak or trail name<b>Search</b></div>
		<div class="row cards">${TRAILS.map(([photo, name, facts, colour]) => `<div class="card">${picture('trail-' + photo, 'width:100%;height:180px')}<b>${name}</b><span><i style="background:${colour}"></i>${facts}</span></div>`).join('')}</div>`) }
];

const WALLPAPER = `<!doctype html><html><head><meta charset="utf-8"><style>*{margin:0}body{width:1920px;height:1200px;overflow:hidden;background:url(${photoUrl('wallpaper')}) center/cover}</style></head><body></body></html>`;

module.exports = { SITES, WALLPAPER, repeat };
