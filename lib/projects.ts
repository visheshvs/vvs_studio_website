// Every project, written once: the Projects page (components/pages/ProjectsContent.tsx), the
// Projects folder on the room's computer and its Terminal read them from here. Heard and Nexportify
// are on the Music page too. `years` is written the same way for all: '2024', '2020 to 2024' or '2025 to now'.
export type Project = {
  title: string;
  years: string;
  description: string;
  tags: string[];
  liveUrl?: string;
  githubUrl?: string;
  links?: { label: string; href: string }[]; // papers and the like
  image?: string;        // a wide picture (16:9) in public/images/previews/; without one, a plate with its title
};

export const nexportify: Project = {
  title: 'Nexportify',
  image: '/images/previews/nexportify.jpg',
  years: '2025 to 2026',
  description: 'An open-source fork of Exportify that turns your Spotify into data. Export any playlist to CSV and analyze its genres, artists, labels, release years and audio features, or load your Extended Streaming History to explore years of listening habits, skips and obsessions. Everything runs in your browser.',
  liveUrl: 'https://visheshvs.github.io/nexportify/',
  githubUrl: 'https://github.com/visheshvs/nexportify',
  tags: ['Music', 'Data Visualization', 'Spotify API', 'Open Source'],
};

export const heard: Project = {
  title: 'Heard',
  image: '/images/previews/heard.jpg',
  years: '2026 to now',
  description: 'My listening log, somewhere between a journal entry and a Letterboxd for music. I couldn\u2019t find an app like that, so I made one. I paste a link or bring in a whole playlist, and it adds the cover, the artists, the year, the genres and the links to listen to each album, EP and single. I add a rating, a heart and my thoughts, and at the end of the year it helps me make my list of top albums and singles. You can browse it as a row of covers, as covers in depth or as a list.',
  liveUrl: '/heard',
  tags: ['Music', 'Listening Log', 'Next.js', 'React', 'TypeScript'],
};

export const tools: Project[] = [
  {
    title: 'Studia Medio',
    image: '/images/previews/studia-medio.jpg',
    years: '2025 to now',
    description: 'This site. A personal studio on the web, built as a 3D room you can walk through: the computer holds the projects, the notebook the journal, the shelf the photobooks, the turntable the music and the projector the films. The computer opens into a desktop of its own, with windows for every section, a Terminal that answers a few commands and a Camera that takes you out of your own background and stands you in the room. That happens inside your browser, so no picture leaves your device. Behind the room is the Designer, a workshop that runs on my own computer and lets me manage the whole studio like an app, without touching code. I lay out photobooks page by page, hang the gallery wall frame by frame, choose the pictures that stand in the room, load the records for the turntable and keep my listening log there. It shows what is live and what is still a draft, and one button publishes each piece. The idea is to grow it into a studio for artists, builders and creatives of all kinds, where anyone can make a digital version of their own studio and show work in every medium, whether it is in progress, incomplete or finished.',
    tags: ['Three.js', 'Next.js', 'React', 'TypeScript', 'MediaPipe', 'Cloudflare R2', 'GitHub Pages'],
  },
  {
    title: 'ConTech Landscape',
    image: '/images/previews/contech-landscape.jpg',
    years: '2026 to now',
    description: 'An open, weekly-updated directory of technology companies across the AECO ecosystem (architecture, engineering, construction and operations), covering construction and property tech companies (with a focus on North America). Browse companies by category, customer and project phase, from design and preconstruction to field operations, supply chain and smart buildings.',
    liveUrl: 'https://visheshvs.github.io/contech-landscape/',
    githubUrl: 'https://github.com/visheshvs/contech-landscape',
    tags: ['Construction Tech', 'AECO', 'Directory', 'Open Data', 'Open Source'],
  },
  nexportify,
  heard,
  {
    title: 'Chat with P6 Schedule',
    years: '2024',
    description: 'A Python-based tool that turns natural-language questions into SQL queries for Primavera P6 schedule data. Import and parse P6 XER files and PDF schedule exports, store them in SQLite databases, and interactively query activities, dates, durations, and float using plain English. Built with OpenAI\'s API to support quick insights, structured analysis, and clean CSV/database exports from complex scheduling data.',
    githubUrl: 'https://github.com/visheshvs/Chat_with_P6_Schedule',
    tags: ['Python', 'Primavera P6', 'SQL', 'OpenAI API', 'Open Source'],
  },
  {
    title: 'Awareness of Cost Dashboard',
    years: '2023',
    description: 'A live dashboard used by more than 100 people at the Advancing Preconstruction Conference 2023, showing how a team’s sense of cost changes as a design matures.',
    liveUrl: 'https://lookerstudio.google.com/reporting/6873dbe1-926c-4c07-bb39-e69df27134b8',
    tags: ['Looker Studio', 'Data Visualization'],
  },
];

// The newest first.
export const research: Project[] = [
  {
    title: 'Estimating Lunar Construction',
    years: '2024 to 2026',
    description: 'How to structure estimating, and predict time and cost, for building in extreme conditions such as the Moon. It proposes the Master Estimating Theory, a system-based approach aiming for the smallest variance to the predicted state. With UC Davis, NASA/LSIC, JHAPL, MIT, CSU Fresno and industry partners.',
    links: [{ label: 'Paper', href: 'https://doi.org/10.5281/zenodo.22879660' }],
    tags: ['Estimating', 'Space', 'Published 2026'],
  },
  {
    title: 'Full-Cycle Estimating',
    image: '/images/previews/active-estimating.jpg',
    years: '2023 to 2025',
    description: 'Keeping cost and time predictions up to date from early concept through the maturity of design, with probabilistic and parametric methods. This work led to Active Estimating, where I am co-founder and head of product.',
    links: [{ label: 'Active Estimating', href: 'https://www.activeestimating.com/' }],
    tags: ['Estimating', 'Conference Talks'],
  },
  {
    title: 'Industry Research',
    years: '2019 to 2025',
    description: 'Construction progress tracking from reality capture at DroneDeploy, location-based progress tracking at StructionSite, and a knowledge management framework for data center construction at Meta.',
    tags: ['DroneDeploy', 'StructionSite', 'Meta'],
  },
  {
    title: 'Data-Driven Production Planning and Control',
    years: '2020 to 2024',
    description: 'My Ph.D. research at UC Berkeley (2020 to 2024). It uses indoor localization and visual work detection to track work on site, for control in real time and better predictions, and produced the Data-Driven Production Framework.',
    githubUrl: 'https://github.com/visheshvs/DDPF-Data-Driven-Production-Framework',
    links: [{ label: 'Dissertation', href: 'https://escholarship.org/uc/item/2zt8g73j' }],
    tags: ['Ph.D.', 'Takt Planning', 'Machine Learning'],
  },
  {
    title: 'Takt Production and Work Density',
    years: '2020 to 2022',
    description: 'NSF-funded research on takt planning with the Work Density Method, with Webcor Builders, DPR and UCSF. I made the Visual Workload Leveling and Zoning tools for designing takt plans from data.',
    links: [{ label: 'Journal paper', href: 'https://doi.org/10.1061/JCEMD4.COENG-13377' }, { label: 'IGLC 2020', href: 'https://doi.org/10.24928/2020/0061' }],
    tags: ['Lean Construction', 'Optimization'],
  },
  {
    title: 'Slack in Construction',
    years: '2021',
    description: 'Co-authored work on slack as a core concept and a practical tool in construction production, with an international group of lean construction researchers.',
    links: [{ label: 'Part 1', href: 'https://doi.org/10.24928/2021/0183' }, { label: 'Part 2', href: 'https://doi.org/10.24928/2021/0178' }],
    tags: ['Lean Construction', 'IGLC 2021'],
  },
];

// Where a project leads, in the order its links stand.
export const outsOf = ({ liveUrl, links = [], githubUrl }: Pick<Project, 'liveUrl' | 'links' | 'githubUrl'>) =>
  [...(liveUrl ? [{ label: 'View Project', href: liveUrl }] : []), ...links, ...(githubUrl ? [{ label: 'GitHub', href: githubUrl }] : [])];
