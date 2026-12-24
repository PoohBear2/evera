"""Writes the public pages in site/. The legal text is the same text the app shows (src/content/legal.json).

Run from the project folder: python3 store/make_site.py
The look lives in site/site.css. The 3D pictures in site/img come from store/make_art.py.
"""
import html
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
LEGAL = json.loads((ROOT / 'src/content/legal.json').read_text())
MAIL = LEGAL['contact']
HOME = 'https://poohbear2.github.io/evera-site/'
# Turn this on the day Evera is in the App Store: every "coming soon" becomes a link to it.
LIVE = False
STORE = 'https://apps.apple.com/app/id6837851412'


def esc(text: str) -> str:
    return html.escape(text, quote=False)


def linked(text: str) -> str:
    text = re.sub(r'https://\S+', lambda m: f'<a href="{m[0]}">{m[0]}</a>', esc(text))
    text = text.replace('revenuecat.com/privacy', '<a href="https://www.revenuecat.com/privacy">revenuecat.com/privacy</a>')
    return text.replace(MAIL, f'<a href="mailto:{MAIL}">{MAIL}</a>')


def get(big: bool = False) -> str:
    size = ' big' if big else ''
    return f'<a class="btn{size}" href="{STORE}">Get Evera</a>' if LIVE else f'<span class="btn still{size}">Coming soon</span>'


def page(name: str, title: str, about: str, body: str) -> None:
    at_home = name == 'index.html'
    top = '' if at_home else './'
    tab = 'Evera: Remember your future' if at_home else f'{title} · Evera'
    url = HOME if at_home else HOME + name
    (ROOT / 'site' / name).write_text(f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{tab}</title>
<meta name="description" content="{html.escape(about)}">
<meta name="theme-color" content="#FFF9F5">
<link rel="canonical" href="{url}">
<link rel="icon" href="img/icon.png">
<link rel="apple-touch-icon" href="img/icon.png">
<meta property="og:title" content="{tab}">
<meta property="og:description" content="{html.escape(about)}">
<meta property="og:image" content="{HOME}img/share.jpg">
<meta property="og:url" content="{url}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="fonts/newsreader-500medium.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="site.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header>
  <a class="pill logo" href="./"><img src="img/icon.png" alt="" width="30" height="30">Evera</a>
  <nav class="pill" aria-label="Main"><a href="{top}#how">How it works</a><a href="{top}#inside">Inside</a><a href="{top}#plans">Plans</a><a href="{top}#questions">Questions</a></nav>
  <div class="pill end"><a href="support.html">Support</a>{get()}</div>
</header>
<main id="main">
{body}
</main>
<footer>
  <div class="foot">
    <div><a class="logo" href="./"><img src="img/icon.png" alt="" width="34" height="34" loading="lazy">Evera</a><p>Remember your future.</p></div>
    <nav aria-label="Evera"><b>Evera</b><a href="{top}#how">How it works</a><a href="{top}#inside">Inside</a><a href="{top}#plans">Plans</a></nav>
    <nav aria-label="Help"><b>Help</b><a href="support.html">Support</a><a href="mailto:{MAIL}">Email us</a></nav>
    <nav aria-label="Legal"><b>Legal</b><a href="privacy.html">Privacy Policy</a><a href="terms.html">Terms of Use</a></nav>
  </div>
  <p class="small">© 2026 Evera. For reflection and inspiration. Not medical or psychological care.</p>
</footer>
</body>
</html>
''')


def sub(name: str, title: str, about: str, art: str, line: str, body: str, tab: str = '') -> None:
    page(name, tab or title, about, f'''<section class="panel sub">
  <div><h1>{title}</h1><p>{line}</p></div>
  <img src="img/{art}.webp" alt="" width="480" height="480">
</section>
{body}''')


def numeral(n: str, line: str) -> str:
    return f'<li class="num"><img src="img/n{n}.webp" alt="{n}" width="900" height="900" loading="lazy"><span>{line}</span></li>'


def step(shot: str, title: str, alt: str) -> str:
    return f'<li class="step"><h3>{title}</h3><div class="phone"><img src="img/app-{shot}.webp" alt="{alt}" width="620" height="1348" loading="lazy"></div></li>'


def thing(art: str, title: str, line: str) -> str:
    return f'<li class="thing"><img src="img/{art}.webp" alt="" width="480" height="480" loading="lazy"><h3>{title}</h3><p>{line}</p></li>'


def plan(name: str, price: str, per: str, note: str, best: bool = False) -> str:
    return f'<li class="plan{" best" if best else ""}"><h3>{name}</h3><p class="price">{price}<span> {per}</span></p><p>{note}</p></li>'


def ask(q: str, a: str) -> str:
    return f'<details><summary>{esc(q)}</summary><p>{linked(a)}</p></details>'


MEMORY = ['A small house by the sea. The waiting is over.', 'I look around, and here it is.', 'Every object in this room is here because I chose it.',
          'From the window I can see the view I used to keep as a screenshot.', 'There are fresh flowers on the table, because there always are.']

page('index.html', 'Evera', 'Say what you are dreaming of. Evera writes it as a memory and reads it to you.', f'''<section class="panel hero">
  <h1>Say what you dream of.<br><em>Hear it as a memory.</em></h1>
  <p>Evera writes your wish as if it already happened, <br>then reads it to you.</p>
  <a class="btn big" href="#how">See how it works</a>
  <p class="note">{'On iPhone and iPad' if LIVE else 'Coming soon to iPhone and iPad'}</p>
  <img class="art" src="img/hero.webp" alt="The Evera app on a phone, resting in soft clouds beside a glowing pearl moon" width="2200" height="1375" fetchpriority="high">
</section>

<ul class="nums wrap">
  {numeral('4', 'memories from every wish')}
  {numeral('6', 'voices to read to you')}
  {numeral('21', 'days to make it yours')}
</ul>

<section id="how" class="wrap">
  <h2>One quiet minute.<br><em>That’s all it takes.</em></h2>
  <ol class="steps">
    {step('home', 'Tell Evera what you want', 'The Home screen, asking: What are you dreaming of?')}
    {step('set', 'Get four memories of it', 'Four memories written from the wish: a small house by the sea')}
    {step('player', 'Close your eyes. Listen.', 'A memory being read aloud, line by line')}
  </ol>
</section>

<section class="memory" aria-label="A memory from Evera">
  <div class="lines">
    {''.join(f'<p>{esc(x)}</p>' for x in MEMORY)}
  </div>
  <p class="from">Written for the wish “a small house by the sea”</p>
</section>

<section id="inside" class="wrap">
  <h2>Everything here<br><em>is on your side.</em></h2>
  <ul class="things">
    {thing('mic', 'Say it or type it', 'Speak your wish out loud, or write it down.')}
    {thing('moon', 'Drift off to it', 'Rain, ocean, fire or night sounds under every memory.')}
    {thing('heart', 'A kind word daily', 'New affirmations each day. Keep the ones that land.')}
    {thing('journal', 'Gratitude that answers', 'Write one good thing. Evera writes back.')}
    {thing('frame', 'A wall for what’s coming', 'Pin what you’re looking forward to. Mark it when it comes true.')}
    {thing('lock', 'Yours alone', 'Your words and photos stay on your phone. No ads, no tracking.')}
  </ul>
</section>

<section id="plans" class="panel plans">
  <h2>Pick a pace.</h2>
  <p>Every plan opens everything.</p>
  <ul>
    {plan('Monthly', '$17.99', 'a month', 'Renews monthly')}
    {plan('Yearly', '$49.99', 'a year', 'About $0.96 a week', best=True)}
    {plan('Weekly', '$5.99', 'a week', 'Renews weekly')}
  </ul>
  <p class="note">US prices, which may vary by region. Plans renew automatically. Cancel anytime in your App Store settings.</p>
</section>

<section id="questions" class="wrap faq">
  <h2>Good questions.</h2>
  {ask('Is what I write private?', 'Yes. Your answers, memories, journal and photos stay on your phone. We have no copy.')}
  {ask('Does Evera use AI?', 'Your words are never sent to an outside AI service. Memories are put together on your phone, from lines we wrote and what you share.')}
  {ask('Do I need an account?', 'No. Sign in with Apple is there if you want it.')}
  {ask('Can I cancel?', 'Anytime, in your App Store account settings. Deleting the app does not cancel a plan.')}
  {ask('Is Evera therapy?', 'No. It is for reflection and inspiration, and it does not promise any outcome. If things feel heavy, please reach out to someone you trust or a helpline near you.')}
</section>

<section class="last">
  <h2>Close your eyes.<br><em>You’re already there.</em></h2>
  {get(big=True)}
  <img class="art" src="img/clouds.webp" alt="" width="2200" height="1008" loading="lazy">
</section>
<script>
(() => {{
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const box = document.querySelector('.lines'), lines = [...box.children];
  if (calm || !('IntersectionObserver' in window)) return;
  box.classList.add('reading');
  let i = 0, timer;
  const read = () => {{
    lines.forEach((l, n) => l.classList.toggle('now', n === i));
    timer = setTimeout(() => {{ i = (i + 1) % lines.length; read(); }}, 900 + lines[i].textContent.length * 45);
  }};
  new IntersectionObserver(([e]) => {{ clearTimeout(timer); if (e.isIntersecting) read(); }}, {{ threshold: .3 }}).observe(box);
  if (!matchMedia('(hover: hover)').matches) return;
  document.querySelectorAll('.num').forEach((c) => {{
    c.addEventListener('pointermove', (e) => {{
      const r = c.getBoundingClientRect();
      c.style.transform = `perspective(900px) rotateY(${{((e.clientX - r.left) / r.width - .5) * 9}}deg) rotateX(${{(.5 - (e.clientY - r.top) / r.height) * 9}}deg)`;
    }});
    c.addEventListener('pointerleave', () => {{ c.style.transform = ''; }});
  }});
}})();
</script>''')


def article(items) -> str:
    return '<article class="text">' + ''.join(f'<h2>{esc(i["h"])}</h2><p>{linked(i["t"])}</p>' for i in items) + '</article>'


sub('privacy.html', LEGAL['privacy']['title'], 'What Evera keeps, where it stays, and how to delete it.', 'lock', f'Last updated {LEGAL["updated"]}', article(LEGAL['privacy']['body']))
sub('terms.html', LEGAL['terms']['title'], 'The terms for using Evera and Evera Unlimited.', 'journal', f'Last updated {LEGAL["updated"]}', article(LEGAL['terms']['body']))

HELP = [
    ('I can’t hear anything', 'Turn up the volume while a memory is playing. If it is still quiet, close the memory and open it again.'),
    ('The microphone isn’t working', 'On your iPhone, open Settings, Apps, Evera, and turn on Microphone and Speech Recognition.'),
    ('Manage or cancel my plan', 'In Evera, open You, Settings, Your plan. Or on your iPhone, open Settings, tap your name, then Subscriptions, and choose Evera.'),
    ('Restore a purchase', 'Tap Restore on the plan screen, or open You, Settings, Restore purchases.'),
    ('Delete my data', 'Open You, Settings, Delete account. This erases everything Evera has stored on your phone. It does not cancel your subscription.'),
]
sub('support.html', 'We’re here.', 'Help with Evera: sound, microphone, plans, purchases and deleting your data.', 'heart', 'Write to us and we’ll reply within two business days.',
    f'<section class="wrap faq help"><a class="btn big" href="mailto:{MAIL}">Email us</a><p class="note">{MAIL}</p>' + ''.join(ask(q, a) for q, a in HELP) + '</section>', tab='Support')
