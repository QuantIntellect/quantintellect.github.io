// Everything the site says, in English and Persian. Layout code reads from here only.
// Both languages share one shape, so a key missing from one of them shows up at once.
// Facts about ZharfAI and its products come from zharf.ai (About, Projects, Brand pages).

export const links = {
  zharf: 'https://zharf.ai',
  zharfEn: 'https://zharf.ai/en',
  zharfban: 'https://zharfban.com',
  zharfyar: 'https://zharf.ai/zharfyar',
  zharfyarEn: 'https://zharf.ai/en/zharfyar',
  zharfahan: 'https://zharfahan.com',
  zharfTools: 'https://zharf.ai/tools',
  zharfToolsEn: 'https://zharf.ai/en/tools',
  polyzig: 'https://zharf.ai/en/projects/polyzig',
  skingevity: 'https://zharf.ai/en/projects/skingevity',
  github: 'https://github.com/QuantIntellect',
  linkedin: 'https://linkedin.com/in/sinamirzaei',
  appleMusic: 'https://music.apple.com/profile/sinamirzaei',
  carkhoone: 'https://carkhoone.com',
};

export const SITE_URL = 'https://quantintellect.github.io';

const en = {
  dir: 'ltr',
  locale: 'en-US',
  person: {
    name: 'Sina Mirzaei Nokhostin',
    shortName: 'Sina Mirzaei',
    title: 'Founder & CTO of ZharfAI',
  },
  siteTitle: 'Sina Mirzaei | Founder & CTO of ZharfAI',
  pageTitle: (name) => `${name} | Sina Mirzaei`,
  // Home biography. Strings are plain text; objects are highlighted links.
  bio: [
    ['Full-stack engineer and quantitative developer.'],
    [
      'I founded ',
      { text: 'ZharfAI', href: links.zharfEn },
      ', a Persian-first AI company, and lead its engineering as CTO. I’m also deputy CEO of OlbrichCo and CEO of Eskan Faraz Delta, and I write high-frequency trading systems in Rust. Earlier, I founded ',
      { text: 'CarKhoone', href: links.carkhoone },
      '. You can follow my work on ',
      { text: 'GitHub', href: links.github },
      ' and ',
      { text: 'LinkedIn', href: links.linkedin },
      '.',
    ],
  ],
  bioHeading:
    'Sina Mirzaei Nokhostin — founder and CTO of ZharfAI, full-stack engineer and quantitative developer. Deputy CEO of OlbrichCo, CEO of Eskan Faraz Delta, founder of CarKhoone.',
  // The ledger under the biography: where I work now, and before.
  ventures: {
    label: 'Ventures',
    now: '– now',
    to: '–',
    rows: [
      { name: 'ZharfAI', role: 'Founder & CTO', from: 2022, href: links.zharfEn },
      { name: 'OlbrichCo', role: 'Deputy CEO', from: 2024, to: '/cv#experience' },
      { name: 'Eskan Faraz Delta', role: 'CEO', from: 2023, to: '/cv#experience' },
      { name: 'CarKhoone', role: 'Founder', from: 2020, until: 2024, href: links.carkhoone },
    ],
  },
  ui: {
    siteNav: 'Site',
    openNav: 'Open navigation',
    closeNav: 'Close navigation',
    home: 'Back to home',
    copy: 'Copy link to this page',
    copied: 'Link copied',
    switchTo: 'فارسی',
    switchLabel: 'این صفحه به فارسی',
    themeDark: 'Switch to dark mode',
    themeLight: 'Switch to light mode',
    onGithub: 'Sina Mirzaei on GitHub',
    zharfMark: 'ZharfAI',
    nextArrow: '→',
    builtWith: 'Built with',
  },
  nav: {
    pinned: 'Pinned',
    cv: 'Curriculum vitae',
    allWork: 'All work',
    elsewhere: 'Elsewhere',
  },
  linkNames: { zharf: 'ZharfAI', github: 'GitHub', linkedin: 'LinkedIn', appleMusic: 'Apple Music' },
  work: {
    title: 'Work',
    count: (n) => `${n} projects`,
    lede: [
      'What my team ships at ZharfAI and AIEngine, the trading systems I write in Rust and Python, and CarKhoone, the shop I started in 2020. Most of my code is on ',
      { text: 'GitHub', href: links.github },
      '.',
    ],
  },
  // Work is grouped by venture; the sidebar uses the same groups.
  groups: [
    {
      id: 'zharf',
      title: 'ZharfAI',
      intro: 'Persian-first AI for the everyday work of organisations. I founded it in 2022 and lead its engineering.',
      projects: [
        {
          slug: 'zharfban',
          title: 'Zharfban',
          summary:
            'Persian accounting and operations software. Its assistant and “Bani” agents prepare the work and leave posting, paying and sending to a person. 44 modules, from the general ledger and Moadian tax invoicing to sales, gold shops and car workshops; Olbrich Construction runs on it every day.',
          tech: ['Accounting', 'Operations', 'AI agents'],
          link: { label: 'zharfban.com', href: links.zharfban },
        },
        {
          slug: 'zharfyar',
          title: 'ZharfYar',
          summary: 'Chat with hundreds of AI models in one place, with no fear of account bans and pay-as-you-go pricing.',
          tech: ['LLMs', 'Pay-as-you-go'],
          link: { label: 'zharf.ai', href: links.zharfyarEn },
        },
        {
          slug: 'zharfahan',
          title: 'Zharfahan',
          summary:
            'A steel price reference for the Iranian market: today’s price from every major mill, a complete daily archive, and an assistant that answers from that data with each figure dated.',
          tech: ['Data platform', 'PostgreSQL'],
          link: { label: 'zharfahan.com', href: links.zharfahan },
        },
        {
          slug: 'zharf-tools',
          title: 'Persian AI tools',
          summary:
            'Persian OCR for PDFs and images, PDF translation into Persian, speech-to-text, text-to-speech, and answers to questions about your Excel files.',
          tech: ['OCR', 'Speech', 'Web tools'],
          link: { label: 'zharf.ai/tools', href: links.zharfToolsEn },
        },
      ],
    },
    {
      id: 'aiengine',
      title: 'AIEngine',
      intro: 'The UK studio set up by ZharfAI’s founders.',
      projects: [
        {
          slug: 'polyzig',
          title: 'PolyZig',
          summary:
            'A multilingual Polymarket discovery and copy-trading product with explicit configuration, risk controls, wallet state and trade history.',
          tech: ['Polymarket', 'Copy trading'],
          link: { label: 'Case study', href: links.polyzig },
        },
        {
          slug: 'skingevity',
          title: 'Skingevity',
          summary:
            'An iOS skin-analysis companion that brings together VISIA scans, comparisons over time, clinician plans and clinic access, with a separate dashboard for clinicians.',
          tech: ['iOS', 'Health'],
          link: { label: 'Case study', href: links.skingevity },
        },
      ],
    },
    {
      id: 'trading',
      title: 'Trading systems',
      intro: 'My own trading code, in Rust and Python.',
      projects: [
        {
          slug: 'hftpoly',
          title: 'HFTPoly',
          summary:
            'High-frequency trading system for Polymarket prediction markets built in Rust. Sub-millisecond latency order execution, market making algorithms, and real-time data processing.',
          tech: ['Rust', 'HFT', 'Market Making', 'WebSockets'],
          link: { label: 'GitHub', href: links.github },
        },
        {
          slug: 'polybot',
          title: 'PolyBot',
          summary:
            'Automated trading bot for Polymarket with strategy implementation and risk management. Real-time market data integration and order execution.',
          tech: ['Python', 'Polymarket', 'Trading', 'Risk Management'],
          link: { label: 'GitHub', href: links.github },
        },
        {
          slug: 'trade-bot',
          title: 'Trade-Bot',
          summary:
            'Python-based algorithmic trading bot with backtesting capabilities. Multiple trading strategies and portfolio management features.',
          tech: ['Python', 'Backtesting', 'Algorithmic Trading'],
          link: { label: 'GitHub', href: links.github },
        },
      ],
    },
    {
      id: 'earlier',
      title: 'Earlier',
      intro: null,
      projects: [
        {
          slug: 'carkhoone',
          title: 'CarKhoone',
          meta: 'Nov 2020 – Nov 2024',
          summary:
            'Founded and led e-commerce platform for automotive parts with European/Chinese imports. Developed pricing strategies and marketing campaigns driving significant growth.',
          tech: ['E-commerce', 'Marketplace', 'Automotive'],
          link: { label: 'carkhoone.com', href: links.carkhoone },
        },
      ],
    },
  ],
  cv: {
    title: 'Curriculum vitae',
    lede: [
      'Sina Mirzaei Nokhostin. Founder and CTO of ZharfAI; full-stack engineer and quantitative developer. Reach me on ',
      { text: 'LinkedIn', href: links.linkedin },
      ' or see my code on ',
      { text: 'GitHub', href: links.github },
      '.',
    ],
    experience: 'Experience',
    education: 'Education',
    achievements: 'Certifications & achievements',
    skills: 'Skills & technologies',
  },
  notFound: {
    title: 'Nothing here',
    lede: 'This page doesn’t exist, or it moved. The home page is a good place to start again.',
    home: 'Home',
  },
  experience: [
    {
      title: 'Founder & CTO',
      org: 'ZharfAI',
      date: '2022 – Present',
      text: 'Founded ZharfAI and lead its technical delivery: Persian assistants, document extraction, and the data and integration layers that connect these tools to business systems.',
    },
    {
      title: 'Deputy Chief Executive Officer',
      org: 'OlbrichCo',
      date: 'Jan 2024 – Present',
      text: 'Lead enterprise technology initiatives and digital transformation strategies. Oversee software development for warehouse management systems (TypeScript).',
    },
    {
      title: 'Chief Executive Officer',
      org: 'Eskan Faraz Delta',
      date: 'Apr 2023 – Present',
      text: 'Executive leadership of company operations, marketing, and business strategy. Negotiated international contracts including supply agreements with Wittur GmbH.',
    },
    {
      title: 'International Business Coordinator',
      org: 'Kermani General Trading LLC',
      date: 'Apr 2022 – Present',
      text: 'Coordinate international trade operations and business development. Manage cross-border transactions and partnership negotiations.',
    },
    {
      title: 'Founder',
      org: 'CarKhoone',
      date: 'Nov 2020 – Nov 2024',
      text: 'Founded and led e-commerce platform for automotive parts with European/Chinese imports. Developed pricing strategies and marketing campaigns driving significant growth.',
    },
  ],
  education: [
    {
      title: 'M.S. Economics',
      org: 'Shahid Beheshti University',
      date: '2022 – 2024',
      text: 'Focus: Econometrics, Quantitative Methods, Economic Modeling',
    },
    {
      title: 'B.S. Electrical & Electronics Engineering',
      org: 'University of Tehran',
      date: '2016 – 2021',
      text: 'Digital Systems Department. Thesis: Formal verification methods for arithmetic circuit optimization.',
    },
  ],
  achievements: [
    { title: 'Machine Learning Specialization', org: 'Comprehensive ML Program' },
    { title: 'Guided Tour of ML in Finance', org: 'New York University', date: '2023' },
    {
      title: 'Two-time National Chemistry Olympiad Medalist',
      org: 'Iran',
      text: 'Exceptional analytical and problem-solving skills demonstrated at the national level.',
    },
    { title: '780+ GitHub Contributions', org: '36 repositories in the past year' },
  ],
  skills: [
    { group: 'Languages', items: ['Rust', 'Python', 'TypeScript', 'Solidity', 'C++', 'Swift', 'SQL'] },
    { group: 'Trading', items: ['HFT Systems', 'Market Making', 'Algorithmic Trading', 'Backtesting'] },
    { group: 'Web3', items: ['Smart Contracts', 'DeFi', 'Web3'] },
    { group: 'Machine learning', items: ['Reinforcement Learning', 'Deep Learning', 'NLP', 'Computer Vision'] },
    { group: 'Stack', items: ['React', 'Next.js', 'Node.js', 'PostgreSQL', 'MongoDB', 'Redis', 'Docker'] },
  ],
  games: {
    kavir: { name: 'Kavir', label: 'Play Kavir: walk a night desert and find the landmarks of my work (right arrow)' },
    depth: { name: 'Depth', label: 'Play Depth: trade your way through a simulated order book (up arrow)' },
    ledger: { name: 'Ledger', label: 'Play Ledger: match bank lines to the books before time runs out (down arrow)' },
    pause: 'pause',
    resume: 'resume',
    pauseLabel: 'Pause',
    resumeLabel: 'Resume',
    quit: 'quit',
    soundOn: 'Turn sound on',
    soundOff: 'Turn sound off',
    paused: 'Paused',
    webgl: 'Depth needs WebGL, which this browser has turned off · esc to go back',
  },
  depth: {
    quitLabel: 'Quit Depth',
    pnl: 'PNL',
    fills: (n) => `FILLS ${n}`,
    money: (sign, n) => `${sign}$${n}`,
    hintTouch: 'Drag to follow the price · catch fills, dodge the walls',
    hintKeys: 'Follow the price with ← → or the mouse · catch fills, dodge the walls',
  },
  // Milestones the 3D order-book ride drifts past. Facts only, taken from the CV above.
  milestones: [
    '2016 · Electrical engineering, University of Tehran',
    '2020 · Founded CarKhoone',
    '2022 · Founded ZharfAI',
    '2022 · Economics, Shahid Beheshti University',
    '2023 · CEO, Eskan Faraz Delta',
    '2023 · ML in Finance, NYU',
    '2024 · Deputy CEO, OlbrichCo',
    'HFTPoly · a Rust trading system for Polymarket',
  ],
};

const fa = {
  dir: 'rtl',
  locale: 'fa-IR',
  person: {
    name: 'سینا میرزایی نخستین',
    shortName: 'سینا میرزایی',
    title: 'بنیان‌گذار و مدیر فنی ژرف',
  },
  siteTitle: 'سینا میرزایی | بنیان‌گذار و مدیر فنی ژرف',
  pageTitle: (name) => `${name} | سینا میرزایی`,
  bio: [
    ['مهندس فول‌استک و توسعه‌دهنده سیستم‌های معاملات الگوریتمی.'],
    [
      'شرکت هوش مصنوعی ',
      { text: 'ژرف', href: links.zharf },
      ' را تأسیس کردم و مدیر فنی‌اش هستم؛ در ژرف برای کارهای روزمره شرکت‌ها ابزارهای هوش مصنوعی فارسی می‌سازیم. قائم‌مقام مدیرعامل اولبریش و مدیرعامل اسکان فراز دلتا هم هستم و با Rust سیستم‌های معاملات فرکانس بالا می‌نویسم. قبلاً هم فروشگاه اینترنتی «',
      { text: 'کارخونه', href: links.carkhoone },
      '» را راه انداختم. کدهایم در ',
      { text: 'گیت‌هاب', href: links.github },
      ' است و از ',
      { text: 'لینکدین', href: links.linkedin },
      ' هم می‌توانید پیام بدهید.',
    ],
  ],
  bioHeading:
    'سینا میرزایی نخستین، بنیان‌گذار و مدیر فنی ژرف، مهندس فول‌استک و توسعه‌دهنده سیستم‌های معاملات الگوریتمی؛ قائم‌مقام مدیرعامل اولبریش، مدیرعامل اسکان فراز دلتا و بنیان‌گذار فروشگاه اینترنتی «کارخونه».',
  ventures: {
    label: 'کسب‌وکارها',
    now: 'تاکنون',
    to: 'تا',
    rows: [
      { name: 'ژرف', role: 'بنیان‌گذار و مدیر فنی', from: 2022, href: links.zharf },
      { name: 'اولبریش', role: 'قائم‌مقام مدیرعامل', from: 2024, to: '/cv#experience' },
      { name: 'اسکان فراز دلتا', role: 'مدیرعامل', from: 2023, to: '/cv#experience' },
      { name: 'کارخونه', role: 'بنیان‌گذار', from: 2020, until: 2024, href: links.carkhoone },
    ],
  },
  ui: {
    siteNav: 'منوی سایت',
    openNav: 'باز کردن منو',
    closeNav: 'بستن منو',
    home: 'بازگشت به صفحه اصلی',
    copy: 'کپی لینک این صفحه',
    copied: 'لینک کپی شد',
    switchTo: 'English',
    switchLabel: 'This page in English',
    themeDark: 'حالت تیره',
    themeLight: 'حالت روشن',
    onGithub: 'سینا میرزایی در گیت‌هاب',
    zharfMark: 'ژرف',
    nextArrow: '←',
    builtWith: 'ابزارها',
  },
  nav: {
    pinned: 'دسترسی سریع',
    cv: 'رزومه',
    allWork: 'همه نمونه‌کارها',
    elsewhere: 'لینک‌ها',
  },
  linkNames: { zharf: 'ژرف', github: 'گیت‌هاب', linkedin: 'لینکدین', appleMusic: 'اپل موزیک' },
  work: {
    title: 'نمونه‌کارها',
    count: (n) => `${n} پروژه`,
    lede: [
      'در ژرف و AIEngine با تیمم محصول می‌سازیم؛ خودم هم با Rust و Python سیستم معاملاتی می‌نویسم. فروشگاه اینترنتی «کارخونه» را هم سال ۲۰۲۰ راه انداختم. بیشتر کدهایم در ',
      { text: 'گیت‌هاب', href: links.github },
      ' است.',
    ],
  },
  groups: [
    {
      id: 'zharf',
      title: 'ژرف',
      intro: 'ابزارهای هوش مصنوعی فارسی برای کارهای روزمره شرکت‌ها. ژرف را سال ۲۰۲۲ تأسیس کردم و مسئول فنی‌اش هستم.',
      projects: [
        {
          slug: 'zharfban',
          title: 'ژرف‌بان',
          summary:
            'حسابداری، عملیات و فروش شرکت در یک نرم‌افزار فارسی، با دستیار و «بانی»‌هایی که کار را آماده می‌کنند، ولی ثبت، پرداخت و ارسال را به خود کاربر می‌سپارند. ۴۴ ماژول دارد، از دفتر کل و سامانه مؤدیان تا فروش، طلافروشی و تعمیرگاه خودرو. شرکت ساختمانی اولبریش هر روز با آن کار می‌کند.',
          tech: ['حسابداری', 'عملیات', 'دستیار هوش مصنوعی'],
          link: { label: 'zharfban.com', href: links.zharfban },
        },
        {
          slug: 'zharfyar',
          title: 'ژرف‌یار',
          summary: 'گفت‌وگو با صدها مدل هوش مصنوعی در یک جا، بدون نگرانی از مسدود شدن حساب و با پرداخت به‌اندازه مصرف.',
          tech: ['مدل‌های زبانی', 'پرداخت به‌اندازه مصرف'],
          link: { label: 'zharf.ai', href: links.zharfyar },
        },
        {
          slug: 'zharfahan',
          title: 'ژرف‌آهن',
          summary:
            'مرجع قیمت آهن: قیمت روز همه کارخانه‌های اصلی را هر روز ثبت می‌کند و آرشیو کاملش را نگه می‌دارد. دستیارش از همین داده‌ها پاسخ می‌دهد و تاریخ هر عدد را هم می‌گوید.',
          tech: ['پلتفرم داده', 'PostgreSQL'],
          link: { label: 'zharfahan.com', href: links.zharfahan },
        },
        {
          slug: 'zharf-tools',
          title: 'ابزارهای هوش مصنوعی فارسی',
          summary:
            'تبدیل PDF و عکس به متن (OCR فارسی)، ترجمه PDF به فارسی، تبدیل صدا به متن و متن به صدا، و پاسخ به پرسش‌هایتان درباره فایل اکسل.',
          tech: ['OCR', 'گفتار', 'ابزار آنلاین'],
          link: { label: 'zharf.ai/tools', href: links.zharfTools },
        },
      ],
    },
    {
      id: 'aiengine',
      title: 'AIEngine',
      intro: 'شرکت نرم‌افزاری بریتانیایی که بنیان‌گذاران ژرف راه انداخته‌اند.',
      projects: [
        {
          slug: 'polyzig',
          title: 'PolyZig',
          summary:
            'محصولی چندزبانه برای پیدا کردن بازارهای پالی‌مارکت و کپی‌ترید، با تنظیمات شفاف، کنترل ریسک، وضعیت کیف پول و سابقه معاملات.',
          tech: ['پالی‌مارکت', 'کپی‌تریدینگ'],
          link: { label: 'معرفی پروژه', href: links.polyzig },
        },
        {
          slug: 'skingevity',
          title: 'Skingevity',
          summary:
            'اپ آیفون برای تحلیل پوست که اسکن‌های VISIA، مقایسه اسکن‌ها در طول زمان، برنامه درمانی پزشک و دسترسی به کلینیک را یک‌جا جمع می‌کند؛ پزشک‌ها هم داشبورد جداگانه‌ای دارند.',
          tech: ['iOS', 'سلامت'],
          link: { label: 'معرفی پروژه', href: links.skingevity },
        },
      ],
    },
    {
      id: 'trading',
      title: 'سیستم‌های معاملاتی',
      intro: 'کدهای معاملاتی خودم، با Rust و Python.',
      projects: [
        {
          slug: 'hftpoly',
          title: 'HFTPoly',
          summary:
            'سیستم معاملات فرکانس بالا که با Rust برای بازارهای پیش‌بینی پالی‌مارکت نوشته‌ام. سفارش‌ها را در کمتر از یک میلی‌ثانیه اجرا می‌کند، الگوریتم‌های بازارگردانی دارد و داده‌ها را لحظه‌ای پردازش می‌کند.',
          tech: ['Rust', 'HFT', 'بازارگردانی', 'WebSocket'],
          link: { label: 'گیت‌هاب', href: links.github },
        },
        {
          slug: 'polybot',
          title: 'PolyBot',
          summary:
            'ربات معامله‌گر پالی‌مارکت: با استراتژی‌هایی که برایش تعریف کرده‌ام معامله می‌کند، ریسک را کنترل می‌کند، داده‌های بازار را لحظه‌ای می‌گیرد و سفارش‌ها را خودش ثبت می‌کند.',
          tech: ['Python', 'پالی‌مارکت', 'مدیریت ریسک'],
          link: { label: 'گیت‌هاب', href: links.github },
        },
        {
          slug: 'trade-bot',
          title: 'Trade-Bot',
          summary:
            'ربات معاملات الگوریتمی که با Python نوشته‌ام و می‌شود از استراتژی‌هایش بک‌تست گرفت. چند استراتژی معاملاتی دارد و پرتفوی را هم مدیریت می‌کند.',
          tech: ['Python', 'بک‌تست', 'معاملات الگوریتمی'],
          link: { label: 'گیت‌هاب', href: links.github },
        },
      ],
    },
    {
      id: 'earlier',
      title: 'کارهای قبلی',
      intro: null,
      projects: [
        {
          slug: 'carkhoone',
          title: 'کارخونه',
          meta: '۲۰۲۰ تا ۲۰۲۴',
          summary:
            'فروشگاه اینترنتی قطعات خودرو که راه انداختم و چهار سال اداره‌اش کردم؛ کالاهایش را از اروپا و چین وارد می‌کردیم. قیمت‌گذاری و کمپین‌های تبلیغاتی‌اش با خودم بود. فروشگاه در این چهار سال خیلی بزرگ‌تر شد.',
          tech: ['فروشگاه اینترنتی', 'قطعات خودرو'],
          link: { label: 'carkhoone.com', href: links.carkhoone },
        },
      ],
    },
  ],
  cv: {
    title: 'رزومه',
    lede: [
      'سینا میرزایی نخستین هستم؛ بنیان‌گذار و مدیر فنی ژرف، مهندس فول‌استک و توسعه‌دهنده سیستم‌های معاملات الگوریتمی. برای تماس در ',
      { text: 'لینکدین', href: links.linkedin },
      ' پیام بدهید؛ کدهایم هم در ',
      { text: 'گیت‌هاب', href: links.github },
      ' است.',
    ],
    experience: 'سوابق کاری',
    education: 'تحصیلات',
    achievements: 'دوره‌ها و افتخارات',
    skills: 'مهارت‌ها و فناوری‌ها',
  },
  notFound: {
    title: 'این صفحه پیدا نشد',
    lede: 'این صفحه وجود ندارد یا جابه‌جا شده است. به صفحه اصلی برگردید.',
    home: 'صفحه اصلی',
  },
  experience: [
    {
      title: 'بنیان‌گذار و مدیر فنی',
      org: 'ژرف',
      date: '۲۰۲۲ تاکنون',
      text: 'ژرف را تأسیس کردم و مسئول فنی‌اش هستم: دستیارهای فارسی، استخراج اطلاعات از اسناد، و بخش‌هایی که این ابزارها را به داده‌ها و نرم‌افزارهای شرکت وصل می‌کند.',
    },
    {
      title: 'قائم‌مقام مدیرعامل',
      org: 'اولبریش',
      date: '۲۰۲۴ تاکنون',
      text: 'پروژه‌های نرم‌افزاری و فناوری شرکت را پیش می‌برم و ساخت نرم‌افزار مدیریت انبار شرکت را هم سرپرستی می‌کنم که با TypeScript نوشته می‌شود.',
    },
    {
      title: 'مدیرعامل',
      org: 'اسکان فراز دلتا',
      date: '۲۰۲۳ تاکنون',
      text: 'عملیات و بازاریابی شرکت را اداره می‌کنم و استراتژی شرکت را تعیین می‌کنم. مذاکره بر سر قراردادهای خارجی شرکت، از جمله قراردادهای تأمین با Wittur GmbH، با خودم بوده است.',
    },
    {
      title: 'مسئول بازرگانی خارجی',
      org: 'Kermani General Trading LLC',
      date: '۲۰۲۲ تاکنون',
      text: 'کارهای بازرگانی خارجی و توسعه کسب‌وکار شرکت با من است و با شرکای خارجی مذاکره می‌کنم.',
    },
    {
      title: 'بنیان‌گذار',
      org: 'کارخونه',
      date: '۲۰۲۰ تا ۲۰۲۴',
      text: 'فروشگاه اینترنتی قطعات خودرو که راه انداختم و چهار سال اداره‌اش کردم؛ کالاهایش را از اروپا و چین وارد می‌کردیم. قیمت‌گذاری و کمپین‌های تبلیغاتی‌اش با خودم بود. فروشگاه در این چهار سال خیلی بزرگ‌تر شد.',
    },
  ],
  education: [
    {
      title: 'کارشناسی ارشد اقتصاد',
      org: 'دانشگاه شهید بهشتی',
      date: '۲۰۲۲ تا ۲۰۲۴',
      text: 'بیشتر روی اقتصادسنجی، روش‌های کمّی و مدل‌سازی اقتصادی کار کردم.',
    },
    {
      title: 'کارشناسی مهندسی برق، گرایش سیستم‌های دیجیتال',
      org: 'دانشگاه تهران',
      date: '۲۰۱۶ تا ۲۰۲۱',
      text: 'پروژه کارشناسی: روش‌های formal verification برای بهینه‌سازی مدارهای حسابی.',
    },
  ],
  achievements: [
    { title: 'مدال نقره و برنز المپیاد کشوری شیمی', date: '۱۳۹۴ و ۱۳۹۳' },
    { title: 'دوره Machine Learning Specialization' },
    { title: 'Guided Tour of Machine Learning in Finance', org: 'دانشگاه نیویورک', date: '۲۰۲۳' },
    { title: 'بیش از ۷۸۰ مشارکت در ۳۶ ریپوی گیت‌هاب در یک سال اخیر' },
  ],
  skills: [
    { group: 'زبان‌های برنامه‌نویسی', items: ['Rust', 'Python', 'TypeScript', 'Solidity', 'C++', 'Swift', 'SQL'] },
    { group: 'معامله‌گری', items: ['سیستم‌های HFT', 'بازارگردانی', 'معاملات الگوریتمی', 'بک‌تست'] },
    { group: 'بلاک‌چین', items: ['قرارداد هوشمند', 'DeFi', 'Web3'] },
    { group: 'یادگیری ماشین', items: ['یادگیری تقویتی', 'یادگیری عمیق', 'پردازش زبان طبیعی', 'بینایی ماشین'] },
    { group: 'ابزارها و فریم‌ورک‌ها', items: ['React', 'Next.js', 'Node.js', 'PostgreSQL', 'MongoDB', 'Redis', 'Docker'] },
  ],
  games: {
    kavir: { name: 'کویر', label: 'بازی کویر: شب در کویر قدم بزنید و نشانه‌هایی از کارنامه‌ام را پیدا کنید (کلید فلش راست)' },
    depth: { name: 'عمق', label: 'بازی عمق: در یک بازار شبیه‌سازی‌شده معامله کنید (کلید فلش بالا)' },
    ledger: { name: 'دفتر', label: 'بازی دفتر: پیش از تمام شدن وقت، ردیف‌های بانک را با دفتر تطبیق بدهید (کلید فلش پایین)' },
    pause: 'مکث',
    resume: 'ادامه',
    pauseLabel: 'مکث بازی',
    resumeLabel: 'ادامه بازی',
    quit: 'خروج',
    soundOn: 'روشن کردن صدا',
    soundOff: 'خاموش کردن صدا',
    paused: 'مکث',
    webgl: 'این بازی به WebGL نیاز دارد، ولی WebGL در این مرورگر غیرفعال است · برای برگشت Esc را بزنید',
  },
  depth: {
    quitLabel: 'خروج از عمق',
    pnl: 'سود و زیان',
    fills: (n) => `${n} معامله`,
    money: (sign, n) => `${sign}${n} دلار`,
    hintTouch: 'با کشیدن انگشت قیمت را دنبال کنید · نقطه‌های روشن سودند و دیوارها ضرر',
    hintKeys: 'با ← → یا ماوس قیمت را دنبال کنید · نقطه‌های روشن سودند و دیوارها ضرر',
  },
  milestones: [
    '۲۰۱۶ · مهندسی برق، دانشگاه تهران',
    '۲۰۲۰ · راه‌اندازی فروشگاه اینترنتی «کارخونه»',
    '۲۰۲۲ · تأسیس ژرف',
    '۲۰۲۲ · کارشناسی ارشد اقتصاد، دانشگاه شهید بهشتی',
    '۲۰۲۳ · مدیرعامل اسکان فراز دلتا',
    '۲۰۲۳ · یادگیری ماشین در بازارهای مالی، دانشگاه نیویورک',
    '۲۰۲۴ · قائم‌مقام مدیرعامل اولبریش',
    'HFTPoly · سیستم معاملاتی پالی‌مارکت با Rust',
  ],
};

export const content = { en, fa };

/** Every project, in page order, for counts and lookups. */
export const allProjects = (c) => c.groups.flatMap((g) => g.projects);

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
/** Shows digits the way each language's reader expects them. */
export function digits(value, lang) {
  const s = String(value);
  return lang === 'fa' ? s.replace(/\d/g, (d) => PERSIAN_DIGITS[d]) : s;
}

/** A grouped number: 1,240 in English, ۱٬۲۴۰ in Persian. */
export function formatNumber(n, lang) {
  return n.toLocaleString(content[lang].locale);
}
