export const profile = {
  name: 'Sivaraj S',
  role: 'Full Stack Web Developer',
  location: 'Gingee, Tamil Nadu, India',
  coords: '12.2526° N, 79.4093° E',
  mapsUrl: 'https://www.google.com/maps?q=12.252632,79.409256',
  email: 'sivarajmec24@gmail.com',
  github: 'https://github.com/Sivaraj-S07',
  linkedin: 'https://www.linkedin.com/in/sivarajmec24',
  about:
    "I'm passionate about learning new things and quickly picking up technical concepts. I communicate well, connect easily with people, and enjoy teamwork and solving real problems — always eager to learn and grow.",
  education: {
    degree: 'B.E. — Computer Science & Engineering',
    college: 'Mailam Engineering College, Anna University',
    period: '2024 – 2028',
    semester: 'III Year · 5th Semester',
    cgpa: '8.9',
    cgpaScale: '10',
  },
}

export const skillGroups = [
  {
    label: 'Languages',
    layer: '01',
    items: [
      { name: 'C', level: 88 },
      { name: 'C++', level: 82 },
      { name: 'Python', level: 85 },
      { name: 'Java', level: 78 },
    ],
  },
  {
    label: 'Frontend',
    layer: '02',
    items: [
      { name: 'HTML', level: 92 },
      { name: 'CSS', level: 88 },
      { name: 'JavaScript', level: 90 },
      { name: 'React', level: 85 },
    ],
  },
  {
    label: 'Backend',
    layer: '03',
    items: [
      { name: 'Node.js', level: 82 },
      { name: 'Express', level: 80 },
    ],
  },
  {
    label: 'Database',
    layer: '04',
    items: [
      { name: 'MongoDB', level: 78 },
      { name: 'MySQL', level: 80 },
      { name: 'PostgreSQL', level: 82 },
    ],
  },
  {
    label: 'DevOps & Hosting',
    layer: '05',
    items: [
      { name: 'Render', level: 78 },
      { name: 'Vercel', level: 85 },
    ],
  },
]

export const timeline = [
  {
    id: 'edu',
    type: 'Education',
    title: 'B.E. — Computer Science & Engineering',
    org: 'Mailam Engineering College, Anna University',
    period: '2024 – 2028',
    description:
      'Currently in III Year, 5th Semester, maintaining an 8.9 CGPA while building production apps alongside coursework.',
  },
  {
    id: 'geoserve-exp',
    type: 'Project',
    title: 'GeoServe — Geo-based Services Marketplace',
    org: 'Team Infinity Coders · Hackathon',
    period: '2025',
    description:
      'Designed and built a geo-aware marketplace end to end — User, Worker, and Admin portals — under hackathon time constraints with a full MERN-style stack.',
  },
  {
    id: 'hrn-exp',
    type: 'Project',
    title: 'Hair Return Naturals — E-commerce Platform',
    org: 'Independent build',
    period: '2025 – Present',
    description:
      'Built a complete Ayurvedic hair care e-commerce platform independently: customer storefront, backend API, and admin panel, with a focus on responsive UI and security hardening.',
  },
]

export const navLinks = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/about' },
  { label: 'Projects', href: '/projects' },
  { label: 'Certificates', href: '/certificates' },
  { label: 'Contact', href: '/contact' },
]

// Resume intentionally isn't a page anymore — it's a direct download action
// (see the useResume hook + the Download Resume buttons in Navbar/Footer).
export const footerLinks = [
  { label: 'About', href: '/about' },
  { label: 'Projects', href: '/projects' },
  { label: 'Certificates', href: '/certificates' },
  { label: 'Contact', href: '/contact' },
]
